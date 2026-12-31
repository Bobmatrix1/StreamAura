import { useEffect, useState } from 'react';
import { Film, Upload, Trash2, Plus, LayoutDashboard, ClipboardList, Check, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { getAllPreOrders, updatePreOrderStatus } from '@/lib/firebase';
import { uploadManager, type ManagedUpload } from '@/lib/uploadManager';
import { API_BASE_URL } from '@/api/mediaApi';
import { CinemaContentManager } from './CinemaContentManager';
import MovieDownloader from './MovieDownloader';
import type { ViewType } from '@/types';

interface Props { onNavigate: (view: ViewType) => void; }

interface LibraryItem {
  id: string;
  title: string;
  description?: string;
  poster_url?: string;
  video_url?: string;
  year?: string;
  genre?: string;
  rating?: string;
  content_type?: string;
}

let MOVIE_MANAGER_CACHE: { at: number; items: LibraryItem[] } | null = null;
const MOVIE_MANAGER_TTL_MS = 60 * 1000;

export default function MovieManager({ onNavigate: _onNavigate }: Props) {
  const { user } = useAuth();
  const { showSuccess, showError } = useToast();
  const [tab, setTab] = useState<'library' | 'content' | 'preorders' | 'browse'>('browse');
  const [items, setItems] = useState<LibraryItem[]>([]);
  const [preorders, setPreorders] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [uploads, setUploads] = useState<ManagedUpload[]>(uploadManager.getAll());
  const [deleteTarget, setDeleteTarget] = useState<LibraryItem | null>(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [year, setYear] = useState('');
  const [genre, setGenre] = useState('');
  const [rating, setRating] = useState('');
  const [posterFile, setPosterFile] = useState<File | null>(null);
  const [videoFile, setVideoFile] = useState<File | null>(null);

  useEffect(() => uploadManager.subscribe(setUploads), []);

  const tokenHeaders = async () => {
    const { auth } = await import('@/lib/firebase');
    const token = await auth.currentUser?.getIdToken();
    return { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };
  };

  const loadItems = async (force = false) => {
    if (!force && MOVIE_MANAGER_CACHE && Date.now() - MOVIE_MANAGER_CACHE.at < MOVIE_MANAGER_TTL_MS) {
      setItems(MOVIE_MANAGER_CACHE.items);
      return;
    }
    try {
      setLoading(true);
      const res = await fetch(`${API_BASE_URL}/api/cinema/movie-library`);
      const data = await res.json();
      const next = data.items || [];
      MOVIE_MANAGER_CACHE = { at: Date.now(), items: next };
      setItems(next);
    } catch {
      showError('Failed to load movie library');
    } finally {
      setLoading(false);
    }
  };

  const loadPreorders = async () => {
    try {
      setLoading(true);
      const data = await getAllPreOrders();
      setPreorders(data || []);
    } catch {
      showError('Failed to load pre-orders');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { if (tab === 'library') loadItems(); if (tab === 'preorders') loadPreorders(); }, [tab]);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!posterFile || !videoFile || !title.trim()) return showError('Title, poster and video are required');

    const payload = { title: title.trim(), description, year, genre, rating, posterFile, videoFile };
    // Reset form immediately so user can queue another upload.
    setTitle(''); setDescription(''); setYear(''); setGenre(''); setRating(''); setPosterFile(null); setVideoFile(null);
    const pInput = document.getElementById('mgr-poster') as HTMLInputElement | null; if (pInput) pInput.value = '';
    const vInput = document.getElementById('mgr-video') as HTMLInputElement | null; if (vInput) vInput.value = '';
    showSuccess(`Upload started for "${payload.title}". You can keep using the app.`);

    void (async () => {
      try {
        const posterUrl = await uploadManager.uploadFile({
          title: `${payload.title} (Poster)`,
          kind: 'poster',
          file: payload.posterFile,
          folder: 'movies/posters',
          bucketType: 'assets',
          onProgress: () => {},
        });
        const videoUrl = await uploadManager.uploadFile({
          title: `${payload.title} (Video)`,
          kind: 'video',
          file: payload.videoFile,
          folder: 'movies/files',
          bucketType: 'movies',
          onProgress: () => {},
        });
        const res = await fetch(`${API_BASE_URL}/api/cinema/movie-library`, {
          method: 'POST',
          headers: await tokenHeaders(),
          body: JSON.stringify({ title: payload.title, description: payload.description, year: payload.year, genre: payload.genre, rating: payload.rating, poster_url: posterUrl, video_url: videoUrl, content_type: 'movie' }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error((data as any).detail || (data as any).error || `Failed to save movie (${res.status})`);
        showSuccess(`"${payload.title}" saved to Movie Library. Open Movie Library tab to see it.`);
        setTab('library');
        MOVIE_MANAGER_CACHE = null;
        loadItems(true);
      } catch (e: any) {
        if (String(e?.message || '').toLowerCase().includes('cancel')) {
          showError(`Upload cancelled: ${payload.title}`);
        } else {
          showError(e.message || `Upload failed: ${payload.title}`);
        }
      } finally {
        // upload tracked by uploadManager
      }
    })();
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    const id = deleteTarget.id;
    try {
      const res = await fetch(`${API_BASE_URL}/api/cinema/movie-library/${id}`, { method: 'DELETE', headers: await tokenHeaders() });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error((data as any).detail || 'Delete failed');
      setItems(prev => { const next = prev.filter(i => i.id !== id); MOVIE_MANAGER_CACHE = { at: Date.now(), items: next }; return next; });
      setDeleteTarget(null);
      showSuccess('Movie deleted');
    } catch (e: any) {
      showError(e.message || 'Delete failed');
    }
  };

  const markFulfilled = async (id: string) => {
    try {
      await updatePreOrderStatus(id, 'watched');
      setPreorders(prev => prev.map(p => p.id === id ? { ...p, status: 'watched' } : p));
      showSuccess('Pre-order marked fulfilled');
    } catch (e: any) {
      showError(e.message || 'Failed to update');
    }
  };

  if (!user?.isAdmin && !user?.isMovieManager) {
    return <div className="text-white/60">Access denied.</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-black text-slate-900 dark:text-white uppercase tracking-tight flex items-center gap-2"><Film className="w-6 h-6 text-cyan-400" /> Movie Manager</h1>
          <p className="text-xs text-slate-500 dark:text-white/50 font-medium mt-1">Upload/manage movies, carousel flyers, and cinema content.</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Button variant={tab === 'browse' ? 'default' : 'outline'} onClick={() => setTab('browse')} className="rounded-xl text-xs font-bold uppercase">Browse & Upload</Button>
          <Button variant={tab === 'library' ? 'default' : 'outline'} onClick={() => setTab('library')} className="rounded-xl text-xs font-bold uppercase">Movie Library</Button>
          <Button variant={tab === 'preorders' ? 'default' : 'outline'} onClick={() => setTab('preorders')} className="rounded-xl text-xs font-bold uppercase">Pre-Orders</Button>
          <Button variant={tab === 'content' ? 'default' : 'outline'} onClick={() => setTab('content')} className="rounded-xl text-xs font-bold uppercase">Carousel & Content</Button>
        </div>
      </div>

      <Card className="p-4 bg-[#0b1021] border-white/10 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-black uppercase tracking-wider text-white flex items-center gap-2"><Upload className="w-4 h-4 text-cyan-400" /> Uploads</h2>
              <p className="text-[10px] text-white/45 mt-1">Uploads continue while you use the app. Keep this tab/app open until complete. If network drops, they pause and auto-continue.</p>
            </div>
            <span className="text-[10px] text-white/40 font-bold uppercase">{uploads.filter(u => u.status==='uploading' || u.status==='queued' || u.status==='paused').length} active</span>
          </div>
          {uploads.length === 0 ? (
            <div className="text-[11px] text-white/40 border border-dashed border-white/10 rounded-xl p-4 text-center">No uploads yet. Start an upload and it will appear here.</div>
          ) : (
          <div className="space-y-2">
            {uploads.slice(0, 8).map((u) => (
              <div key={u.id} className="p-3 rounded-xl bg-white/5 border border-white/10">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-white truncate">{u.title}</p>
                    <p className="text-[10px] text-white/45 truncate">{u.fileName}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className={`text-[10px] font-black uppercase px-2 py-1 rounded-full ${u.status==='completed' ? 'bg-emerald-500/15 text-emerald-300' : u.status==='error' ? 'bg-rose-500/15 text-rose-300' : u.status==='paused' ? 'bg-amber-500/15 text-amber-300' : u.status==='cancelled' ? 'bg-white/10 text-white/50' : 'bg-cyan-500/15 text-cyan-300'}`}>
                      {u.status}
                    </span>
                    {(u.status === 'uploading' || u.status === 'queued' || u.status === 'paused') && (
                      <button onClick={() => uploadManager.cancel(u.id)} className="p-1.5 rounded-lg bg-white/5 hover:bg-rose-500/20 text-white/60 hover:text-rose-300" title="Cancel upload">
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {(u.status === 'completed' || u.status === 'error' || u.status === 'cancelled') && (
                      <button onClick={() => uploadManager.remove(u.id)} className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-white/50" title="Remove">
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
                <div className="mt-2 h-1.5 bg-white/10 rounded-full overflow-hidden">
                  <div className={`h-full transition-all ${u.status==='error' ? 'bg-rose-500' : u.status==='paused' ? 'bg-amber-400' : u.status==='completed' ? 'bg-emerald-400' : 'bg-cyan-400'}`} style={{ width: `${u.progress}%` }} />
                </div>
                <p className="text-[10px] text-white/40 mt-1">{u.message || ''}</p>
              </div>
            ))}
          </div>
          )}
        </Card>

      {tab === 'content' ? (
        <CinemaContentManager />
      ) : tab === 'browse' ? (
        <div className="space-y-3">
          <div className="p-3 rounded-2xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-200 text-xs font-medium">
            Browse movies like the normal Movies page. Open a movie and use <span className="font-black">Upload to Aura Library</span> (metadata is prefilled, just add the video file).
          </div>
          <MovieDownloader />
        </div>
      ) : tab === 'preorders' ? (
        <Card className="p-5 bg-[#0b1021] border-white/10 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-black uppercase tracking-wider text-white flex items-center gap-2"><ClipboardList className="w-4 h-4 text-cyan-400" /> Pre-Ordered Movies</h2>
            <span className="text-[10px] text-white/40 font-bold uppercase">{preorders.length} items</span>
          </div>
          {loading ? <div className="text-white/50 text-sm">Loading...</div> : preorders.length === 0 ? (
            <div className="text-white/40 text-sm py-8 text-center border border-dashed border-white/10 rounded-xl">No pre-orders yet.</div>
          ) : (
            <div className="space-y-3">
              {preorders.map((p: any) => (
                <div key={p.id} className="flex gap-3 p-3 rounded-xl bg-white/5 border border-white/10 items-center">
                  <div className="w-12 h-16 rounded-lg bg-black/30 overflow-hidden shrink-0">
                    {p.thumbnail ? <img src={p.thumbnail} alt={p.title} className="w-full h-full object-cover" /> : <div className="w-full h-full flex items-center justify-center"><Film className="w-4 h-4 text-white/20" /></div>}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-white truncate">{p.title || p.movieTitle || 'Untitled'}</p>
                    <p className="text-[10px] text-white/40 uppercase">{p.year || ''} {p.userName ? `• Requested by ${p.userName}` : ''}</p>
                    <p className="text-[10px] text-white/30">Status: {p.status || 'pending'}</p>
                  </div>
                  {p.status !== 'watched' && (
                    <Button onClick={() => markFulfilled(p.id)} className="rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white">
                      <Check className="w-3.5 h-3.5 mr-1" /> Mark Fulfilled
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>
      ) : (
        <div className="grid lg:grid-cols-2 gap-6">
          <Card className="p-5 bg-[#0b1021] border-white/10 space-y-4">
            <h2 className="text-sm font-black uppercase tracking-wider text-white flex items-center gap-2"><Plus className="w-4 h-4 text-cyan-400" /> Upload Movie</h2>
            <form onSubmit={handleUpload} className="space-y-3">
              <input value={title} onChange={e => setTitle(e.target.value)} placeholder="Movie title *" className="w-full h-11 px-3 rounded-xl bg-white/5 border border-white/10 text-white text-sm outline-none" />
              <textarea value={description} onChange={e => setDescription(e.target.value)} placeholder="Description" className="w-full min-h-[90px] p-3 rounded-xl bg-white/5 border border-white/10 text-white text-sm outline-none" />
              <div className="grid grid-cols-3 gap-2">
                <input value={year} onChange={e => setYear(e.target.value)} placeholder="Year" className="h-11 px-3 rounded-xl bg-white/5 border border-white/10 text-white text-sm outline-none" />
                <input value={genre} onChange={e => setGenre(e.target.value)} placeholder="Genre" className="h-11 px-3 rounded-xl bg-white/5 border border-white/10 text-white text-sm outline-none" />
                <input value={rating} onChange={e => setRating(e.target.value)} placeholder="Rating" className="h-11 px-3 rounded-xl bg-white/5 border border-white/10 text-white text-sm outline-none" />
              </div>
              <label className="block text-xs text-white/60 font-bold">Poster image *</label>
              <input id="mgr-poster" type="file" accept="image/*" onChange={e => setPosterFile(e.target.files?.[0] || null)} className="block w-full text-xs text-white/70" />
              <label className="block text-xs text-white/60 font-bold">Movie video file *</label>
              <input id="mgr-video" type="file" accept="video/*" onChange={e => setVideoFile(e.target.files?.[0] || null)} className="block w-full text-xs text-white/70" />
              <Button type="submit" className="w-full h-11 rounded-xl font-black uppercase text-xs bg-cyan-600 hover:bg-cyan-500 text-white">
                <Upload className="w-4 h-4 mr-2" /> Start Upload
              </Button>
              <p className="text-[10px] text-white/40 text-center">You can start multiple uploads. Closing this form or switching pages inside the app won’t stop active uploads.</p>
            </form>
          </Card>

          <Card className="p-5 bg-[#0b1021] border-white/10 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-black uppercase tracking-wider text-white flex items-center gap-2"><LayoutDashboard className="w-4 h-4 text-cyan-400" /> Library Movies</h2>
              <span className="text-[10px] text-white/40 font-bold uppercase">{items.length} items</span>
            </div>
            {loading ? <div className="text-white/50 text-sm">Loading...</div> : items.length === 0 ? (
              <div className="text-white/40 text-sm py-8 text-center border border-dashed border-white/10 rounded-xl">No movies uploaded yet.</div>
            ) : (
              <div className="space-y-3 max-h-[620px] overflow-y-auto pr-1">
                {items.map(item => (
                  <div key={item.id} className="flex gap-3 p-3 rounded-xl bg-white/5 border border-white/10">
                    <div className="w-14 h-20 rounded-lg bg-black/30 overflow-hidden shrink-0">
                      {item.poster_url ? <img src={item.poster_url} alt={item.title} className="w-full h-full object-cover" /> : <div className="w-full h-full flex items-center justify-center"><Film className="w-5 h-5 text-white/20" /></div>}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-white truncate">{item.title}</p>
                      <p className="text-[10px] text-white/40 uppercase">{item.year || '—'} {item.genre ? `• ${item.genre}` : ''}</p>
                      <p className="text-[10px] text-white/30 truncate mt-1">{item.description || 'No description'}</p>
                    </div>
                    <Button variant="ghost" size="icon" onClick={() => setDeleteTarget(item)} className="text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 shrink-0">
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      {deleteTarget && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl bg-[#121228] border border-white/10 p-6 shadow-2xl">
            <div className="w-12 h-12 rounded-2xl bg-rose-500/15 border border-rose-500/20 flex items-center justify-center mb-4">
              <Trash2 className="w-6 h-6 text-rose-400" />
            </div>
            <h3 className="text-lg font-black text-white">Delete movie?</h3>
            <p className="text-sm text-white/60 mt-2">
              Delete <span className="text-white font-semibold">"{deleteTarget.title}"</span> from the library. This will also try to remove its files from storage.
            </p>
            <div className="flex gap-3 mt-6">
              <button onClick={() => setDeleteTarget(null)} className="flex-1 py-3 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 text-white font-bold text-sm transition-colors">Cancel</button>
              <button onClick={handleDelete} className="flex-1 py-3 rounded-2xl bg-rose-600 hover:bg-rose-500 text-white font-black text-sm transition-colors">Delete Movie</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}




