from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Depends
from typing import Dict, List
import json
import asyncio
import time
from firebase_admin import firestore
from core.config import settings
from services.r2_service import delete_object
from services.redis_service import (
    get_room_state, 
    set_room_state, 
    add_user_to_room, 
    remove_user_from_room, 
    update_room_time, 
    get_room_time, 
    add_chat_message,
    get_room_users,
    get_room_user_count
)

router = APIRouter()

async def cleanup_room_media(room_id: str):
    """Deletes room and associated R2 media files. Manual-only: never invoked by scheduled workers."""
    def _sync_cleanup():
        db = firestore.client()
        room_ref = db.collection("cinema_rooms").document(room_id)
        room_doc = room_ref.get()
        
        if not room_doc.exists:
            return

        data = room_doc.to_dict()
        print(f"CLEANUP: Deleting R2 media for room {room_id}")

        # Cleanup R2 Media
        movie_url = data.get("movie_file")
        poster_url = data.get("movie_cover_image") # Corrected field name
        trailer_url = data.get("trailer_url")
        episodes = data.get("episodes", [])
        
        try:
            # Helper to delete from movies bucket
            def del_movie(url):
                if url and settings.R2_PUBLIC_BASE_URL in url:
                    key = url.split(f"{settings.R2_PUBLIC_BASE_URL}/")[-1]
                    delete_object(settings.R2_BUCKET_MOVIES, key)
                    # Try assets too just in case of old data
                    delete_object(settings.R2_BUCKET_ASSETS, key)

            # Delete main movie
            if movie_url: del_movie(movie_url)
            
            # Delete all episodes
            for ep in episodes:
                ep_url = ep.get("url")
                if ep_url: del_movie(ep_url)
                
            # Delete trailer
            if trailer_url: del_movie(trailer_url)
                
            # Delete poster from assets
            if poster_url and settings.R2_PUBLIC_BASE_URL in poster_url:
                poster_key = poster_url.split(f"{settings.R2_PUBLIC_BASE_URL}/")[-1]
                delete_object(settings.R2_BUCKET_ASSETS, poster_key)
                
        except Exception as e:
            print(f"R2 Cleanup Error: {e}")

        try:
            # Delete room document
            room_ref.delete()
            print(f"CLEANUP: Room {room_id} and media deleted.")
        except Exception as e:
            print(f"Firestore Room Deletion Error: {e}")
            
    await asyncio.to_thread(_sync_cleanup)

async def start_periodic_cinema_cleanup():
    """Worker to cleanup old cinema rooms every 10 minutes."""
    # Delay initial execution slightly to let the server start up first without blocking
    await asyncio.sleep(5)
    while True:
        try:
            print("WORKER: Running periodic cinema room cleanup...")
            db = firestore.client()
            now = time.time()
            
            def fetch_cinema_rooms():
                return list(db.collection("cinema_rooms").stream())
                
            rooms = await asyncio.to_thread(fetch_cinema_rooms)
            
            for room in rooms:
                data = room.to_dict()
                
                # 1. Skip Upcoming Rooms
                # If a room is scheduled for the future, don't auto-delete it yet.
                scheduled_start = data.get("scheduled_start_time")
                if scheduled_start:
                    try:
                        # Convert to timestamp
                        if scheduled_start.timestamp() > now:
                            continue 
                    except: pass

                # 2. Check Activity & Viewers
                # We start the 24h count only after the room is empty and inactive.
                last_activity = data.get("last_activity") or data.get("created_at")
                
                # Check real-time viewers from Redis/Memory
                viewer_count = await get_room_user_count(room.id)
                
                if viewer_count == 0 and last_activity:
                    try:
                        last_act_ts = last_activity.timestamp()
                        # AUTO-DELETE DISABLED: cinema rooms and movie files are kept
                        # indefinitely unless deleted manually via the admin/host endpoints.
                        # (Previously: if now - last_act_ts > 86400: await cleanup_room_media(room.id))
                        _ = last_act_ts
                    except: pass
                    
        except Exception as e:
            print(f"CINEMA WORKER ERROR: {str(e)}")
            
        await asyncio.sleep(600)

_LAST_ACTIVITY_WRITE: dict = {}


async def update_activity(room_id: str):
    """Throttled last_activity write (at most once per 60s per room) to protect Firestore writes."""
    now = time.time()
    if now - _LAST_ACTIVITY_WRITE.get(room_id, 0) < 60:
        return
    _LAST_ACTIVITY_WRITE[room_id] = now
    try:
        db = firestore.client()
        db.collection("cinema_rooms").document(room_id).update({
            "last_activity": firestore.SERVER_TIMESTAMP
        })
    except: pass

class ConnectionManager:
    def __init__(self):
        # room_id -> list of active websocket connections
        self.active_connections: Dict[str, List[WebSocket]] = {}
        self.user_websockets: Dict[str, WebSocket] = {} # uid -> WebSocket

    async def connect(self, websocket: WebSocket, room_id: str, uid: str = None):
        # websocket is already accepted by the endpoint (so auth failures can close with codes)
        if room_id not in self.active_connections:
            self.active_connections[room_id] = []
        self.active_connections[room_id].append(websocket)
        if uid:
            self.user_websockets[uid] = websocket

    def disconnect(self, websocket: WebSocket, room_id: str, uid: str = None):
        if room_id in self.active_connections:
            try:
                self.active_connections[room_id].remove(websocket)
            except: pass
            if not self.active_connections[room_id]:
                del self.active_connections[room_id]
        if uid and uid in self.user_websockets:
            del self.user_websockets[uid]

    async def broadcast(self, message: dict, room_id: str):
        if room_id in self.active_connections:
            for connection in self.active_connections[room_id]:
                try:
                    await connection.send_json(message)
                except Exception:
                    pass

    async def send_to_user(self, message: dict, uid: str):
        if uid in self.user_websockets:
            try:
                await self.user_websockets[uid].send_json(message)
            except: pass

manager = ConnectionManager()

@router.websocket("/{room_id}/ws")
async def websocket_endpoint(websocket: WebSocket, room_id: str, token: str = None):
    from firebase_admin import auth
    
    # Accept the handshake first so rejections send proper WS close codes
    # (otherwise Starlette/Uvicorn returns an opaque HTTP 403 to the browser).
    await websocket.accept()

    if not token:
        await websocket.close(code=4001, reason="Authentication token missing")
        return
        
    try:
        decoded_token = auth.verify_id_token(token)
        uid = decoded_token.get("uid")
        if not uid:
            await websocket.close(code=4002, reason="Invalid token UID")
            return
            
        is_admin = bool(decoded_token.get("admin") or decoded_token.get("isAdmin", False))
        if not is_admin:
            try:
                db = firestore.client()
                user_doc = db.collection("users").document(uid).get()
                if user_doc.exists:
                    u_data = user_doc.to_dict() or {}
                    is_admin = bool(u_data.get("isAdmin", False) or u_data.get("role") == "admin" or u_data.get("is_admin", False))
            except Exception as fs_err:
                # Firebase ID token is valid; do not fail the WS connection if Firestore is throttled.
                print(f"Cinema WS admin lookup skipped (Firestore): {type(fs_err).__name__}: {fs_err}")
    except Exception as e:
        print(f"Cinema WS Auth Verification Failed: {e}")
        await websocket.close(code=4002, reason=f"Authentication failed: {str(e)}")
        return

    try:
        await manager.connect(websocket, room_id, uid)
        
        # Fetch current state and send to the newly connected user
        current_state = await get_room_state(room_id)
        current_time = await get_room_time(room_id)
        current_users = await get_room_users(room_id)
        
        await websocket.send_json({
            "type": "init",
            "state": current_state,
            "playback": current_time,
            "users": current_users
        })
        
        while True:
            data = await websocket.receive_text()
            message = json.loads(data)
            event_type = message.get("type")
            
            if event_type == "join":
                manager.user_websockets[uid] = websocket
                
                # Check for ban, paid ticket access, and private screening authorization
                db = firestore.client()
                room_doc = await asyncio.to_thread(lambda: db.collection("cinema_rooms").document(room_id).get())
                if room_doc.exists:
                    room_data = room_doc.to_dict()
                    host_uid = room_data.get("host_uid")
                    room_type = room_data.get("room_type", "free")
                    co_hosts = room_data.get("coHosts", {})
                    
                    # 1. Check if banned
                    if room_data.get("bannedUsers", {}).get(uid):
                        await websocket.send_json({"type": "error", "message": "You are banned from this room."})
                        await websocket.close(code=4003, reason="Banned from room")
                        return
                        
                    # 2. Check if paid room and has access pass
                    if room_type == "paid" and host_uid != uid and not is_admin:
                        passes = await asyncio.to_thread(
                            lambda: db.collection("room_access_passes")
                                      .where("room_id", "==", room_id)
                                      .where("user_uid", "==", uid)
                                      .limit(1).get()
                        )
                        if not passes:
                            await websocket.send_json({"type": "error", "message": "Access denied. Ticket required."})
                            await websocket.close(code=4003, reason="Ticket required")
                            return

                    # 3. Check if private room and is authorized guest
                    if room_type == "private" and host_uid != uid and not is_admin:
                        allowed_guests = (room_data.get("private_guests") or []) + (room_data.get("allowed_uids") or [])
                        is_guest = (uid in allowed_guests)
                        if not is_guest:
                            passes = await asyncio.to_thread(
                                lambda: db.collection("room_access_passes")
                                          .where("room_id", "==", room_id)
                                          .where("user_uid", "==", uid)
                                          .limit(1).get()
                            )
                            if not passes:
                                await websocket.send_json({"type": "error", "message": "Access denied. Private screening invitation required."})
                                await websocket.close(code=4003, reason="Private screening invitation required")
                                return

                    # Cache host and co-host info in Redis room state for fast non-blocking controls
                    state = await get_room_state(room_id)
                    state["host_uid"] = host_uid
                    state["coHosts"] = co_hosts
                    state["room_type"] = room_type
                    await set_room_state(room_id, state)
                
                await add_user_to_room(room_id, uid)
                await update_activity(room_id)
                users = await get_room_users(room_id)
                try:
                    db = firestore.client()
                    await asyncio.to_thread(lambda: db.collection("cinema_rooms").document(room_id).update({"active_viewers": len(users)}))
                except Exception as ve:
                    print(f"Notice updating active_viewers on join: {ve}")
                await manager.broadcast({"type": "user_list", "users": users}, room_id)
                
            elif event_type in ["play", "pause", "seek"]:
                state = await get_room_state(room_id)
                host_uid = state.get("host_uid")
                co_hosts = state.get("coHosts", {})
                is_cohost = bool(co_hosts.get(uid) if isinstance(co_hosts, dict) else False)
                
                # Fast in-memory / Redis authorization (or fallback to DB if cache missed)
                if not host_uid:
                    db = firestore.client()
                    room_doc = await asyncio.to_thread(lambda: db.collection("cinema_rooms").document(room_id).get())
                    if room_doc.exists:
                        r_data = room_doc.to_dict()
                        host_uid = r_data.get("host_uid")
                        co_hosts = r_data.get("coHosts", {})
                        is_cohost = bool(co_hosts.get(uid) if isinstance(co_hosts, dict) else False)
                        state["host_uid"] = host_uid
                        state["coHosts"] = co_hosts
                        await set_room_state(room_id, state)

                if host_uid == uid or is_admin or is_cohost:
                    new_time = float(message.get("time", 0.0))
                    status = "playing" if event_type != "pause" else "paused"
                    await update_room_time(room_id, new_time, status)
                    await update_activity(room_id)
                    await manager.broadcast({
                        "type": "playback_sync",
                        "status": status,
                        "time": new_time,
                        "uid": uid
                    }, room_id)
                else:
                    await websocket.send_json({"type": "error", "message": "Only the host, co-host, or admin can control playback."})

            elif event_type == "next_episode":
                state = await get_room_state(room_id)
                host_uid = state.get("host_uid")
                co_hosts = state.get("coHosts", {})
                is_cohost = bool(co_hosts.get(uid) if isinstance(co_hosts, dict) else False)
                
                if not host_uid:
                    db = firestore.client()
                    room_doc = await asyncio.to_thread(lambda: db.collection("cinema_rooms").document(room_id).get())
                    if room_doc.exists:
                        r_data = room_doc.to_dict()
                        host_uid = r_data.get("host_uid")
                        co_hosts = r_data.get("coHosts", {})
                        is_cohost = bool(co_hosts.get(uid) if isinstance(co_hosts, dict) else False)

                if host_uid == uid or is_admin or is_cohost:
                    state["currentEpisodeIndex"] = message.get("index", 0)
                    state["status"] = "playing"
                    state["movieTime"] = 0.0
                    await set_room_state(room_id, state)
                    await update_room_time(room_id, 0.0, "playing")
                    await manager.broadcast({
                        "type": "episode_sync",
                        "index": message.get("index", 0),
                        "uid": uid
                    }, room_id)
                else:
                    await websocket.send_json({"type": "error", "message": "Only the host or co-host can change episodes."})

            elif event_type == "mute_all":
                state = await get_room_state(room_id)
                host_uid = state.get("host_uid")
                co_hosts = state.get("coHosts", {})
                is_cohost = bool(co_hosts.get(uid) if isinstance(co_hosts, dict) else False)
                
                if host_uid == uid or is_admin or is_cohost:
                    muted_val = bool(message.get("mutedAll", False))
                    state["mutedAll"] = muted_val
                    await set_room_state(room_id, state)
                    db = firestore.client()
                    await asyncio.to_thread(lambda: db.collection("cinema_rooms").document(room_id).update({"mutedAll": muted_val}))
                    await manager.broadcast({
                        "type": "room_state_update",
                        "mutedAll": muted_val,
                        "state": state
                    }, room_id)

            elif event_type == "sync_request":
                # Any connected viewer can request the current authoritative playback state.
                current_state = await get_room_state(room_id)
                current_time = await get_room_time(room_id)
                # Ensure we have host/cohost metadata
                if not current_state.get("host_uid"):
                    db = firestore.client()
                    room_doc = await asyncio.to_thread(lambda: db.collection("cinema_rooms").document(room_id).get())
                    if room_doc.exists:
                        r_data = room_doc.to_dict() or {}
                        current_state["host_uid"] = r_data.get("host_uid")
                        current_state["coHosts"] = r_data.get("coHosts", {})
                        current_state["mutedAll"] = r_data.get("mutedAll", current_state.get("mutedAll", False))
                        await set_room_state(room_id, current_state)
                await websocket.send_json({
                    "type": "playback_sync",
                    "status": current_time.get("status", current_state.get("status", "paused")),
                    "time": float(current_time.get("time", current_state.get("movieTime", 0.0)) or 0.0),
                    "state": current_state,
                })

            elif event_type == "kick":
                state = await get_room_state(room_id)
                host_uid = state.get("host_uid")
                co_hosts = state.get("coHosts", {})
                is_cohost = bool(co_hosts.get(uid) if isinstance(co_hosts, dict) else False)
                
                if host_uid == uid or is_admin or is_cohost:
                    target_uid = message.get("target_uid")
                    if target_uid:
                        await manager.send_to_user({"type": "kicked"}, target_uid)
                else:
                    await websocket.send_json({"type": "error", "message": "Only the host can kick users."})
                
    except WebSocketDisconnect:
        manager.disconnect(websocket, room_id, uid)
        if uid:
            await remove_user_from_room(room_id, uid)
        await update_activity(room_id)
        users = await get_room_users(room_id)
        try:
            db = firestore.client()
            await asyncio.to_thread(lambda: db.collection("cinema_rooms").document(room_id).update({"active_viewers": len(users)}))
        except Exception: pass
        await manager.broadcast({"type": "user_list", "users": users}, room_id)
    except Exception as e:
        print(f"WS Error: {e}")
        manager.disconnect(websocket, room_id, uid)
        if uid:
            await remove_user_from_room(room_id, uid)
        await update_activity(room_id)
        users = await get_room_users(room_id)
        try:
            db = firestore.client()
            await asyncio.to_thread(lambda: db.collection("cinema_rooms").document(room_id).update({"active_viewers": len(users)}))
        except Exception: pass
        await manager.broadcast({"type": "user_list", "users": users}, room_id)
