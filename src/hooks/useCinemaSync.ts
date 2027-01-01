import { useState, useEffect, useRef, useCallback } from 'react';
import AgoraRTC from 'agora-rtc-sdk-ng';
import type { IAgoraRTCClient, ILocalAudioTrack } from 'agora-rtc-sdk-ng';
import { API_BASE_URL } from '../api/mediaApi';
import { auth, db } from '@/lib/firebase';
import { 
  collection, 
  addDoc, 
  onSnapshot, 
  query, 
  orderBy, 
  limit, 
  serverTimestamp,
  doc,
  getDoc,
  updateDoc,
  arrayUnion,
  arrayRemove,
  deleteField
} from 'firebase/firestore';
import { toast } from 'sonner';

interface ChatMessage {
  id: string;
  uid: string;
  text: string;
  userName: string;
  userPhoto: string | null;
  timestamp: any;
  reactions?: Record<string, string[]>; // emoji -> array of uids
  replyTo?: { id: string; text: string; userName?: string; uid?: string } | null;
}

interface CinemaState {
  status: 'playing' | 'paused' | 'waiting';
  movieTime: number;
  hostUid: string;
  mutedAll: boolean;
  currentEpisodeIndex?: number;
}

export const useCinemaSync = (roomId: string | null, user: any, onKicked?: () => void) => {
  const [roomState, setRoomState] = useState<CinemaState | null>(null);
  const [viewers, setViewers] = useState<number>(0);
  const [activeUserUids, setActiveUserUids] = useState<string[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isVoiceActive, setIsVoiceActive] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isLocalTalking, setIsLocalTalking] = useState(false);

  const ws = useRef<WebSocket | null>(null);
  const agoraClient = useRef<IAgoraRTCClient | null>(null);
  const localAudioTrack = useRef<ILocalAudioTrack | null>(null);
  const reconnectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isDestroyedRef = useRef(false);

  // Resilient WebSocket Connection with Automatic Reconnection & Tab Resume
  useEffect(() => {
    if (!roomId || !user) return;
    isDestroyedRef.current = false;

    let retryCount = 0;

    let forceTokenRefresh = false;

  const connectWebSocket = async () => {
      if (isDestroyedRef.current || !roomId || !user) return;

      // Close previous connection if not in OPEN state
      if (ws.current) {
        try {
          if (ws.current.readyState === WebSocket.OPEN) return;
          ws.current.onopen = null;
          ws.current.onerror = null;
          ws.current.onclose = null;
          ws.current.close();
        } catch {}
      }

      let socketBase = import.meta.env.VITE_SOCKET_URL;
      if (!socketBase) {
        if (import.meta.env.VITE_API_URL) {
          const apiUrl = import.meta.env.VITE_API_URL;
          const wsProto = apiUrl.startsWith('https:') ? 'wss:' : 'ws:';
          socketBase = apiUrl.replace(/^https?:/, wsProto);
        } else {
          const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
          socketBase = `${protocol}//${window.location.host}`;
        }
      }

      let token = '';
      try {
        if (auth.currentUser) {
          token = await auth.currentUser.getIdToken(forceTokenRefresh);
          forceTokenRefresh = false;
        } else if (user?.getIdToken) {
          token = await user.getIdToken(forceTokenRefresh);
          forceTokenRefresh = false;
        }
      } catch (e) {
        console.warn('Cinema WS token fetch error:', e);
      }

      if (!token) {
        if (retryCount < 5 && !isDestroyedRef.current) {
          retryCount++;
          if (reconnectTimeoutRef.current) clearTimeout(reconnectTimeoutRef.current);
          reconnectTimeoutRef.current = setTimeout(connectWebSocket, 1000);
        }
        return;
      }

      const socketUrl = `${socketBase}/api/ws/cinema/${roomId}/ws?token=${encodeURIComponent(token)}`;
      
      try {
        const socket = new WebSocket(socketUrl);
        ws.current = socket;

        socket.onopen = () => {
          if (isDestroyedRef.current) {
            try { socket.close(); } catch {}
            return;
          }
          retryCount = 0;
          console.log('Cinema WS Connected');
          if (socket.readyState === WebSocket.OPEN) {
            socket.send(JSON.stringify({ type: 'join', uid: user.uid }));
          }
        };

        socket.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);
            
            switch (data.type) {
              case 'init': {
                const playback = data.playback || {};
                const mergedState: CinemaState = {
                  status: playback.status || data.state?.status || 'paused',
                  movieTime: typeof playback.time === 'number' ? playback.time : (data.state?.movieTime || 0),
                  hostUid: data.state?.host_uid || '',
                  mutedAll: Boolean(data.state?.mutedAll),
                  currentEpisodeIndex: data.state?.currentEpisodeIndex ?? 0
                };
                setRoomState(mergedState);
                if (data.users && Array.isArray(data.users)) {
                  setActiveUserUids(data.users);
                  setViewers(data.users.length);
                }
                break;
              }
              case 'playback_sync':
                setRoomState(prev => {
                  const base = prev || {
                    status: 'paused' as const,
                    movieTime: 0,
                    hostUid: data.state?.host_uid || '',
                    mutedAll: Boolean(data.state?.mutedAll),
                    currentEpisodeIndex: data.state?.currentEpisodeIndex ?? 0,
                  };
                  return {
                    ...base,
                    status: data.status || base.status,
                    movieTime: typeof data.time === 'number' ? data.time : base.movieTime,
                    hostUid: data.state?.host_uid || base.hostUid,
                    mutedAll: data.state?.mutedAll !== undefined ? Boolean(data.state.mutedAll) : base.mutedAll,
                    currentEpisodeIndex: data.state?.currentEpisodeIndex ?? base.currentEpisodeIndex,
                  };
                });
                break;
              case 'episode_sync':
                setRoomState(prev => prev ? { ...prev, currentEpisodeIndex: data.index, movieTime: 0, status: 'playing' } : null);
                break;
              case 'room_state_update':
                setRoomState(prev => ({ ...(prev || {}), ...(data.state || {}), mutedAll: data.mutedAll !== undefined ? data.mutedAll : (prev?.mutedAll ?? false) } as CinemaState));
                break;
              case 'user_list':
                setActiveUserUids(data.users || []);
                setViewers(data.users ? data.users.length : 0);
                break;
              case 'kicked':
                toast.warning("You have been kicked from the room.");
                sessionStorage.removeItem('aura_active_cinema_room_id');
                if (onKicked) onKicked();
                else window.dispatchEvent(new CustomEvent('aura_leave_cinema'));
                break;
              case 'error':
                toast.error(data.message || 'Cinema connection notice');
                break;
            }
          } catch (err) {
            console.error('Error parsing cinema WS message:', err);
          }
        };

        socket.onerror = () => {
          forceTokenRefresh = true;
          auth.currentUser?.getIdToken(true).catch(() => {});
        };

        socket.onclose = (event) => {
          if (isDestroyedRef.current) return;
          
          if (event.code === 4003) {
            // Ticket required or banned - do not loop reconnect
            return;
          }

          if (event.code === 4001 || event.code === 4002 || event.code === 1006) {
            // Handshake rejected or abnormal close: force-refresh token for next retry
            forceTokenRefresh = true;
            auth.currentUser?.getIdToken(true).catch(() => {});
          }

          // Reconnect with backoff (1s, 1.5s, 2.25s, max 8s)
          const delay = Math.min(1000 * Math.pow(1.5, Math.min(retryCount, 5)), 8000);
          retryCount++;
          
          if (reconnectTimeoutRef.current) clearTimeout(reconnectTimeoutRef.current);
          reconnectTimeoutRef.current = setTimeout(() => {
            if (!isDestroyedRef.current) {
              connectWebSocket();
            }
          }, delay);
        };

        socket.onerror = (err) => {
          if (isDestroyedRef.current) return;
          console.warn('Cinema WS error:', err);
        };
      } catch (err) {
        console.error('Failed to create cinema WebSocket:', err);
      }
    };

    connectWebSocket();

    // Reconnect immediately when user switches back to the tab / app
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && !isDestroyedRef.current) {
        if (!ws.current || ws.current.readyState !== WebSocket.OPEN) {
          if (reconnectTimeoutRef.current) clearTimeout(reconnectTimeoutRef.current);
          connectWebSocket();
        } else {
          // Re-affirm join presence
          try {
            ws.current.send(JSON.stringify({ type: 'join', uid: user.uid }));
          } catch {}
        }
      }
    };

    // Reconnect when network goes online
    const handleOnline = () => {
      if (!isDestroyedRef.current) {
        if (reconnectTimeoutRef.current) clearTimeout(reconnectTimeoutRef.current);
        connectWebSocket();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('online', handleOnline);

    return () => {
      isDestroyedRef.current = true;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('online', handleOnline);
      if (reconnectTimeoutRef.current) clearTimeout(reconnectTimeoutRef.current);
      if (ws.current) {
        try {
          ws.current.onopen = null;
          ws.current.onerror = null;
          ws.current.onclose = null;
          ws.current.close();
        } catch {}
        ws.current = null;
      }
    };
  }, [roomId, user, onKicked]);

  // Persistent Firestore Chat Logic
  useEffect(() => {
    if (!roomId) return;

    const chatRef = collection(db, 'cinema_rooms', roomId, 'chat');
    const q = query(chatRef, orderBy('timestamp', 'asc'), limit(100));

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const newMessages = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as ChatMessage[];
      setMessages(newMessages);
    });

    return () => unsubscribe();
  }, [roomId]);

  // Live Firestore Room Document Listener (Realtime Active Viewers Fallback)
  useEffect(() => {
    if (!roomId) return;

    const roomRef = doc(db, 'cinema_rooms', roomId);
    const unsubscribe = onSnapshot(roomRef, (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.data();
        if (typeof data.active_viewers === 'number') {
          setViewers(prev => Math.max(prev, data.active_viewers));
        }
      }
    });

    return () => unsubscribe();
  }, [roomId]);

  // Sync controls (Host Only)
  const syncPlayback = useCallback((status: 'play' | 'pause' | 'seek', time: number) => {
    if (ws.current?.readyState === WebSocket.OPEN) {
      ws.current.send(JSON.stringify({ type: status, time, uid: user?.uid }));
    }
  }, [user]);

  const requestSync = useCallback(() => {
    if (ws.current?.readyState === WebSocket.OPEN) {
      ws.current.send(JSON.stringify({ type: 'sync_request', uid: user?.uid }));
    } else {
      toast.error('Not connected to cinema room. Reconnecting...');
    }
  }, [user]);

  const syncEpisode = useCallback((index: number) => {
    if (ws.current?.readyState === WebSocket.OPEN) {
      ws.current.send(JSON.stringify({ type: 'next_episode', index, uid: user?.uid }));
    }
  }, [user]);

  const sendChatMessage = useCallback(async (text: string, replyTo?: { id: string; text: string; userName?: string; uid?: string } | null) => {
    if (!roomId || !user || !text.trim()) return;

    try {
      await addDoc(collection(db, 'cinema_rooms', roomId, 'chat'), {
        uid: user.uid,
        userName: user.displayName || 'Anonymous',
        userPhoto: user.photoURL,
        text: text.trim(),
        timestamp: serverTimestamp(),
        reactions: {},
        ...(replyTo ? { replyTo: { id: replyTo.id, text: String(replyTo.text || '').slice(0, 140), userName: replyTo.userName || 'User', uid: replyTo.uid || '' } } : {})
      });
    } catch (err) {
      console.error('Failed to send message:', err);
    }
  }, [roomId, user]);

  const reactToMessage = useCallback(async (messageId: string, emoji: string) => {
    if (!roomId || !user) return;

    try {
      const msgRef = doc(db, 'cinema_rooms', roomId, 'chat', messageId);
      const msgSnap = await getDoc(msgRef);
      
      if (msgSnap.exists()) {
        const reactions = msgSnap.data().reactions || {};
        const uids = reactions[emoji] || [];
        
        if (uids.includes(user.uid)) {
          // Remove reaction
          const newUids = uids.filter((id: string) => id !== user.uid);
          if (newUids.length === 0) {
            await updateDoc(msgRef, {
              [`reactions.${emoji}`]: deleteField()
            });
          } else {
            await updateDoc(msgRef, {
              [`reactions.${emoji}`]: arrayRemove(user.uid)
            });
          }
        } else {
          // Add reaction
          await updateDoc(msgRef, {
            [`reactions.${emoji}`]: arrayUnion(user.uid)
          });
        }
      }
    } catch (err) {
      console.error('Failed to react:', err);
    }
  }, [roomId, user]);

  // Agora Logic
  const joinVoice = async () => {
    if (!roomId || !user) return;
    
    try {
      const idToken = await auth.currentUser?.getIdToken();
      if (!idToken) throw new Error('Authentication token missing');

      const response = await fetch(`${API_BASE_URL}/api/cinema/agora/token`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${idToken}`
        },
        body: JSON.stringify({ room_id: roomId, role: 'publisher' })
      });
      
      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.detail || `Server returned ${response.status}`);
      }
      
      const data = await response.json();
      if (!data.app_id || !data.token) {
        throw new Error('Invalid response from token server');
      }

      const { token, uid, app_id } = data;

      agoraClient.current = AgoraRTC.createClient({ mode: 'rtc', codec: 'vp8' });
      await agoraClient.current.join(app_id, roomId, token, uid);

      // Enable volume indicator for audio ducking
      (AgoraRTC as any).setParameter?.('AUDIO_VOLUME_INDICATION_INTERVAL', 200);
      agoraClient.current.enableAudioVolumeIndicator();
      agoraClient.current.on('volume-indicator', (volumes) => {
        // Detect if any remote user is speaking with volume level > 12
        const remoteSpeaking = volumes.some(v => v.level > 12);
        setIsSpeaking(remoteSpeaking);
      });

      localAudioTrack.current = await AgoraRTC.createMicrophoneAudioTrack();
      await localAudioTrack.current.setEnabled(false); // Start muted by default for Push-to-Talk
      setIsMuted(true);
      await agoraClient.current.publish([localAudioTrack.current]);

      agoraClient.current.on('user-published', async (remoteUser, mediaType) => {
        if (mediaType === 'audio') {
          await agoraClient.current?.subscribe(remoteUser, mediaType);
          remoteUser.audioTrack?.play();
        }
      });

      setIsVoiceActive(true);
    } catch (err) {
      console.error('Agora join error:', err);
    }
  };

  const startPushToTalk = useCallback(async () => {
    if (localAudioTrack.current) {
      try {
        await localAudioTrack.current.setEnabled(true);
        setIsMuted(false);
        setIsLocalTalking(true);
      } catch (err) {
        console.warn('PTT start error:', err);
      }
    }
  }, []);

  const stopPushToTalk = useCallback(async () => {
    if (localAudioTrack.current) {
      try {
        await localAudioTrack.current.setEnabled(false);
        setIsMuted(true);
        setIsLocalTalking(false);
      } catch (err) {
        console.warn('PTT stop error:', err);
      }
    }
  }, []);

  const toggleMute = async () => {
    if (localAudioTrack.current) {
      const newMute = !isMuted;
      await localAudioTrack.current.setEnabled(!newMute);
      setIsMuted(newMute);
      setIsLocalTalking(!newMute);
    }
  };

  const leaveVoice = async () => {
    localAudioTrack.current?.stop();
    localAudioTrack.current?.close();
    await agoraClient.current?.leave();
    setIsVoiceActive(false);
    setIsLocalTalking(false);
    setIsSpeaking(false);
  };

  const toggleMuteAll = useCallback((muted: boolean) => {
    if (ws.current?.readyState === WebSocket.OPEN) {
      ws.current.send(JSON.stringify({ type: 'mute_all', mutedAll: muted, uid: user?.uid }));
    }
  }, [user]);

  return {
    roomState,
    viewers,
    activeUserUids,
    messages,
    isVoiceActive,
    isMuted,
    isSpeaking,
    isLocalTalking,
    startPushToTalk,
    stopPushToTalk,
    syncPlayback,
    requestSync,
    syncEpisode,
    toggleMuteAll,
    sendChatMessage,
    joinVoice,
    leaveVoice,
    toggleMute,
    reactToMessage,
    moderateUser: async (uid: string, action: 'kick' | 'ban' | 'mute' | 'unmute' | 'cohost') => {
      if (!roomId) return;
      const roomRef = doc(db, 'cinema_rooms', roomId);
      
      if (action === 'kick') {
        // 1. Update Firestore (optional, for record)
        await updateDoc(roomRef, { [`kickedUsers.${uid}`]: serverTimestamp() });
        // 2. Send WS message for immediate disconnection
        if (ws.current?.readyState === WebSocket.OPEN) {
          ws.current.send(JSON.stringify({ type: 'kick', target_uid: uid }));
        }
        toast.success("User kicked");
      } else if (action === 'ban') {
        await updateDoc(roomRef, { [`bannedUsers.${uid}`]: true });
        toast.success("User banned");
      } else if (action === 'mute') {
        await updateDoc(roomRef, { [`mutedUsers.${uid}`]: true });
        toast.success("User muted");
      } else if (action === 'unmute') {
        await updateDoc(roomRef, { [`mutedUsers.${uid}`]: deleteField() });
        toast.success("User unmuted");
      } else if (action === 'cohost') {
        await updateDoc(roomRef, { [`coHosts.${uid}`]: true });
        toast.success("Appointed as Co-Host");
      }
    }
  };
};
