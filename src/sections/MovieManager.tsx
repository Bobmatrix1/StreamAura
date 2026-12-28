import { useEffect, useState } from 'react';
import { Film, Upload, Trash2, Plus, Loader2, LayoutDashboard, ClipboardList, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { uploadFile, getAllPreOrders, updatePreOrderStatus } from '@/lib/firebase';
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

export default function MovieManager({ onNavigate: _onNavigate }: Props) {
  const { user } = useAuth();
  const { showSuccess, showError } = useToast();
  const [tab, setTab] = useState<'library' | 'content' | 'preorders' | 'browse'>('browse');
  const [items, setItems] = useState<LibraryItem[]>([]);
  const [preorders, setPreorders] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [progress, setProgress] = useState(0);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [year, setYear] = useState('');
  const [genre, setGenre] = useState('');
  const [rating, setRating] = useState('');
  const [posterFile, setPosterFile] = useState<File | null>(null);
  const [videoFile, setVideoFile] = useState<File | null>(null);

  const tokenHeaders = async () => {
    const { auth } = await import('@/lib/firebase');
    const token = await auth.currentUser?.getIdToken();
    return { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };
  };

  const loadItems = async () => {
    try {
      setLoading(true);
      const res = await fetch(`${API_BASE_URL}/api/cinema/movie-library`);
      const data = await res.json();
      setItems(data.items || []);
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
    try {
      setSaving(true);
      setProgress(1);
      const posterUrl = await uploadFile(posterFile, 'movies/posters', 'assets', (p) => setProgress(Math.round(p * 0.3)));
      const videoUrl = await uploadFile(videoFile, 'movies/files', 'movies', (p) => setProgress(30 + Math.round(p * 0.7)));
      const res = await fetch(`${API_BASE_URL}/api/cinema/movie-library`, {
        method: 'POST',
        headers: await tokenHeaders(),
        body: JSON.stringify({ title, description, year, genre, rating, poster_url: posterUrl, video_url: videoUrl, content_type: 'movie' }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error((data as any).detail || 'Upload failed');
      showSuccess('Movie uploaded to library');
      setTitle(''); setDescription(''); setYear(''); setGenre(''); setRating(''); setPosterFile(null); setVideoFile(null); setProgress(0);
      const p = document.getElementById('mgr-poster') as HTMLInputElement | null; if (p) p.value = '';
      const v = document.getElementById('mgr-video') as HTMLInputElement | null; if (v) v.value = '';
      loadItems();
    } catch (e: any) {
      showError(e.message || 'Upload failed');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Delete this movie from the library?')) return;
    try {
      const res = await fetch(`${API_BASE_URL}/api/cinema/movie-library/${id}`, { method: 'DELETE', headers: await tokenHeaders() });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error((data as any).detail || 'Delete failed');
      setItems(prev => prev.filter(i => i.id !== id));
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
              <Button type="submit" disabled={saving} className="w-full h-11 rounded-xl font-black uppercase text-xs bg-cyan-600 hover:bg-cyan-500 text-white">
                {saving ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Uploading {progress}%</> : <><Upload className="w-4 h-4 mr-2" /> Upload Movie</>}
              </Button>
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
                    <Button variant="ghost" size="icon" onClick={() => handleDelete(item.id)} className="text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 shrink-0">
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
