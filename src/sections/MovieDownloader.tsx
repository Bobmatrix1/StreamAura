import React, { useState, useEffect, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Film, 
  Search, 
  Download, 
  Star, 
  X, 
  Play, 
  Check, 
  ShieldAlert, 
  Info, 
  RefreshCw, 
  Tv, 
  Layers, 
  List, 
  Edit3,
  Flame,
  TrendingUp,
  Compass,
  Clapperboard,
  Heart,
  Zap,
  Globe,
  Award,
  Smile,
  Video,
  ChevronRight,
  ArrowLeft,
  SlidersHorizontal,
  Loader2,
  ArrowUpRight,
  Users,
  Clock,
  Upload,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { uploadManager } from '@/lib/uploadManager';
import * as mediaApi from '../api/mediaApi';
import { 
  logSearch, 
  checkCloudMovie, 
  createPreOrder, 
  getMyPreOrders, 
  listenToMyPreOrders,
  updatePreOrderStatus,
  type CloudMovie,
  type PreOrder
} from '../lib/firebase';
import { SEO } from '../components/SEO';
import type { MovieInfo } from '../types';
import { Card } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Badge } from '../components/ui/badge';

// Genre / Category Filter Definition
export interface GenreItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  color: string;
  badgeBg: string;
  badgeBorder: string;
  searchKeyword?: string;
  description?: string;
}

export const GENRE_FILTERS: GenreItem[] = [
  { id: 'all', label: 'All Discovery', icon: <Compass className="w-3.5 h-3.5" />, color: 'text-cyan-400', badgeBg: 'bg-cyan-500/15', badgeBorder: 'border-cyan-500/30', description: 'Curated 4K blockbuster library & popular releases' },
  { id: 'trending', label: 'Trending Hits', icon: <Flame className="w-3.5 h-3.5" />, color: 'text-amber-400', badgeBg: 'bg-amber-500/15', badgeBorder: 'border-amber-500/30', description: 'Most watched titles right now across cinema' },
  { id: 'popular', label: 'Popular Releases', icon: <TrendingUp className="w-3.5 h-3.5" />, color: 'text-purple-400', badgeBg: 'bg-purple-500/15', badgeBorder: 'border-purple-500/30', searchKeyword: 'popular', description: 'Box office blockbusters and audience favorites' },
  { id: 'action', label: 'Action & Adventure', icon: <Zap className="w-3.5 h-3.5" />, color: 'text-rose-400', badgeBg: 'bg-rose-500/15', badgeBorder: 'border-rose-500/30', searchKeyword: 'action', description: 'High-octane fights, thrillers, stunts & superhero sagas' },
  { id: 'african', label: 'Nollywood & Africa', icon: <Globe className="w-3.5 h-3.5" />, color: 'text-emerald-400', badgeBg: 'bg-emerald-500/15', badgeBorder: 'border-emerald-500/30', searchKeyword: 'nollywood', description: 'Premier Nollywood blockbusters and authentic African cinema' },
  { id: 'kdrama', label: 'K-Drama & Asian', icon: <Tv className="w-3.5 h-3.5" />, color: 'text-pink-400', badgeBg: 'bg-pink-500/15', badgeBorder: 'border-pink-500/30', searchKeyword: 'kdrama', description: 'Addictive Korean dramas, anime series & Asian hits' },
  { id: 'comedy', label: 'Comedy & Laughs', icon: <Smile className="w-3.5 h-3.5" />, color: 'text-yellow-400', badgeBg: 'bg-yellow-500/15', badgeBorder: 'border-yellow-500/30', searchKeyword: 'comedy', description: 'Hilarious comedies, sitcoms and laugh-out-loud hits' },
  { id: 'romance', label: 'Romance & Love', icon: <Heart className="w-3.5 h-3.5" />, color: 'text-rose-400', badgeBg: 'bg-rose-500/15', badgeBorder: 'border-rose-500/30', searchKeyword: 'romance', description: 'Heartfelt romances, emotional chemistry & passionate stories' },
  { id: 'animation', label: 'Animation & Anime', icon: <Video className="w-3.5 h-3.5" />, color: 'text-indigo-400', badgeBg: 'bg-indigo-500/15', badgeBorder: 'border-indigo-500/30', searchKeyword: 'animation', description: 'Stunning animated features, Japanese anime & 3D films' },
  { id: 'scifi', label: 'Sci-Fi & Fantasy', icon: <Zap className="w-3.5 h-3.5" />, color: 'text-blue-400', badgeBg: 'bg-blue-500/15', badgeBorder: 'border-blue-500/30', searchKeyword: 'sci-fi', description: 'Mind-bending futures, space exploration & magical realms' },
  { id: 'horror', label: 'Horror & Thriller', icon: <ShieldAlert className="w-3.5 h-3.5" />, color: 'text-red-400', badgeBg: 'bg-red-500/15', badgeBorder: 'border-red-500/30', searchKeyword: 'horror', description: 'Spine-chilling scares, supernatural mysteries & psychological thrills' },
  { id: 'crime', label: 'Crime & Mystery', icon: <Clapperboard className="w-3.5 h-3.5" />, color: 'text-orange-400', badgeBg: 'bg-orange-500/15', badgeBorder: 'border-orange-500/30', searchKeyword: 'crime', description: 'Underworld heists, detective suspense & thrilling mysteries' },
  { id: 'drama', label: 'Drama & Stories', icon: <Film className="w-3.5 h-3.5" />, color: 'text-teal-400', badgeBg: 'bg-teal-500/15', badgeBorder: 'border-teal-500/30', searchKeyword: 'drama', description: 'Deep human stories, powerful acting and award-winning scripts' },
  { id: 'family', label: 'Family & Kids', icon: <Smile className="w-3.5 h-3.5" />, color: 'text-amber-300', badgeBg: 'bg-amber-400/15', badgeBorder: 'border-amber-400/30', searchKeyword: 'family', description: 'Wholesome entertainment and adventures for the whole family' },
  { id: 'top_rated', label: 'Top Rated (IMDb 8+)', icon: <Award className="w-3.5 h-3.5" />, color: 'text-amber-300', badgeBg: 'bg-amber-400/15', badgeBorder: 'border-amber-400/30', description: 'Critically acclaimed masterpieces with top IMDb scores' },
];

const RotatingSpinner = () => (
  <div className="w-8 h-8 relative">
    <div className="absolute inset-0 rounded-full border-2 border-primary/20" />
    <div className="absolute inset-0 rounded-full border-2 border-t-primary animate-spin" />
  </div>
);

// Category visual helper
const getCategoryMeta = (catName: string) => {
  const lower = catName.toLowerCase();
  if (lower.includes('action') || lower.includes('fight') || lower.includes('war') || lower.includes('stunt')) {
    return {
      genreId: 'action',
      icon: <Zap className="w-4 h-4 text-rose-400" />,
      tagline: 'High-octane blockbusters & adrenaline adventures',
      accentColor: 'from-rose-500 to-orange-500'
    };
  }
  if (lower.includes('africa') || lower.includes('nollywood') || lower.includes('nigeria') || lower.includes('black shows')) {
    return {
      genreId: 'african',
      icon: <Globe className="w-4 h-4 text-emerald-400" />,
      tagline: 'Premier Nollywood & top African cinema and series',
      accentColor: 'from-emerald-500 to-teal-500'
    };
  }
  if (lower.includes('k-drama') || lower.includes('c-drama') || lower.includes('asian') || lower.includes('korean')) {
    return {
      genreId: 'kdrama',
      icon: <Tv className="w-4 h-4 text-pink-400" />,
      tagline: 'Addictive Korean & Asian dramas, emotional storytelling',
      accentColor: 'from-pink-500 to-purple-500'
    };
  }
  if (lower.includes('romance') || lower.includes('love') || lower.includes('passion') || lower.includes('bl story') || lower.includes('teen romance')) {
    return {
      genreId: 'romance',
      icon: <Heart className="w-4 h-4 text-rose-400" />,
      tagline: 'Heartfelt romances, chemistry & passionate stories',
      accentColor: 'from-rose-500 to-pink-500'
    };
  }
  if (lower.includes('animat') || lower.includes('cartoon') || lower.includes('anime')) {
    return {
      genreId: 'animation',
      icon: <Video className="w-4 h-4 text-cyan-400" />,
      tagline: 'Stunning animated features & top Japanese anime',
      accentColor: 'from-cyan-500 to-blue-500'
    };
  }
  if (lower.includes('comedy') || lower.includes('laugh') || lower.includes('sitcom')) {
    return {
      genreId: 'comedy',
      icon: <Smile className="w-4 h-4 text-yellow-400" />,
      tagline: 'Laugh-out-loud comedies, sitcoms & feel-good entertainment',
      accentColor: 'from-yellow-500 to-amber-500'
    };
  }
  if (lower.includes('sci-fi') || lower.includes('fantasy') || lower.includes('superhero') || lower.includes('epic fantasy')) {
    return {
      genreId: 'scifi',
      icon: <Zap className="w-4 h-4 text-blue-400" />,
      tagline: 'Visionary sci-fi, superheroes & epic fantasy worlds',
      accentColor: 'from-blue-500 to-indigo-500'
    };
  }
  if (lower.includes('horror') || lower.includes('thrill')) {
    return {
      genreId: 'horror',
      icon: <ShieldAlert className="w-4 h-4 text-red-400" />,
      tagline: 'Dark mysteries, supernatural thrills & suspense',
      accentColor: 'from-red-500 to-rose-600'
    };
  }
  if (lower.includes('crime') || lower.includes('gangster') || lower.includes('mystery') || lower.includes('heist')) {
    return {
      genreId: 'crime',
      icon: <Clapperboard className="w-4 h-4 text-orange-400" />,
      tagline: 'Underworld crime, gangster sagas & detective suspense',
      accentColor: 'from-orange-500 to-amber-600'
    };
  }
  if (lower.includes('drama') || lower.includes('masterpiece')) {
    return {
      genreId: 'drama',
      icon: <Film className="w-4 h-4 text-teal-400" />,
      tagline: 'Deep human stories, powerful acting and award-winning scripts',
      accentColor: 'from-teal-500 to-emerald-600'
    };
  }
  if (lower.includes('family') || lower.includes('kid') || lower.includes('children')) {
    return {
      genreId: 'family',
      icon: <Smile className="w-4 h-4 text-amber-300" />,
      tagline: 'Wholesome entertainment and adventures for the whole family',
      accentColor: 'from-amber-400 to-yellow-500'
    };
  }
  if (lower.includes('adventure')) {
    return {
      genreId: 'action',
      icon: <Zap className="w-4 h-4 text-rose-400" />,
      tagline: 'Thrilling journeys, exploration & adrenaline adventures',
      accentColor: 'from-rose-500 to-orange-500'
    };
  }
  if (lower.includes('top rated') || lower.includes('acclaimed') || lower.includes('award')) {
    return {
      genreId: 'top_rated',
      icon: <Award className="w-4 h-4 text-amber-300" />,
      tagline: 'Critically acclaimed masterpieces & IMDb top rated',
      accentColor: 'from-amber-500 to-yellow-500'
    };
  }
  if (lower.includes('popular') || lower.includes('hot') || lower.includes('coming soon') || lower.includes('bet+')) {
    return {
      genreId: 'popular',
      icon: <Flame className="w-4 h-4 text-amber-400" />,
      tagline: 'Most watched & trending across StreamAura Cinema',
      accentColor: 'from-amber-500 to-orange-500'
    };
  }
  return {
    genreId: 'trending',
    icon: <Clapperboard className="w-4 h-4 text-indigo-400" />,
    tagline: 'Specially curated entertainment selections',
    accentColor: 'from-indigo-500 to-cyan-500'
  };
};

interface ActiveSectionState {
  title: string;
  genreId: string;
  tagline?: string;
  icon?: React.ReactNode;
  items: MovieInfo[];
  page: number;
  hasMore: boolean;
  isLoadingMore: boolean;
  searchFilter: string;
  sortBy: 'default' | 'rating' | 'year' | 'title';
}

// Module-level persistent cache across mounts / tab switches (0ms load time & zero blank screen)
interface MovieCacheState {
  trendingRows: {
    movie: { id: string; category: string; genreId: string; items: MovieInfo[] }[];
    series: { id: string; category: string; genreId: string; items: MovieInfo[] }[];
  };
  genreSections: Record<string, MovieInfo[]>;
  searchResults: {
    movie: MovieInfo[];
    series: MovieInfo[];
  };
  movieDetails: Map<string, MovieInfo>;
  savedScrollY: number;
  savedMainScrollTop: number;
  searchType: 'movie' | 'series';
  activeTab: 'search' | 'library';
  selectedGenre: string;
  query: string;
  activeSection: ActiveSectionState | null;
}

const movieGlobalCache: MovieCacheState = {
  trendingRows: { movie: [], series: [] },
  genreSections: {},
  searchResults: { movie: [], series: [] },
  movieDetails: new Map(),
  savedScrollY: 0,
  savedMainScrollTop: 0,
  searchType: 'movie',
  activeTab: 'search',
  selectedGenre: 'all',
  query: '',
  activeSection: null
};

// Global set of image URLs that have been successfully loaded across the session
const preloadedImageUrls = new Set<string>();

const MovieDownloader: React.FC = () => {
  const { user, requireAuth } = useAuth();

  // Aura Library (manager-uploaded movies)
  const [auraLibraryMovies, setAuraLibraryMovies] = useState<any[]>([]);
  const [libraryActionMovie, setLibraryActionMovie] = useState<any | null>(null);
  const [soloPlayerMovie, setSoloPlayerMovie] = useState<any | null>(null);
  const [creatingRoom, setCreatingRoom] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState<Record<string, number>>({});
  const [downloadingIds, setDownloadingIds] = useState<Record<string, boolean>>({});
  const [uploadMovieTarget, setUploadMovieTarget] = useState<any | null>(null);
  const [uploadMovieFile, setUploadMovieFile] = useState<File | null>(null);
  const [uploadingMovie, setUploadingMovie] = useState(false);
  const [uploadMovieProgress, setUploadMovieProgress] = useState(0);

  const handleOpenUploadMovie = (movie: any) => {
    setUploadMovieTarget(movie);
    setUploadMovieFile(null);
    setUploadMovieProgress(0);
  };

  const handleUploadMovieFromDetails = async () => {
    if (!uploadMovieTarget) return;
    if (!uploadMovieFile) return showError('Please select a movie video file');
    const meta = uploadMovieTarget;
    const file = uploadMovieFile;
    // Close modal immediately; upload continues in background via uploadManager.
    setUploadMovieTarget(null);
    setUploadMovieFile(null);
    setUploadMovieProgress(0);
    setUploadingMovie(false);
    showSuccess(`Upload started for "${meta.title || meta.name || 'Movie'}". Track progress in Movie Manager.`);

    void (async () => {
      try {
        const videoUrl = await uploadManager.uploadFile({
          title: `${meta.title || meta.name || 'Movie'} (Video)`,
          kind: 'video',
          file,
          folder: 'movies/files',
          bucketType: 'movies',
          onProgress: (p) => setUploadMovieProgress(p),
        });
        const { auth } = await import('../lib/firebase');
        const token = await auth.currentUser?.getIdToken();
        const payload = {
          title: meta.title || meta.name || 'Untitled',
          description: meta.description || meta.tmdb?.overview || '',
          poster_url: meta.thumbnail || meta.poster_url || '',
          video_url: videoUrl,
          year: String(meta.year || meta.release_date?.slice(0,4) || ''),
          genre: Array.isArray(meta.genres) ? meta.genres.join(', ') : (meta.genre || ''),
          rating: String(meta.rating || meta.tmdb?.vote_average || ''),
          content_type: meta.mediaType === 'series' ? 'series' : 'movie',
        };
        const res = await fetch(`${mediaApi.API_BASE_URL}/api/cinema/movie-library`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify(payload),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error((data as any).detail || (data as any).error || `Failed to save movie (${res.status})`);
        showSuccess('Movie saved to Aura Library. It should now appear as available.');
        try {
          const r = await fetch(`${mediaApi.API_BASE_URL}/api/cinema/movie-library`);
          const d = await r.json();
          setAuraLibraryMovies(Array.isArray(d.items) ? d.items : []);
        } catch {}
      } catch (e: any) {
        if (!String(e?.message || '').toLowerCase().includes('cancel')) {
          showError(e.message || 'Failed to upload movie');
        }
      }
    })();
  };

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(`${mediaApi.API_BASE_URL}/api/cinema/movie-library`);
        const data = await res.json();
        setAuraLibraryMovies(Array.isArray(data.items) ? data.items : []);
      } catch (e) {
        // silent
      }
    })();
  }, []);

  const findAuraLibraryMatch = (movie: any) => {
    if (!movie) return null;
    if (movie.auraLibraryId) {
      const byLibId = auraLibraryMovies.find((a: any) => String(a.id) === String(movie.auraLibraryId));
      if (byLibId) return byLibId;
    }
    if (movie.video_url) {
      const byVideoUrl = auraLibraryMovies.find((a: any) => a.video_url && a.video_url === movie.video_url);
      if (byVideoUrl) return byVideoUrl;
    }
    const t = String(movie.title || movie.name || '').trim().toLowerCase();
    const y = String(movie.year || '').trim();
    const id = String(movie.id || '');
    return auraLibraryMovies.find((a: any) => {
      if (id && String(a.tmdb_id || '') === id) return true;
      const at = String(a.title || '').trim().toLowerCase();
      const ay = String(a.year || '').trim();
      if (!t || !at) return false;
      return at === t && (!y || !ay || y === ay);
    }) || null;
  };

  const handleWatchSolo = async (movie: any) => {
    setLibraryActionMovie(null);
    const sourceUrl = movie.video_url || movie.movie_file || movie.streamUrl;
    if (!sourceUrl) return showError('No playable video URL found for this movie.');
    try {
      const { auth } = await import('../lib/firebase');
      const token = await auth.currentUser?.getIdToken?.();
      const headers: Record<string, string> = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;
      const res = await fetch(`${mediaApi.API_BASE_URL}/api/cinema/stream-url?${new URLSearchParams({ url: sourceUrl }).toString()}`, { headers });
      const data = await res.json().catch(() => ({} as any));
      const finalUrl = (res.ok && (data.stream_url || data.streamUrl)) ? (data.stream_url || data.streamUrl) : sourceUrl;
      setSoloPlayerMovie({ ...movie, __playUrl: finalUrl });
    } catch {
      setSoloPlayerMovie({ ...movie, __playUrl: sourceUrl });
    }
  };

  const handleDownloadLibraryMovie = async (movie: any) => {
    const sourceUrl = movie.video_url || movie.movie_file || movie.streamUrl || movie.downloadUrl;
    if (!sourceUrl) return showError('No downloadable file for this movie');
    const id = String(movie.id || movie._id || sourceUrl);
    if (downloadingIds[id]) return;
    setDownloadingIds(prev => ({ ...prev, [id]: true }));
    setDownloadProgress(prev => ({ ...prev, [id]: 0 }));
    const fileName = `${(movie.title || 'movie').replace(/[^a-z0-9]/gi, '_')}.mp4`;
    try {
      const { auth } = await import('../lib/firebase');
      const { showDownloadStartingNotification, updateDownloadProgressNotification, showDownloadCompleteNotification } = await import('../lib/downloadNotification');
      const token = await auth.currentUser?.getIdToken?.();
      const headers: Record<string, string> = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;
      const params = new URLSearchParams({ url: sourceUrl });
      const res = await fetch(`${mediaApi.API_BASE_URL}/api/cinema/stream-url?${params.toString()}`, { headers });
      const data = await res.json().catch(() => ({} as any));
      const finalUrl = (res.ok && (data.stream_url || data.streamUrl)) ? (data.stream_url || data.streamUrl) : sourceUrl;
      if (!res.ok && data?.error) {
        throw new Error(data.error || 'Could not get download URL');
      }

      await showDownloadStartingNotification(fileName, id).catch(() => {});

      const dlRes = await fetch(finalUrl);
      if (!dlRes.ok) throw new Error(`Download failed (${dlRes.status})`);
      const total = Number(dlRes.headers.get('content-length') || 0);
      const reader = dlRes.body?.getReader();
      if (!reader) {
        const a = document.createElement('a');
        a.href = finalUrl; a.download = fileName; a.rel = 'noopener';
        document.body.appendChild(a); a.click(); document.body.removeChild(a);
        setDownloadProgress(prev => ({ ...prev, [id]: 100 }));
        await showDownloadCompleteNotification(fileName, id).catch(() => {});
        return;
      }
      const chunks: BlobPart[] = [];
      let received = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          chunks.push(value);
          received += value.length;
          if (total > 0) {
            const pct = Math.min(99, Math.round((received / total) * 100));
            setDownloadProgress(prev => ({ ...prev, [id]: pct }));
            if (pct % 10 === 0) updateDownloadProgressNotification(id, fileName, pct).catch(() => {});
          }
        }
      }
      const blob = new Blob(chunks, { type: dlRes.headers.get('content-type') || 'video/mp4' });
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl; a.download = fileName;
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 10000);
      setDownloadProgress(prev => ({ ...prev, [id]: 100 }));
      await showDownloadCompleteNotification(fileName, id).catch(() => {});
      showSuccess('Download completed.');
    } catch (err: any) {
      console.error('Download failed:', err);
      try {
        // Fallback: open signed/source URL directly (works even when CORS blocks fetch progress)
        const { auth } = await import('../lib/firebase');
        const token = await auth.currentUser?.getIdToken?.();
        const headers: Record<string, string> = {};
        if (token) headers['Authorization'] = `Bearer ${token}`;
        const res = await fetch(`${mediaApi.API_BASE_URL}/api/cinema/stream-url?${new URLSearchParams({ url: sourceUrl }).toString()}`, { headers });
        const data = await res.json().catch(() => ({} as any));
        const finalUrl = (res.ok && (data.stream_url || data.streamUrl)) ? (data.stream_url || data.streamUrl) : sourceUrl;
        if (finalUrl) {
          const a = document.createElement('a');
          a.href = finalUrl; a.target = '_blank'; a.rel = 'noopener'; a.download = fileName;
          document.body.appendChild(a); a.click(); document.body.removeChild(a);
          showError('Direct download started in browser (progress unavailable due to browser/CORS).');
          return;
        }
      } catch {}
      try { const { showDownloadFailedNotification } = await import('../lib/downloadNotification'); await showDownloadFailedNotification(fileName, id); } catch {}
      showError(err?.message || 'Download failed. Please try again.');
    } finally {
      setTimeout(() => {
        setDownloadingIds(prev => { const n = { ...prev }; delete n[id]; return n; });
        setDownloadProgress(prev => { const n = { ...prev }; delete n[id]; return n; });
      }, 1500);
    }
  };

  const handleWatchInPublicRoom = async (movie: any) => {
    requireAuth(async () => {
      try {
        setCreatingRoom(true);
        const { auth } = await import('../lib/firebase');
        const token = await auth.currentUser?.getIdToken();
        const payload = {
          room_name: `${movie.title} - Public Room`,
          room_type: 'free',
          content_type: 'movie',
          movie_title: movie.title,
          movie_cover_image: movie.poster_url || movie.thumbnail || '',
          movie_file: movie.video_url || movie.movie_file || '',
          description: movie.description || `Watch ${movie.title} together on StreamAura.`,
          release_year: movie.year || '',
        };
        const res = await fetch(`${mediaApi.API_BASE_URL}/api/cinema/rooms/create`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify(payload),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error((data as any).detail || 'Failed to create room');
        const roomId = (data as any).room_id || (data as any).id;
        showSuccess('Public room created');
        setLibraryActionMovie(null);
        if (roomId) {
          sessionStorage.setItem('aura_active_cinema_room_id', String(roomId));
        }
        sessionStorage.setItem('aura_active_view', 'cinema');
        window.location.href = `${window.location.pathname}?tab=cinema${roomId ? `&room=${encodeURIComponent(String(roomId))}` : ''}`;
      } catch (e: any) {
        showError(e.message || 'Failed to create public room');
      } finally {
        setCreatingRoom(false);
      }
    });
  };

  const [query, setQuery] = useState(movieGlobalCache.query);
  const [searchType, setSearchType] = useState<'movie' | 'series'>(movieGlobalCache.searchType);
  const [activeTab, setActiveTab] = useState<'search' | 'library'>(movieGlobalCache.activeTab);
  
  const hasCachedTrending = (movieGlobalCache.trendingRows[movieGlobalCache.searchType]?.length || 0) > 0;
  const [isSearching, setIsSearching] = useState(!hasCachedTrending && movieGlobalCache.activeTab === 'search');
  const [searchResults, setSearchResults] = useState<MovieInfo[]>(movieGlobalCache.searchResults[movieGlobalCache.searchType] || []);
  const [searchPage, setSearchPage] = useState(1);
  const [searchHasMore, setSearchHasMore] = useState(true);
  const [isLoadingMoreSearch, setIsLoadingMoreSearch] = useState(false);

  const [isTrending, setIsTrending] = useState(true);
  const [trendingRows, setTrendingRows] = useState<{ id: string; category: string; genreId: string; items: MovieInfo[] }[]>(
    movieGlobalCache.trendingRows[movieGlobalCache.searchType] || []
  );
  const [selectedGenre, setSelectedGenre] = useState<string>(movieGlobalCache.selectedGenre);
  
  // Dedicated Netflix/MovieBox Category/Genre View Section
  const [activeSection, setActiveSection] = useState<ActiveSectionState | null>(movieGlobalCache.activeSection);

  // Hero Spotlight Index
  const [spotlightIndex, setSpotlightIndex] = useState(0);
  const spotlightTimerRef = useRef<any>(null);

  // Detail View Section Ref for smooth scrolling & selection tracking
  const detailsSectionRef = useRef<HTMLDivElement>(null);
  const activeSelectionRef = useRef<string | null>(null);
  const clickedMovieRef = useRef<{ id: string; title: string } | null>(null);

  // Scroll Position Retention Ref
  const savedScrollRef = useRef<{ window: number; main: number }>({
    window: movieGlobalCache.savedScrollY,
    main: movieGlobalCache.savedMainScrollTop
  });

  const [myPreOrders, setMyPreOrders] = useState<PreOrder[]>([]);
  const [isLoadingLibrary, setIsLoadingLibrary] = useState(false);
  const [selectedMovie, setSelectedMovie] = useState<MovieInfo | null>(null);
  const [highlightedMovieId, setHighlightedMovieId] = useState<string | null>(null);
  const [isCheckingCloud, setIsCheckingCloud] = useState(false);
  const [showPlayer, setShowPlayer] = useState(false);
  const [activeTrailer, setActiveTrailer] = useState<{
    title: string;
    movie?: MovieInfo;
    youtubeKey?: string;
    embedUrl?: string;
    streamUrl?: string;
    fallbackUrl?: string;
    playerMode: 'embed' | 'video';
  } | null>(null);
  const [isLoadingTrailer, setIsLoadingTrailer] = useState(false);
  const [isTrailerBuffering, setIsTrailerBuffering] = useState(true);

  // Series Specific State
  const [selectedSeason, setSelectedSeason] = useState<string | null>(null);
  const [selectedEpisode, setSelectedEpisode] = useState<string | null>(null);
  const [isManualMode, setIsManualMode] = useState(false);
  const [manualSeason, setManualSeason] = useState('');
  const [manualEpisode, setManualEpisode] = useState('');

  // Cloud Logic States
  const [cloudData, setCloudData] = useState<CloudMovie | null>(null);
  const [showPreOrderModal, setShowPreOrderModal] = useState(false);
  const [isPreOrdering, setIsPreOrdering] = useState(false);
  const [preOrderSuccess, setPreOrderSuccess] = useState(false);
  const [movieToPreOrder, setMovieToPreOrder] = useState<MovieInfo | null>(null);
  const [preorderedMovieIds, setPreorderedMovieIds] = useState<Set<string>>(new Set());

  // Search suggestions auto-complete state
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const suggestTimerRef = useRef<any>(null);
  const isInputFocusedRef = useRef(false);
  const searchContainerRef = useRef<HTMLDivElement>(null);

  const { showError, showSuccess } = useToast();

  // Close suggestions when tapping or clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent | TouchEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
        setShowSuggestions(false);
        isInputFocusedRef.current = false;
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
    };
  }, []);

  // Handle typing inside search box with debounce
  const handleQueryChange = (val: string) => {
    setQuery(val);
    if (suggestTimerRef.current) clearTimeout(suggestTimerRef.current);

    const trimmed = val.trim();
    if (!trimmed || trimmed.length < 2) {
      setSuggestions([]);
      setShowSuggestions(false);
      if (!trimmed) {
        loadTrending();
      }
      return;
    }

    suggestTimerRef.current = setTimeout(async () => {
      if (!isInputFocusedRef.current) return;
      try {
        const res = await mediaApi.getMovieSuggestions(trimmed);
        if (res.success && res.data && res.data.length > 0 && isInputFocusedRef.current) {
          setSuggestions(res.data);
          setShowSuggestions(true);
        } else {
          setSuggestions([]);
          setShowSuggestions(false);
        }
      } catch {
        setSuggestions([]);
        setShowSuggestions(false);
      }
    }, 250);
  };

  // Scroll position restorer
  const restoreScrollPosition = (instant: boolean = true) => {
    const targetWindow = savedScrollRef.current.window || movieGlobalCache.savedScrollY;
    const targetMain = savedScrollRef.current.main || movieGlobalCache.savedMainScrollTop;
    
    if (targetWindow > 0 || targetMain > 0) {
      requestAnimationFrame(() => {
        const mainEl = document.querySelector('main');
        if (mainEl && targetMain > 0) {
          mainEl.scrollTo({ top: targetMain, behavior: instant ? 'instant' : 'smooth' });
        }
        if (targetWindow > 0) {
          window.scrollTo({ top: targetWindow, behavior: instant ? 'instant' : 'smooth' });
        }
      });
    }
  };

  // Smooth scroll directly to the movie flyer tiles / discovery section
  const scrollToTiles = (smooth: boolean = true) => {
    requestAnimationFrame(() => {
      const el = document.getElementById('movie-flyer-tiles');
      if (el) {
        el.scrollIntoView({ behavior: smooth ? 'smooth' : 'instant', block: 'start' });
      }
    });
  };

  // Restore scroll on mount if coming back from another tab or view
  useEffect(() => {
    const timer = setTimeout(() => {
      restoreScrollPosition(true);
    }, 60);
    return () => clearTimeout(timer);
  }, []);

  // Track active scroll position continuously when not on detail page
  useEffect(() => {
    const handleScrollCapture = () => {
      if (selectedMovie) return; // Never overwrite scroll while viewing details!
      
      const wScroll = window.scrollY || window.pageYOffset || 0;
      const mainEl = document.querySelector('main');
      const mScroll = mainEl ? mainEl.scrollTop : 0;
      
      if (wScroll > 0 || mScroll > 0) {
        savedScrollRef.current = { window: wScroll, main: mScroll };
        movieGlobalCache.savedScrollY = wScroll;
        movieGlobalCache.savedMainScrollTop = mScroll;
      }
    };

    window.addEventListener('scroll', handleScrollCapture, { passive: true });
    const mainEl = document.querySelector('main');
    if (mainEl) {
      mainEl.addEventListener('scroll', handleScrollCapture, { passive: true });
    }
    return () => {
      window.removeEventListener('scroll', handleScrollCapture);
      if (mainEl) {
        mainEl.removeEventListener('scroll', handleScrollCapture);
      }
    };
  }, [selectedMovie]);

  const loadLibrary = async () => {
    if (!user) return;
    setIsLoadingLibrary(true);
    try {
      const data = await getMyPreOrders(user.uid);
      setMyPreOrders(data);
      const preIds = new Set(data.map(p => String(p.movieId)));
      setPreorderedMovieIds(preIds);
    } catch (err) {
      console.error('Failed to load library:', err);
    } finally {
      setIsLoadingLibrary(false);
    }
  };

  useEffect(() => {
    if (!user?.uid) {
      setMyPreOrders([]);
      setPreorderedMovieIds(new Set());
      return;
    }
    const unsubscribe = listenToMyPreOrders(user.uid, (data) => {
      setMyPreOrders(data);
      const preIds = new Set(data.map(p => String(p.movieId)));
      setPreorderedMovieIds(preIds);
      setIsLoadingLibrary(false);
    });
    return () => unsubscribe();
  }, [user?.uid]);

  useEffect(() => {
    if (activeTab === 'library') {
      loadLibrary();
    }
    movieGlobalCache.activeTab = activeTab;
  }, [activeTab, user?.uid]);

  useEffect(() => {
    movieGlobalCache.searchType = searchType;
  }, [searchType]);

  useEffect(() => {
    const checkAutoWatch = () => {
      const autoWatchData = sessionStorage.getItem('aura_auto_watch_movie');
      if (autoWatchData) {
        try {
          const movie = JSON.parse(autoWatchData);
          setCloudData({
            id: movie.movieId || movie.id || '',
            title: movie.title,
            thumbnail: movie.thumbnail || '',
            description: 'Pre-ordered content is now available.',
            year: new Date().getFullYear().toString(),
            rating: '8.5',
            streamUrl: movie.movieUrl || movie.streamUrl || '',
            downloadUrl: movie.movieUrl || movie.downloadUrl || '',
            mediaType: movie.mediaType || 'movie',
            season: movie.season,
            episode: movie.episode,
            addedAt: Date.now()
          } as any);
          
          if (movie.season) {
            setSelectedSeason(movie.season.toString());
          }
          if (movie.episode) {
            setSelectedEpisode(movie.episode.toString());
          }
          
          setShowPlayer(true);
        } catch (e) {
          console.error('[MovieDownloader] Error auto-watching pre-order:', e);
        } finally {
          sessionStorage.removeItem('aura_auto_watch_movie');
        }
      }
    };
    
    checkAutoWatch();
    
    window.addEventListener('focus', checkAutoWatch);
    return () => window.removeEventListener('focus', checkAutoWatch);
  }, []);

  // Format incoming raw array into structured 40-item tiles per row
  const formatRowsFromFlat = (items: MovieInfo[], type: 'movie' | 'series') => {
    if (!items || items.length === 0) return [];
    
    // Deduplicate items by ID and strictly assign mediaType
    const uniqueMap = new Map<string, MovieInfo>();
    items.forEach(item => {
      if (item.id && !uniqueMap.has(item.id)) {
        uniqueMap.set(item.id, { ...item, mediaType: type });
      }
    });
    const pool = Array.from(uniqueMap.values());

    const trendingList = pool.slice(0, 40);
    const topRatedList = [...pool].sort((a, b) => Number(b.rating || 0) - Number(a.rating || 0)).slice(0, 40);
    const recentReleases = [...pool].sort((a, b) => Number(b.year || 0) - Number(a.year || 0)).slice(0, 40);
    const popularPicks = pool.length > 40 ? pool.slice(20, 60) : pool.slice(0, 40);
    const actionPicks = pool.slice(0, 40);
    const internationalPicks = pool.length > 30 ? pool.slice(10, 50) : pool.slice(0, 40);

    const rows = [
      {
        id: 'trending',
        category: type === 'movie' ? '🔥 Trending Blockbusters' : '🔥 Trending TV Series',
        genreId: 'trending',
        items: trendingList.length > 0 ? trendingList : pool.slice(0, 40)
      },
      {
        id: 'top_rated',
        category: type === 'movie' ? '🌟 Top Rated Masterpieces' : '🌟 Critically Acclaimed TV Shows',
        genreId: 'top_rated',
        items: topRatedList.length > 0 ? topRatedList : pool.slice(0, 40)
      },
      {
        id: 'popular',
        category: type === 'movie' ? '🍿 Popular Movies on StreamAura' : '🍿 Popular Series on StreamAura',
        genreId: 'popular',
        items: popularPicks.length > 0 ? popularPicks : pool.slice(0, 40)
      },
      {
        id: 'action',
        category: type === 'movie' ? '⚡ Action & Thriller Movies' : '⚡ Action & Drama Series',
        genreId: 'action',
        items: actionPicks.length > 0 ? actionPicks : pool.slice(0, 40)
      },
      {
        id: 'fresh',
        category: type === 'movie' ? '✨ Fresh Movie Releases' : '✨ Fresh Series Releases',
        genreId: 'all',
        items: recentReleases.length > 0 ? recentReleases : pool.slice(0, 40)
      },
      {
        id: 'international',
        category: type === 'movie' ? '🌍 Nollywood & Global Cinema' : '🌍 K-Drama, Anime & Global Series',
        genreId: type === 'movie' ? 'african' : 'kdrama',
        items: internationalPicks.length > 0 ? internationalPicks : pool.slice(0, 40)
      }
    ];

    return rows;
  };

  const loadTrending = async (force: boolean = false, typeOverride?: 'movie' | 'series') => {
    const currentType = typeOverride || searchType;
    const cached = movieGlobalCache.trendingRows[currentType];
    if (cached && cached.length > 0 && !force) {
      setTrendingRows(cached);
      setIsSearching(false);
      setIsTrending(true);
    } else {
      if (!cached || cached.length === 0) {
        setTrendingRows([]);
      }
      setIsSearching(true);
    }

    setSelectedMovie(null);
    setActiveSection(null);
    setSelectedGenre('all');
    movieGlobalCache.selectedGenre = 'all';
    movieGlobalCache.activeSection = null;

    try {
      const result = await mediaApi.getTrendingMovies(currentType);
      if (result.success && Array.isArray(result.data)) {
        let rows: { id: string; category: string; genreId: string; items: MovieInfo[] }[] = [];
        if (result.isRows || (result.data.length > 0 && (result.data[0] as any).category)) {
          // Backend returned categorized rows (MovieBox operatingList)
          rows = (result.data as any[]).map((cat, idx) => {
            const meta = getCategoryMeta(cat.category || '');
            const cleanItems: MovieInfo[] = [];
            const seenRowItemKeys = new Set<string>();
            for (const m of (cat.items || [])) {
              const k = String(m.id || m.detailPath || m.title);
              if (!seenRowItemKeys.has(k)) {
                seenRowItemKeys.add(k);
                cleanItems.push({
                  ...m,
                  mediaType: currentType
                });
              }
            }
            return {
              id: `row-${idx}-${meta.genreId}`,
              category: cat.category,
              genreId: meta.genreId,
              items: cleanItems
            };
          }).filter(r => r.items && r.items.length > 0);
          
          if (rows.length === 0) {
            rows = formatRowsFromFlat(result.data, currentType);
          }
        } else {
          // Flat list fallback
          rows = formatRowsFromFlat(result.data, currentType);
        }
        
        if (rows.length > 0) {
          setTrendingRows(rows);
          movieGlobalCache.trendingRows[currentType] = rows;
        }
        setSearchResults([]);
        setIsTrending(true);
      }
    } catch (err) {
      console.error('Failed to load trending:', err);
      if (!cached || cached.length === 0) {
        setTrendingRows([]);
      }
    } finally {
      setIsSearching(false);
    }
  };

  const handleSelectSuggestion = (sug: string) => {
    isInputFocusedRef.current = false;
    if (suggestTimerRef.current) clearTimeout(suggestTimerRef.current);
    setShowSuggestions(false);
    setSuggestions([]);
    setQuery(sug);
    if (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    handleSearch(sug, 1);
  };

  const handleSearch = async (overrideQuery?: string, pageNum: number = 1, typeOverride?: 'movie' | 'series') => {
    isInputFocusedRef.current = false;
    if (suggestTimerRef.current) clearTimeout(suggestTimerRef.current);
    setShowSuggestions(false);
    setSuggestions([]);

    if (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }

    const q = overrideQuery !== undefined ? overrideQuery : query;
    const currentType = typeOverride || searchType;
    if (!q.trim()) {
      loadTrending(false, currentType);
      return;
    }
    
    if (pageNum === 1) {
      setIsSearching(true);
      setSelectedMovie(null);
      setActiveSection(null);
      setIsTrending(false);
      setSearchPage(1);
      setSearchHasMore(true);
    } else {
      setIsLoadingMoreSearch(true);
    }

    try {
      if (pageNum === 1) {
        logSearch(q, currentType, user?.uid);
      }
      const result = await mediaApi.searchMovies(q, currentType, pageNum, 40);
      if (result.success && result.data) {
        const rawItems = (result.data || []).map((m: MovieInfo) => ({
          ...m,
          mediaType: currentType
        }));
        
        // Deduplicate incoming search items strictly by ID
        const seenNewKeys = new Set<string>();
        const newItems = rawItems.filter((item: MovieInfo) => {
          const k = String(item.id || item.detailPath || item.title);
          if (seenNewKeys.has(k)) return false;
          seenNewKeys.add(k);
          return true;
        });

        if (pageNum === 1) {
          setSearchResults(newItems);
          movieGlobalCache.searchResults[currentType] = newItems;
          movieGlobalCache.query = q;
        } else {
          setSearchResults(prev => {
            const seen = new Set(prev.map(p => String(p.id)));
            const fresh = newItems.filter(i => !seen.has(String(i.id)));
            const merged = [...prev, ...fresh];
            movieGlobalCache.searchResults[currentType] = merged;
            return merged;
          });
        }
        if (newItems.length < 20) {
          setSearchHasMore(false);
        }
      } else {
        if (pageNum === 1) setSearchResults([]);
        setSearchHasMore(false);
      }
    } catch (err) {
      if (pageNum === 1) showError('Search failed. Please try again.');
    } finally {
      setIsSearching(false);
      setIsLoadingMoreSearch(false);
    }
  };

  const handleLoadMoreSearchResults = () => {
    if (isLoadingMoreSearch || !searchHasMore) return;
    const nextPage = searchPage + 1;
    setSearchPage(nextPage);
    handleSearch(undefined, nextPage);
  };

  // Dedicated Type Switcher Handler
  const handleTypeSwitch = (newType: 'movie' | 'series') => {
    if (newType === searchType) return;
    setSearchType(newType);
    movieGlobalCache.searchType = newType;
    setSpotlightIndex(0);
    setSelectedMovie(null);
    setHighlightedMovieId(null);
    
    // Always synchronize trendingRows with the target mediaType cache immediately
    const cachedTrending = movieGlobalCache.trendingRows[newType] || [];
    setTrendingRows(cachedTrending);
    
    // 1. If currently inside a dedicated Genre / Category section:
    if (activeSection) {
      handleOpenSection(activeSection.title, activeSection.genreId, [], newType);
      if (cachedTrending.length === 0) {
        loadTrending(false, newType);
      }
      return;
    }
    
    // 2. If a search query is active:
    if (query.trim()) {
      handleSearch(query, 1, newType);
      return;
    }
    
    // 3. Main Discovery view:
    if (cachedTrending.length > 0) {
      setIsSearching(false);
      setIsTrending(true);
    } else {
      setIsSearching(true);
      setIsTrending(true);
      loadTrending(false, newType);
    }
  };

  useEffect(() => {
    if (activeTab === 'search') {
      if (query.trim()) {
        handleSearch(query, 1, searchType);
      } else {
        loadTrending(false, searchType);
      }
    }
  }, [activeTab]);

  // Open dedicated Netflix/MovieBox Category/Genre View section
  const handleOpenSection = async (title: string, genreId: string, initialItems: MovieInfo[] = [], typeOverride?: 'movie' | 'series') => {
    const currentType = typeOverride || searchType;
    // 1. Capture scroll before opening section
    const wScroll = window.scrollY || window.pageYOffset || 0;
    const mainEl = document.querySelector('main');
    const mScroll = mainEl ? mainEl.scrollTop : 0;
    savedScrollRef.current = { window: wScroll, main: mScroll };
    movieGlobalCache.savedScrollY = wScroll;
    movieGlobalCache.savedMainScrollTop = mScroll;

    setSelectedMovie(null);
    setQuery('');
    const meta = getCategoryMeta(title);

    let itemsToDisplay = initialItems.map(m => ({ ...m, mediaType: currentType }));

    // Check cached genre items first
    const cachedGenre = movieGlobalCache.genreSections[`${genreId}_${currentType}`];
    if (cachedGenre && cachedGenre.length > 0) {
      itemsToDisplay = cachedGenre;
    } else if (genreId !== 'all') {
      setIsSearching(true);
      try {
        const res = await mediaApi.getMoviesByGenre(genreId, currentType, 1, 40);
        if (res.success && res.data && res.data.length > 0) {
          const fetched = res.data.map((m: MovieInfo) => ({ ...m, mediaType: currentType }));
          const seen = new Set(initialItems.map(m => m.id));
          const fresh = fetched.filter(m => !seen.has(m.id));
          itemsToDisplay = [...initialItems, ...fresh];
          movieGlobalCache.genreSections[`${genreId}_${currentType}`] = itemsToDisplay;
        }
      } catch (err) {
        console.error('Failed to pre-fetch genre:', err);
      } finally {
        setIsSearching(false);
      }
    }

    const sectionState: ActiveSectionState = {
      title,
      genreId,
      tagline: meta.tagline,
      icon: meta.icon,
      items: itemsToDisplay,
      page: 1,
      hasMore: true,
      isLoadingMore: false,
      searchFilter: '',
      sortBy: 'default'
    };

    setActiveSection(sectionState);
    movieGlobalCache.activeSection = sectionState;
    movieGlobalCache.selectedGenre = genreId;

    scrollToTiles(true);
  };

  const handleCloseSection = () => {
    setActiveSection(null);
    movieGlobalCache.activeSection = null;
    setSelectedGenre('all');
    movieGlobalCache.selectedGenre = 'all';

    const cached = movieGlobalCache.trendingRows[searchType] || [];
    if (cached.length > 0) {
      setTrendingRows(cached);
      setIsTrending(true);
      setIsSearching(false);
    } else {
      loadTrending(false, searchType);
    }

    scrollToTiles(true);
  };

  // Load 40 more titles inside the dedicated genre / category section
  const handleLoadMoreSection = async () => {
    if (!activeSection || activeSection.isLoadingMore || !activeSection.hasMore) return;

    setActiveSection(prev => prev ? ({ ...prev, isLoadingMore: true }) : null);
    const nextPage = activeSection.page + 1;

    try {
      const res = await mediaApi.getMoviesByGenre(activeSection.genreId, searchType, nextPage, 40);
      if (res.success && res.data && res.data.length > 0) {
        const incoming = res.data.map((m: MovieInfo) => ({ ...m, mediaType: searchType }));
        setActiveSection(prev => {
          if (!prev) return null;
          const seen = new Set(prev.items.map(m => m.id));
          const uniqueIncoming = incoming.filter(m => !seen.has(m.id));
          const updatedItems = [...prev.items, ...uniqueIncoming];
          movieGlobalCache.genreSections[`${prev.genreId}_${searchType}`] = updatedItems;
          return {
            ...prev,
            items: updatedItems,
            page: nextPage,
            isLoadingMore: false,
            hasMore: uniqueIncoming.length > 0
          };
        });
      } else {
        setActiveSection(prev => prev ? ({ ...prev, hasMore: false, isLoadingMore: false }) : null);
      }
    } catch (err) {
      console.error('Failed to load more section items:', err);
      setActiveSection(prev => prev ? ({ ...prev, isLoadingMore: false }) : null);
    }
  };

  // Genre filter pill selection handler
  const handleGenreSelect = async (genre: GenreItem) => {
    setSelectedGenre(genre.id);
    movieGlobalCache.selectedGenre = genre.id;
    setSelectedMovie(null);

    if (genre.id === 'all') {
      setQuery('');
      handleCloseSection();
      return;
    }

    // Check if we have matching items locally in trendingRows for this searchType
    const currentRows = movieGlobalCache.trendingRows[searchType] || trendingRows;
    const matchedRow = currentRows.find(r => 
      r.id === genre.id || 
      r.genreId === genre.id || 
      r.category.toLowerCase().includes(genre.id.toLowerCase()) ||
      (genre.searchKeyword && r.category.toLowerCase().includes(genre.searchKeyword.toLowerCase()))
    );

    const initial = matchedRow ? matchedRow.items : [];
    await handleOpenSection(genre.label, genre.id, initial, searchType);
  };

  // Hero Spotlight Featured Items - Strictly isolated by searchType
  const spotlightItems = useMemo(() => {
    const targetType = searchType;
    const pool: MovieInfo[] = [];

    // 1. Gather all items matching targetType from trendingRows
    for (const r of trendingRows) {
      if (r.items && r.items.length > 0) {
        for (const item of r.items) {
          if (!item.mediaType || item.mediaType === targetType) {
            pool.push({ ...item, mediaType: targetType });
          }
        }
      }
    }

    // 2. If pool is empty, look into searchResults
    if (pool.length === 0) {
      for (const item of searchResults) {
        if (!item.mediaType || item.mediaType === targetType) {
          pool.push({ ...item, mediaType: targetType });
        }
      }
    }

    // Deduplicate pool by ID
    const seen = new Set<string>();
    const uniquePool: MovieInfo[] = [];
    for (const item of pool) {
      if (item.id && !seen.has(String(item.id))) {
        seen.add(String(item.id));
        uniquePool.push(item);
      }
    }

    return uniquePool.slice(0, 8);
  }, [trendingRows, searchResults, searchType]);

  // Auto-rotate spotlight (5 seconds)
  useEffect(() => {
    if (spotlightItems.length <= 1) return;
    if (spotlightTimerRef.current) clearInterval(spotlightTimerRef.current);

    spotlightTimerRef.current = setInterval(() => {
      setSpotlightIndex(prev => (prev + 1) % spotlightItems.length);
    }, 5000);

    return () => {
      if (spotlightTimerRef.current) clearInterval(spotlightTimerRef.current);
    };
  }, [spotlightItems.length]);

  const handleBackToDiscovery = () => {
    const targetId = clickedMovieRef.current?.id || (selectedMovie?.id ? String(selectedMovie.id) : null);
    activeSelectionRef.current = null;
    setSelectedMovie(null);
    setCloudData(null);
    setIsCheckingCloud(false);

    if (targetId) {
      setHighlightedMovieId(targetId);
      // Keep highlighted for 6 seconds so user clearly sees what they clicked
      setTimeout(() => {
        setHighlightedMovieId(prev => (prev === targetId ? null : prev));
      }, 6000);
    }

    // Smooth instantaneous scroll restoration without resetting to top
    restoreScrollPosition(true);

    if (targetId) {
      setTimeout(() => {
        const el = document.getElementById(`movie-card-${targetId}`);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
        }
      }, 40);
    }
  };

  const handleSelectMovie = async (movie: MovieInfo) => {
    // 1. Capture exact current scroll position before opening details
    const wScroll = window.scrollY || window.pageYOffset || 0;
    const mainEl = document.querySelector('main');
    const mScroll = mainEl ? mainEl.scrollTop : 0;
    savedScrollRef.current = { window: wScroll, main: mScroll };
    movieGlobalCache.savedScrollY = wScroll;
    movieGlobalCache.savedMainScrollTop = mScroll;

    const targetId = String(movie.id);
    clickedMovieRef.current = { id: targetId, title: movie.title || '' };
    setHighlightedMovieId(targetId);

    const requestId = `${targetId}_${Date.now()}`;
    activeSelectionRef.current = requestId;

    // Check if we have cached details for 0ms instant display
    const cachedDetails = movieGlobalCache.movieDetails.get(movie.id);
    setSelectedMovie(cachedDetails || movie);
    setCloudData(null);
    setPreOrderSuccess(false);
    setSelectedSeason(null);
    setSelectedEpisode(null);
    setIsManualMode(false);
    setIsCheckingCloud(true);
    
    // Smoothly focus to the detail view poster area
    setTimeout(() => {
      detailsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 40);

    try {
      const result = await mediaApi.getMovieDetails(
        movie.id, 
        movie.mediaType || searchType, 
        movie.title, 
        undefined, 
        undefined, 
        movie.detailPath,
        movie.thumbnail,
        movie.year,
        movie.rating,
        movie.description
      );
      
      if (activeSelectionRef.current !== requestId) return;

      if (result.success && result.data) {
        const fetchedData = result.data;
        // MERGE: Preserve original card details so image, rating, year, and description never disappear
        const merged: MovieInfo = {
          ...movie,
          ...fetchedData,
          thumbnail: (fetchedData.thumbnail && fetchedData.thumbnail.trim()) || (movie.thumbnail && movie.thumbnail.trim()) || '',
          title: (fetchedData.title && fetchedData.title !== 'Unknown Title' && fetchedData.title.trim()) || movie.title || '',
          year: (fetchedData.year && fetchedData.year !== 'N/A' && fetchedData.year !== '0' && fetchedData.year.trim()) || movie.year || '',
          rating: (fetchedData.rating && fetchedData.rating !== '0.0' && fetchedData.rating.trim()) || movie.rating || '7.5',
          description: (fetchedData.description && fetchedData.description !== 'No description available.' && fetchedData.description !== '4K streaming & high-speed cloud download available.' && fetchedData.description !== '4K streaming & high-speed cloud download available for pre-order.' && fetchedData.description !== '4K streaming available for pre-order.' && fetchedData.description !== '4K streaming available.' && fetchedData.description.trim()) || movie.description || fetchedData.description || '4K streaming available.',
          tmdb: fetchedData.tmdb || movie.tmdb,
          qualities: fetchedData.qualities && fetchedData.qualities.length > 0 ? fetchedData.qualities : (movie.qualities || []),
          seasons: fetchedData.seasons && fetchedData.seasons.length > 0 ? fetchedData.seasons : (movie.seasons || [])
        };

        movieGlobalCache.movieDetails.set(movie.id, merged);
        setSelectedMovie(merged);
        
        if (merged.mediaType === 'series') {
           if (merged.seasons && merged.seasons.length > 0) {
              const firstSeason = merged.seasons[0];
              setSelectedSeason(firstSeason.season.toString());
              if (firstSeason.episodes && firstSeason.episodes.length > 0) {
                await handleSelectEpisode(firstSeason.season.toString(), firstSeason.episodes[0].toString(), merged.id, merged.title);
              }
           } else {
              setIsManualMode(true);
           }
        } else if (merged.mediaType === 'movie') {
          const cloud = await checkCloudMovie(merged.id, undefined, undefined, merged.title);
          if (activeSelectionRef.current !== requestId) return;
          if (cloud) setCloudData(cloud);
        }
      }
    } catch (err) {
      if (activeSelectionRef.current === requestId) {
        console.error('Error loading movie details');
        setIsManualMode(true);
      }
    } finally {
      if (activeSelectionRef.current === requestId) {
        setIsCheckingCloud(false);
      }
    }
  };

  // Open a specific movie detail when requested from Home featured deck (supports keep-alive and fresh mount)
  const handleSelectMovieRef = useRef<typeof handleSelectMovie>(handleSelectMovie);
  handleSelectMovieRef.current = handleSelectMovie;
  const lastOpenMovieReqRef = useRef<string>('');

  useEffect(() => {
    const openFromPayload = (data: any) => {
      if (!data || !data.title) return;
      const reqId = String(data.requestId || `${data.id}_${data.title}`);
      if (lastOpenMovieReqRef.current === reqId) return;
      lastOpenMovieReqRef.current = reqId;
      try { sessionStorage.removeItem('aura_pending_open_movie'); } catch {}

      setActiveTab('search');
      movieGlobalCache.activeTab = 'search';
      setActiveSection(null);
      movieGlobalCache.activeSection = null;
      setQuery('');
      movieGlobalCache.query = '';

      const mType: 'movie' | 'series' = data.mediaType === 'series' ? 'series' : 'movie';
      setSearchType(mType);
      movieGlobalCache.searchType = mType;

      const movieObj = {
        id: String(data.id || data.auraLibraryId || data.title),
        title: String(data.title),
        thumbnail: String(data.thumbnail || data.poster || ''),
        description: String(data.description || ''),
        year: String(data.year || ''),
        rating: String(data.rating || '7.5'),
        mediaType: mType,
        genres: Array.isArray(data.genres) ? data.genres : [],
        qualities: [],
        detailPath: data.detailPath || undefined,
        auraLibraryId: data.auraLibraryId || undefined,
        video_url: data.video_url || undefined,
        source: data.source || undefined,
      };

      // Let activeTab effect (loadTrending) run its synchronous selectedMovie reset first
      setTimeout(() => {
        handleSelectMovieRef.current?.(movieObj as any);
      }, 160);
    };

    try {
      const raw = sessionStorage.getItem('aura_pending_open_movie');
      if (raw) openFromPayload(JSON.parse(raw));
    } catch {}

    const onOpenMovie = (e: Event) => {
      openFromPayload((e as CustomEvent).detail);
    };
    window.addEventListener('aura_open_movie', onOpenMovie);
    return () => window.removeEventListener('aura_open_movie', onOpenMovie);
  }, []);

  const handleSelectEpisode = async (season: string, episode: string, movieIdOverride?: string, movieTitleOverride?: string) => {
    const movieId = movieIdOverride || selectedMovie?.id;
    const movieTitle = movieTitleOverride || selectedMovie?.title;
    if (!movieId) return;

    const currentReq = activeSelectionRef.current;
    setSelectedSeason(season);
    setSelectedEpisode(episode);
    setIsCheckingCloud(true);
    setCloudData(null);
    
    try {
      const cloud = await checkCloudMovie(movieId, season, episode, movieTitle);
      if (activeSelectionRef.current !== currentReq) return;
      if (cloud) {
        setCloudData(cloud);
      } else {
        await mediaApi.getMovieDetails(
          movieId, 
          'series', 
          movieTitle, 
          Number(season), 
          Number(episode), 
          selectedMovie?.detailPath || (movieId.startsWith('/detail/') ? movieId : undefined),
          selectedMovie?.thumbnail,
          selectedMovie?.year,
          selectedMovie?.rating,
          selectedMovie?.description
        );
      }
    } catch (err) {
      console.error('Error checking episode cloud');
    } finally {
      if (activeSelectionRef.current === currentReq && !movieIdOverride) {
        setIsCheckingCloud(false);
      }
    }
  };

  const handlePreOrder = (movieOverride?: MovieInfo | React.SyntheticEvent) => {
    requireAuth(() => {
      const isMovie = movieOverride && typeof movieOverride === 'object' && 'id' in movieOverride && 'mediaType' in movieOverride;
      setMovieToPreOrder((isMovie ? (movieOverride as MovieInfo) : selectedMovie) || null);
      setShowPreOrderModal(true);
    });
  };

  const confirmPreOrder = async () => {
    if (!user || !movieToPreOrder) return;
    setIsPreOrdering(true);
    try {
      await createPreOrder(
        user.uid, 
        user.email || '', 
        user.displayName || 'User', 
        movieToPreOrder,
        selectedSeason || undefined,
        selectedEpisode || undefined
      );

      const targetId = movieToPreOrder.id || (movieToPreOrder as any).subjectId;
      if (targetId) {
        setPreorderedMovieIds(prev => new Set(prev).add(String(targetId)));
      }

      setPreOrderSuccess(true);
      showSuccess('Pre-order placed successfully! Check your notifications.');
    } catch (err: any) {
      showError(err.message || 'Failed to place pre-order');
    } finally {
      setIsPreOrdering(false);
    }
  };

  const handleClosePreOrderModal = () => {
    setShowPreOrderModal(false);
    setMovieToPreOrder(null);
    setPreOrderSuccess(false);
    setIsPreOrdering(false);
  };

  const handleWatchTrailer = async (movie: MovieInfo) => {
    const movieTitle = movie.title || 'Movie';
    try {
      setIsLoadingTrailer(true);
      setIsTrailerBuffering(true);

      let customTrailerUrl = (movie as any).trailerUrl || (movie as any).trailer_url || (movie as any).stream_url || (movie as any).videoUrl;
      
      // If movie has a custom uploaded trailer
      if (customTrailerUrl && !customTrailerUrl.includes('youtube.com') && !customTrailerUrl.includes('youtu.be')) {
        let streamUrl = customTrailerUrl;
        if (customTrailerUrl.includes('cdn.streamaura.site') || customTrailerUrl.includes('r2.cloudflarestorage.com') || customTrailerUrl.includes('r2.dev')) {
          try {
            const r2Res = await fetch(`${mediaApi.API_BASE_URL}/api/cinema/trailer-stream-url?url=${encodeURIComponent(customTrailerUrl)}&title=${encodeURIComponent(movieTitle)}`);
            if (r2Res.ok) {
              const r2Data = await r2Res.json();
              if (r2Data.stream_url) {
                streamUrl = r2Data.stream_url;
              }
            }
          } catch (r2Err) {
            console.warn('R2 custom trailer resolution warning:', r2Err);
          }
        }

        setActiveTrailer({
          title: `${movieTitle} — Official Preview`,
          movie,
          streamUrl,
          fallbackUrl: streamUrl,
          playerMode: 'video'
        });
        setIsLoadingTrailer(false);
        setIsTrailerBuffering(false);
        return;
      }

      // If no custom trailer uploaded, fetch official YouTube trailer
      const res = await mediaApi.getMovieTrailer(
        movieTitle,
        movie.year && movie.year !== 'N/A' && movie.year !== '0' ? movie.year : undefined,
        movie.mediaType || searchType || 'movie'
      );

      const yKey = res.data?.youtubeKey || res.data?.key || (res as any).key;

      let embedUrl = res.data?.embedUrl;
      if (!embedUrl && yKey) {
        embedUrl = `https://www.youtube-nocookie.com/embed/${yKey}?autoplay=1&rel=0&modestbranding=1&iv_load_policy=3&playsinline=1`;
      }

      const rawStream = res.data?.streamUrl;
      const streamUrl = rawStream 
        ? (rawStream.startsWith('http') ? rawStream : `${mediaApi.API_BASE_URL}${rawStream}`)
        : mediaApi.getMovieTrailerStreamUrl(yKey || movieTitle, movieTitle);

      const directUrl = res.data?.directUrl;

      // Primary embed player with streamlined StreamAura Cinema delivery
      const playerMode: 'embed' | 'video' = 'embed';

      setActiveTrailer({
        title: `${movieTitle} — Official Preview`,
        movie,
        youtubeKey: yKey,
        embedUrl,
        streamUrl: directUrl || streamUrl,
        fallbackUrl: streamUrl,
        playerMode
      });
    } catch (err) {
      console.error('Trailer lookup error:', err);
      const fallbackUrl = mediaApi.getMovieTrailerStreamUrl(movieTitle, movieTitle);
      setActiveTrailer({
        title: `${movieTitle} — Official Preview`,
        movie,
        streamUrl: fallbackUrl,
        fallbackUrl: fallbackUrl,
        playerMode: 'embed',
        embedUrl: `https://www.youtube-nocookie.com/embed?search=${encodeURIComponent(movieTitle + ' official trailer')}&autoplay=1&rel=0&modestbranding=1&iv_load_policy=3&playsinline=1`
      });
    } finally {
      setIsLoadingTrailer(false);
    }
  };

  const handleDownload = () => {
    requireAuth(async () => {
      if (!cloudData) return;
      const sourceUrl = cloudData.downloadUrl || cloudData.streamUrl;
      if (!sourceUrl) return;
      try {
        const { auth } = await import('../lib/firebase');
        const token = await auth.currentUser?.getIdToken?.();
        const headers: Record<string, string> = {};
        if (token) headers['Authorization'] = `Bearer ${token}`;
        const res = await fetch(`${mediaApi.API_BASE_URL}/api/cinema/stream-url?${new URLSearchParams({ url: sourceUrl }).toString()}`, { headers });
        const data = await res.json().catch(() => ({} as any));
        window.open((res.ok && (data.stream_url || data.streamUrl)) ? (data.stream_url || data.streamUrl) : sourceUrl, '_blank');
      } catch {
        window.open(sourceUrl, '_blank');
      }
    });
  };

  const handleWatchNow = () => {
    requireAuth(() => {
      if (!cloudData) return;
      setShowPlayer(true);
    });
  };

  const handleWatchInCinema = () => {
    requireAuth(() => {
      if (!cloudData && !selectedMovie) return;
      const movieTitle = selectedMovie?.title || cloudData?.title || 'Movie';
      const thumbnail = cloudData?.thumbnail || selectedMovie?.thumbnail || (selectedMovie as any)?.poster || '';
      const movieUrl = cloudData?.streamUrl || cloudData?.downloadUrl || '';
      const prefillData = {
        title: movieTitle,
        thumbnail,
        movieUrl,
        season: selectedSeason || cloudData?.season || undefined,
        episode: selectedEpisode || cloudData?.episode || undefined,
        description: cloudData?.description || selectedMovie?.description || '',
        genre: (cloudData as any)?.genre || (selectedMovie as any)?.genre || 'Cinema',
        roomName: `${movieTitle} Cinema Room`
      };

      sessionStorage.setItem('aura_cinema_prefill_room', JSON.stringify(prefillData));
      window.dispatchEvent(new CustomEvent('navigate', { detail: { view: 'cinema' } }));
      window.dispatchEvent(new CustomEvent('aura_open_create_room', { detail: prefillData }));
    });
  };

  const handleUpdateStatus = async (preOrderId: string, status: 'watched' | 'downloaded') => {
    try {
      await updatePreOrderStatus(preOrderId, status);
      showSuccess(`Marked as ${status}!`);
      loadLibrary();
    } catch (err) {
      showError('Failed to update status');
    }
  };

  const handleCreateRoomFromPreOrder = (preOrder: PreOrder) => {
    requireAuth(() => {
      const prefillData = {
        title: preOrder.title,
        thumbnail: preOrder.thumbnail,
        movieUrl: preOrder.movieUrl || '',
        season: preOrder.season?.toString(),
        episode: preOrder.episode?.toString(),
        description: preOrder.description || '',
        genre: preOrder.genre || 'Cinema',
        roomName: `${preOrder.title} Watch Party`
      };

      sessionStorage.setItem('aura_cinema_prefill_room', JSON.stringify(prefillData));
      window.dispatchEvent(new CustomEvent('navigate', { detail: { view: 'cinema' } }));
      window.dispatchEvent(new CustomEvent('aura_open_create_room', { detail: prefillData }));
    });
  };

  // Section filtered and sorted items calculation
  const filteredSectionItems = useMemo(() => {
    if (!activeSection) return [];
    let list = [...activeSection.items];

    if (activeSection.searchFilter.trim()) {
      const f = activeSection.searchFilter.toLowerCase().trim();
      list = list.filter(m => m.title.toLowerCase().includes(f));
    }

    if (activeSection.sortBy === 'rating') {
      list.sort((a, b) => Number(b.rating || 0) - Number(a.rating || 0));
    } else if (activeSection.sortBy === 'year') {
      list.sort((a, b) => Number(b.year || 0) - Number(a.year || 0));
    } else if (activeSection.sortBy === 'title') {
      list.sort((a, b) => a.title.localeCompare(b.title));
    }

    return list;
  }, [activeSection]);

  const currentSpotlight = spotlightItems[spotlightIndex];
  const spotlightThumbnail = currentSpotlight
    ? ((currentSpotlight.tmdb?.backdrop && currentSpotlight.tmdb.backdrop.trim()) || 
       (currentSpotlight.thumbnail && currentSpotlight.thumbnail.trim()) || 
       (currentSpotlight.tmdb?.poster && currentSpotlight.tmdb.poster.trim()) || null)
    : null;

  const detailPosterSrc = selectedMovie
    ? ((selectedMovie.thumbnail && selectedMovie.thumbnail.trim()) || (selectedMovie.tmdb?.poster && selectedMovie.tmdb.poster.trim()) || null)
    : null;

  const detailBackdropSrc = selectedMovie?.tmdb?.backdrop && selectedMovie.tmdb.backdrop.trim()
    ? selectedMovie.tmdb.backdrop
    : null;

  return (
    <div className="max-w-7xl mx-auto space-y-8 pb-32 text-foreground">
      {selectedMovie && (
        <SEO 
          title={selectedMovie.title}
          description={selectedMovie.description || `Watch ${selectedMovie.title} on StreamAura Cinema.`}
          image={detailPosterSrc || undefined}
        />
      )}
      
      {/* 1. Featured Hero Spotlight Carousel (At Very Top of Page) */}
      {activeTab === 'search' && isTrending && currentSpotlight && !query.trim() && !selectedMovie && !activeSection && (
        <div className="relative rounded-3xl overflow-hidden border border-white/15 bg-[#070a18] shadow-2xl group min-h-[380px] sm:min-h-[460px] md:min-h-[500px] flex flex-col justify-end">
          {spotlightThumbnail && (
            <div className="absolute inset-0 w-full h-full overflow-hidden pointer-events-none z-0">
              <img 
                src={spotlightThumbnail} 
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-top sm:object-center transition-transform duration-700 ease-out group-hover:scale-105" 
                alt={currentSpotlight.title} 
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#070a18] via-[#070a18]/70 via-40% to-transparent" />
              <div className="absolute inset-0 bg-gradient-to-r from-[#070a18]/85 via-[#070a18]/25 to-transparent hidden sm:block" />
            </div>
          )}

          <div className="relative z-10 p-6 sm:p-8 md:p-10 w-full max-w-3xl space-y-3 sm:space-y-4">
            {(currentSpotlight.year || (currentSpotlight.genres && currentSpotlight.genres.length > 0)) && (
              <div className="flex flex-wrap items-center gap-2">
                {currentSpotlight.year && (
                  <span className="px-2.5 py-0.5 rounded-lg bg-black/70 border border-white/15 text-white/90 font-mono text-[11px] font-bold">
                    {currentSpotlight.year}
                  </span>
                )}
                {currentSpotlight.genres && currentSpotlight.genres.length > 0 && (
                  <span className="px-2.5 py-0.5 rounded-lg bg-white/10 text-white/90 border border-white/15 text-[10px] font-black uppercase tracking-wider">
                    {currentSpotlight.genres[0]}
                  </span>
                )}
              </div>
            )}

            <h1 className="text-2xl sm:text-4xl md:text-5xl font-black uppercase text-white tracking-tight leading-tight drop-shadow-xl max-w-2xl">
              {currentSpotlight.title}
            </h1>

            {currentSpotlight.description ? (
              <p className="text-xs sm:text-sm text-white/85 line-clamp-2 leading-relaxed max-w-xl drop-shadow-md">
                {currentSpotlight.description}
              </p>
            ) : null}

            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 sm:gap-3 pt-1">
              <button
                onClick={() => handleSelectMovie(currentSpotlight)}
                className={`px-4 sm:px-6 py-2.5 sm:py-3 rounded-2xl text-white font-black text-xs uppercase tracking-wider flex items-center gap-1.5 sm:gap-2 shadow-xl transition-all cursor-pointer active:scale-95 whitespace-nowrap shrink-0 ${
                  searchType === 'series'
                    ? 'bg-gradient-to-r from-purple-600 via-indigo-600 to-cyan-600 hover:from-purple-500 hover:to-cyan-500 shadow-purple-500/25'
                    : 'bg-gradient-to-r from-cyan-500 via-blue-600 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 shadow-cyan-500/25'
                }`}
              >
                <Play className="w-3.5 sm:w-4 h-3.5 sm:h-4 fill-current shrink-0" />
                <span>{searchType === 'series' ? 'Watch Series' : 'Watch Movie'}</span>
              </button>

              <button
                onClick={() => handleSelectMovie(currentSpotlight)}
                className="px-3.5 sm:px-5 py-2.5 sm:py-3 rounded-2xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs uppercase tracking-wider border border-white/20 transition-all cursor-pointer active:scale-95 md:backdrop-blur-md whitespace-nowrap shrink-0"
              >
                <span>{searchType === 'series' ? 'Seasons & Info' : '4K & Details'}</span>
              </button>

              <button
                onClick={() => handleWatchTrailer(currentSpotlight)}
                disabled={isLoadingTrailer}
                className="px-3.5 sm:px-5 py-2.5 sm:py-3 rounded-2xl bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 font-bold text-xs uppercase tracking-wider border border-cyan-500/30 transition-all cursor-pointer active:scale-95 backdrop-blur-md whitespace-nowrap shrink-0 flex items-center justify-center gap-1.5 min-w-[86px] sm:min-w-[96px] disabled:opacity-50"
              >
                {isLoadingTrailer ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                    <span>Loading...</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5 fill-current shrink-0" />
                    <span>Trailer</span>
                  </>
                )}
              </button>
            </div>

            <div className="flex items-center gap-2 pt-1">
              {spotlightItems.map((_, i) => (
                <button
                  key={`spotlight-dot-${i}`}
                  onClick={() => setSpotlightIndex(i)}
                  className={`h-1.5 rounded-full transition-all cursor-pointer ${
                    i === spotlightIndex 
                      ? (searchType === 'series' ? 'w-8 bg-purple-400 shadow-[0_0_10px_rgba(168,85,247,0.7)]' : 'w-8 bg-cyan-400 shadow-[0_0_10px_rgba(6,182,212,0.7)]') 
                      : 'w-2 bg-white/30 hover:bg-white/60'
                  }`}
                  title={`Featured Title ${i + 1}`}
                />
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 2. Header Banner & Mode Switches (StreamAura Cinema Card) */}
      <div className="space-y-4">
        <div className="flex flex-col md:flex-row items-center justify-between gap-4 p-5 sm:p-6 rounded-3xl bg-gradient-to-r from-[#0b1021] via-[#0d1630] to-[#120e29] border border-white/10 shadow-2xl relative overflow-hidden">
          {/* Ambient Lighting Gradients */}
          <div className="hidden md:block absolute -top-24 -left-24 w-60 h-60 bg-cyan-500/15 rounded-full blur-3xl pointer-events-none" />
          <div className="hidden md:block absolute -bottom-24 -right-24 w-60 h-60 bg-purple-500/15 rounded-full blur-3xl pointer-events-none" />

          <div className="flex items-center gap-4 relative z-10 text-center md:text-left">
            <div
              className={`w-14 h-14 rounded-2xl flex items-center justify-center shadow-xl transform-gpu transition-transform hover:scale-105 ${
                searchType === 'movie' 
                  ? 'bg-gradient-to-br from-cyan-500 to-blue-600 shadow-cyan-500/25' 
                  : 'bg-gradient-to-br from-purple-500 to-indigo-600 shadow-purple-500/25'
              }`}
            >
              {searchType === 'movie' ? <Film className="w-7 h-7 text-white" /> : <Tv className="w-7 h-7 text-white" />}
            </div>
            
            <div>
              <div className="flex items-center justify-center md:justify-start gap-2">
                <span className="text-[10px] font-bold text-amber-400 flex items-center gap-1">
                  <Star className="w-3 h-3 fill-current" /> Instant Streaming & Pre-Orders
                </span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight uppercase mt-0.5">
                Stream<span className={`text-transparent bg-clip-text transition-all duration-300 ${
                  searchType === 'series'
                    ? 'bg-gradient-to-r from-purple-400 via-pink-400 to-indigo-400'
                    : 'bg-gradient-to-r from-cyan-400 to-blue-500'
                }`}>Aura</span> Cinema
              </h2>
            </div>
          </div>

          {/* Navigation Controls */}
          <div className="flex flex-wrap items-center justify-center gap-2.5 relative z-10">
            {/* View Switcher: Explore vs Library */}
            <div className="flex p-1 bg-black/40 rounded-2xl border border-white/10">
              <button 
                onClick={() => {
                  setActiveTab('search');
                  setActiveSection(null);
                }}
                className={`px-5 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${
                  activeTab === 'search' 
                    ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-lg shadow-cyan-500/20' 
                    : 'text-white/60 hover:text-white'
                }`}
              >
                Browse & Discover
              </button>
              <button 
                onClick={() => {
                  setActiveTab('library');
                  setSelectedMovie(null);
                }}
                className={`px-5 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer flex items-center gap-2 ${
                  activeTab === 'library' 
                    ? 'bg-gradient-to-r from-purple-500 to-indigo-600 text-white shadow-lg shadow-purple-500/20' 
                    : 'text-white/60 hover:text-white'
                }`}
              >
                <span>My Library</span>
                {myPreOrders.length > 0 && (
                  <span className="px-1.5 py-0.2 rounded-full bg-white text-black text-[9px] font-black">
                    {myPreOrders.length}
                  </span>
                )}
              </button>
            </div>

            {/* Type Switcher: Movies vs TV Series */}
            {activeTab === 'search' && (
              <div className="flex p-1 bg-black/50 rounded-2xl border border-white/10 shadow-inner">
                <button 
                  onClick={() => handleTypeSwitch('movie')}
                  className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer active:scale-95 ${
                    searchType === 'movie' 
                      ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-lg shadow-cyan-500/25 ring-1 ring-white/20' 
                      : 'text-white/60 hover:text-white hover:bg-white/5'
                  }`}
                >
                  <Film className="w-3.5 h-3.5" />
                  <span>Movies</span>
                </button>
                <button 
                  onClick={() => handleTypeSwitch('series')}
                  className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer active:scale-95 ${
                    searchType === 'series' 
                      ? 'bg-gradient-to-r from-purple-500 to-indigo-600 text-white shadow-lg shadow-purple-500/25 ring-1 ring-white/20' 
                      : 'text-white/60 hover:text-white hover:bg-white/5'
                  }`}
                >
                  <Tv className="w-3.5 h-3.5" />
                  <span>TV Series</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {activeTab === 'search' ? (
        <>
          {/* 3. Interactive Search & Quick Genre Selector Bar */}
          <div className="space-y-4">
            {/* Search Input Box */}
            <div ref={searchContainerRef} className="p-3 rounded-2xl flex flex-col sm:flex-row gap-3 border border-white/10 bg-[#090e1c] shadow-xl relative">
              <div className="relative flex-1 group">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-white/40 group-focus-within:text-cyan-400 transition-colors w-5 h-5" />
                <input
                  type="text"
                  value={query}
                  onFocus={() => {
                    isInputFocusedRef.current = true;
                    if (!isSearching && suggestions.length > 0 && query.trim().length >= 2) {
                      setShowSuggestions(true);
                    }
                  }}
                  onBlur={() => {
                    setTimeout(() => {
                      isInputFocusedRef.current = false;
                    }, 250);
                  }}
                  onChange={(e) => handleQueryChange(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      isInputFocusedRef.current = false;
                      if (suggestTimerRef.current) clearTimeout(suggestTimerRef.current);
                      setShowSuggestions(false);
                      setSuggestions([]);
                      (e.target as HTMLInputElement).blur();
                      handleSearch(undefined, 1);
                    }
                  }}
                  placeholder={searchType === 'movie' ? "Search 10,000+ movies, 4K quality, actors, genres..." : "Search TV series, anime, drama seasons, episodes..."}
                  className="w-full bg-white/[0.04] border border-white/10 pl-12 pr-12 py-3.5 rounded-xl text-sm text-white placeholder:text-white/40 outline-none focus:border-cyan-500/50 transition-all font-medium"
                />
                {query && (
                  <button 
                    onClick={() => {
                      isInputFocusedRef.current = false;
                      if (suggestTimerRef.current) clearTimeout(suggestTimerRef.current);
                      setQuery('');
                      setShowSuggestions(false);
                      setSuggestions([]);
                      loadTrending();
                    }}
                    className="absolute right-4 top-1/2 -translate-y-1/2 p-1 text-white/40 hover:text-white transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}

                {/* Live StreamAura Autocomplete Suggestions Floating Menu */}
                {showSuggestions && !isSearching && suggestions.length > 0 && (
                  <div 
                    onMouseDown={(e) => e.preventDefault()}
                    className="absolute top-full left-0 right-0 mt-2 z-50 rounded-2xl bg-[#0b1021]/95 md:backdrop-blur-xl border border-white/15 shadow-2xl p-2 space-y-1"
                  >
                    <div className="px-3 py-1.5 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-white/40 border-b border-white/5 mb-1">
                      <span>StreamAura Recommendations</span>
                      <span>Press to Search</span>
                    </div>
                    {suggestions.map((sug, idx) => (
                      <button
                        key={`sug-${sug}-${idx}`}
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          handleSelectSuggestion(sug);
                        }}
                        onClick={(e) => {
                          e.preventDefault();
                          handleSelectSuggestion(sug);
                        }}
                        className="w-full text-left px-3.5 py-2.5 rounded-xl text-xs font-bold text-white hover:bg-cyan-500/20 hover:text-cyan-300 transition-colors flex items-center justify-between group/item cursor-pointer"
                      >
                        <span className="flex items-center gap-2.5 truncate">
                          <Search className="w-3.5 h-3.5 text-white/40 group-hover/item:text-cyan-400 flex-shrink-0" />
                          <span className="truncate">{sug}</span>
                        </span>
                        <ArrowUpRight className="w-3.5 h-3.5 text-white/30 group-hover/item:text-cyan-400 flex-shrink-0" />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <button
                onClick={() => {
                  isInputFocusedRef.current = false;
                  if (suggestTimerRef.current) clearTimeout(suggestTimerRef.current);
                  setShowSuggestions(false);
                  setSuggestions([]);
                  if (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
                    document.activeElement.blur();
                  }
                  handleSearch(undefined, 1);
                }}
                disabled={isSearching || !query.trim()}
                className="px-8 py-3.5 rounded-xl font-black uppercase tracking-wider text-xs text-white bg-gradient-to-r from-cyan-600 via-blue-600 to-indigo-600 hover:from-cyan-500 hover:to-indigo-500 shadow-lg shadow-cyan-500/20 disabled:opacity-50 flex items-center justify-center min-w-[140px] gap-2 transition-all cursor-pointer active:scale-95"
              >
                {isSearching ? <div className="w-4 h-4 border-2 border-white/20 border-t-white rounded-full animate-spin" /> : <Search className="w-4 h-4" />}
                <span>{isSearching ? 'Searching...' : 'Search'}</span>
              </button>
            </div>

            {/* Categorized Genre Filter Chips Bar */}
            <div className="flex items-center gap-2 overflow-x-auto pb-2 scroll-smooth [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden overscroll-x-contain touch-pan-x">
              {GENRE_FILTERS.map((genre) => {
                const isSelected = activeSection ? activeSection.genreId === genre.id : selectedGenre === genre.id;
                return (
                  <button
                    key={genre.id}
                    onClick={() => handleGenreSelect(genre)}
                    className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all border cursor-pointer active:scale-95 ${
                      isSelected
                        ? `${genre.badgeBg} ${genre.badgeBorder} ${genre.color} shadow-lg shadow-black/40 ring-1 ring-white/20`
                        : 'bg-white/[0.03] border-white/5 text-white/70 hover:bg-white/[0.08] hover:text-white'
                    }`}
                  >
                    <span className={isSelected ? genre.color : 'text-white/50'}>{genre.icon}</span>
                    <span>{genre.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. Main Views: Movie Detail View OR Discovery/Section Tree */}
          {selectedMovie && (
            /* A. MOVIE DETAILS VIEW */
            <div 
              key={`details-${selectedMovie.id}`} 
              ref={detailsSectionRef}
              id="movie-details-section"
              className="space-y-6 scroll-mt-24"
            >
              {/* Back Button */}
              <button 
                onClick={handleBackToDiscovery} 
                className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs text-white flex items-center gap-2 font-black uppercase tracking-wider transition-all border border-white/15 cursor-pointer active:scale-95 shadow-md"
              >
                <ArrowLeft className="w-4 h-4" /> 
                <span>{activeSection ? `Back to ${activeSection.title}` : 'Back to Cinema Discovery'}</span>
              </button>
                
                {/* Detail Glass Container */}
                <div className="p-6 md:p-10 rounded-3xl border border-white/10 relative overflow-hidden shadow-2xl bg-[#070b19]">
                  {detailBackdropSrc && (
                    <div className="absolute inset-0 h-96 overflow-hidden rounded-t-3xl z-0 pointer-events-none">
                      <img 
                        src={detailBackdropSrc} 
                        referrerPolicy="no-referrer" 
                        className="w-full h-full object-cover opacity-30" 
                        alt="Backdrop" 
                      />
                      <div className="absolute inset-0 bg-gradient-to-b from-transparent via-[#070b19]/80 to-[#070b19]" />
                    </div>
                  )}

                  <div className="flex flex-col md:flex-row gap-8 relative z-10">
                    {/* Poster Column */}
                    <div className="w-full md:w-72 flex-shrink-0">
                      <div className="aspect-[2/3] rounded-2xl overflow-hidden bg-black border-2 border-cyan-400/80 shadow-[0_0_35px_rgba(6,182,212,0.3)] ring-4 ring-cyan-500/20 relative group">
                        {detailPosterSrc ? (
                          <img 
                            src={detailPosterSrc} 
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" 
                            alt={selectedMovie.title} 
                          />
                        ) : (
                          <div className="w-full h-full flex flex-col items-center justify-center bg-black text-white/40 gap-2">
                            <Film className="w-10 h-10" />
                            <span className="text-[10px] uppercase font-bold">No Image Available</span>
                          </div>
                        )}
                        <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/90 via-black/30 to-transparent pointer-events-none" />
                        <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-[11px] font-bold z-10">
                          <span className="px-2 py-0.5 rounded-md bg-amber-500 text-black font-black flex items-center gap-1">
                            <Star className="w-3 h-3 fill-current" /> {selectedMovie.rating || '7.5'}
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-black/80 border border-white/20 text-white font-mono uppercase">
                            {selectedMovie.year && selectedMovie.year !== 'N/A' && selectedMovie.year !== '0' ? selectedMovie.year : '4K UHD'}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Metadata Column */}
                    <div className="flex-1 space-y-6">
                      <div>
                        {selectedMovie.tmdb?.tagline && (
                          <p className="text-xs font-bold text-cyan-400 italic mb-1">"{selectedMovie.tmdb.tagline}"</p>
                        )}
                        <h3 className="text-3xl sm:text-4xl font-black uppercase tracking-tight text-white leading-tight">
                          {selectedMovie.title}
                        </h3>
                        
                        {/* Badges & Actions */}
                        <div className="flex flex-wrap gap-2.5 items-center mt-3">
                          <span className="px-3 py-1 rounded-full bg-amber-500/15 text-amber-300 text-xs font-black border border-amber-500/30 flex items-center gap-1.5">
                            <Star className="w-3.5 h-3.5 fill-current" /> {selectedMovie.rating || '7.5'} IMDb
                            {selectedMovie.tmdb?.voteCount ? ` (${selectedMovie.tmdb.voteCount.toLocaleString()} votes)` : ''}
                          </span>
                          
                          {selectedMovie.year && selectedMovie.year !== 'N/A' && selectedMovie.year !== '0' && (
                            <span className="px-3 py-1 rounded-full bg-white/10 text-white/90 text-xs font-bold border border-white/15">
                              {selectedMovie.year}
                            </span>
                          )}

                          <span className={`px-3 py-1 rounded-full text-xs font-black uppercase border ${
                            selectedMovie.mediaType === 'series' 
                              ? 'bg-purple-500/20 text-purple-300 border-purple-500/30' 
                              : 'bg-cyan-500/20 text-cyan-300 border-cyan-500/30'
                          }`}>
                            {selectedMovie.mediaType === 'series' ? '📺 TV Series' : '🎬 Movie'}
                          </span>

                          <span className="px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-black border border-emerald-500/30 uppercase">
                            4K Ultra HD
                          </span>

                          <button 
                            onClick={() => handleWatchTrailer(selectedMovie)}
                            disabled={isLoadingTrailer}
                            className="px-3.5 py-1 rounded-full bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 text-xs font-black border border-cyan-500/30 flex items-center gap-1.5 uppercase transition-all active:scale-95 cursor-pointer disabled:opacity-50"
                          >
                            {isLoadingTrailer ? (
                              <>
                                <Loader2 className="w-3 h-3 animate-spin" /> Loading Trailer...
                              </>
                            ) : (
                              <>
                                <Play className="w-3 h-3 fill-current" /> Watch Trailer
                              </>
                            )}
                          </button>
                          {(() => {
                            const libMatch = findAuraLibraryMatch(selectedMovie);
                            if (!libMatch) return (user?.isAdmin || user?.isMovieManager) ? (
                              <button
                                onClick={() => handleOpenUploadMovie(selectedMovie)}
                                className="px-3.5 py-1 rounded-full bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 text-xs font-black border border-emerald-500/30 flex items-center gap-1.5 uppercase transition-all active:scale-95 cursor-pointer"
                              >
                                <Upload className="w-3 h-3" /> Upload to Aura Library
                              </button>
                            ) : null;
                            return (
                              <>
                                <button onClick={() => handleWatchSolo(libMatch)} className="px-4 py-2.5 rounded-2xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white text-xs font-black border border-cyan-300/20 flex items-center gap-2 uppercase tracking-wide transition-all active:scale-[0.98] cursor-pointer shadow-lg shadow-cyan-500/20">
                                  <Play className="w-3 h-3 fill-current" /> Watch Now
                                </button>
                                <button onClick={() => handleWatchInPublicRoom(libMatch)} disabled={creatingRoom} className="px-4 py-2.5 rounded-2xl bg-white/[0.08] hover:bg-white/[0.14] disabled:opacity-60 text-white text-xs font-black border border-white/15 flex items-center gap-2 uppercase tracking-wide transition-all active:scale-[0.98] cursor-pointer">
                                  {creatingRoom ? <Loader2 className="w-3 h-3 animate-spin" /> : <Users className="w-3 h-3" />} Watch with Friends
                                </button>
                                {(() => { const did = String(libMatch?.id || libMatch?._id || ''); const active = !!downloadingIds[did]; const pct = downloadProgress[did] ?? 0; return (
                                <button onClick={() => handleDownloadLibraryMovie(libMatch)} disabled={active} className="px-4 py-2.5 rounded-2xl bg-white/[0.06] hover:bg-white/[0.12] disabled:opacity-70 text-white/90 text-xs font-black border border-white/10 flex items-center gap-2 uppercase tracking-wide transition-all active:scale-[0.98] cursor-pointer min-w-[140px] justify-center">
                                  {active ? <><Loader2 className="w-3 h-3 animate-spin" /> {pct > 0 ? `Downloading ${pct}%` : 'Downloading...'}</> : <><Download className="w-3 h-3" /> Download</>}
                                </button> ); })()}
                                {(user?.isAdmin || user?.isMovieManager) && (
                                  <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 text-[10px] font-black border border-emerald-500/30 uppercase">Uploaded</span>
                                )}
                              </>
                            );
                          })()}
                        </div>

                        {/* Genre Chips */}
                        {selectedMovie.tmdb?.genres && selectedMovie.tmdb.genres.length > 0 && (
                          <div className="flex flex-wrap gap-2 mt-4">
                            {selectedMovie.tmdb.genres.map((g, idx) => (
                              <span key={`genre-${idx}`} className="px-3 py-1 rounded-xl bg-white/5 border border-white/10 text-white/80 text-xs font-semibold">
                                {g}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Overview Synopsis */}
                      {selectedMovie.tmdb?.overview || selectedMovie.description ? (
                        <p className="text-white/80 leading-relaxed text-sm sm:text-base font-normal">
                          {selectedMovie.tmdb?.overview || selectedMovie.description}
                        </p>
                      ) : null}

                      {/* Seasons & Episodes for Series */}
                      {selectedMovie.mediaType === 'series' && (
                        <div className="space-y-5 pt-4 border-t border-white/10">
                          <div className="flex justify-between items-center bg-white/[0.03] p-3.5 rounded-2xl border border-white/10">
                            <h4 className="text-xs font-black uppercase tracking-wider text-white flex items-center gap-2">
                              <Layers className="w-4 h-4 text-purple-400" /> Season & Episode Navigator
                            </h4>
                            <button 
                              onClick={() => setIsManualMode(!isManualMode)}
                              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer ${
                                isManualMode 
                                    ? 'bg-purple-600 text-white shadow-md' 
                                    : 'bg-white/10 text-white/70 hover:text-white'
                              }`}
                            >
                              {isManualMode ? <List className="w-3.5 h-3.5" /> : <Edit3 className="w-3.5 h-3.5" />}
                              <span>{isManualMode ? 'Show List' : 'Enter Manually'}</span>
                            </button>
                          </div>

                          {!isManualMode ? (
                            <>
                              {selectedMovie.seasons && selectedMovie.seasons.length > 0 ? (
                                <div className="space-y-3">
                                  <div className="flex flex-wrap gap-2">
                                    {selectedMovie.seasons.map(s => {
                                      const isSeasonActive = selectedSeason !== null && selectedSeason === s.season.toString();
                                      return (
                                        <button 
                                          key={`season-btn-${s.season}`}
                                          type="button"
                                          onClick={() => {
                                            setSelectedSeason(s.season.toString());
                                            setSelectedEpisode(null);
                                            setCloudData(null);
                                          }}
                                          className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider border transition-all cursor-pointer ${
                                            isSeasonActive 
                                              ? 'bg-purple-600 border-purple-500 text-white shadow-lg shadow-purple-600/30 scale-105' 
                                              : 'bg-white/5 border-white/10 text-white/70 hover:bg-white/10 hover:text-white'
                                          }`}
                                        >
                                          Season {s.season}
                                        </button>
                                      );
                                    })}
                                  </div>

                                  {selectedSeason !== null && (
                                    <div className="space-y-2 pt-2">
                                      <h5 className="text-[11px] font-black uppercase tracking-wider text-white/60 flex items-center gap-1.5">
                                        <List className="w-3.5 h-3.5" /> Episodes in Season {selectedSeason}
                                      </h5>
                                      <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-10 gap-2">
                                        {selectedMovie.seasons?.find(s => s.season.toString() === selectedSeason)?.episodes.map(ep => {
                                          const isEpActive = selectedEpisode !== null && selectedEpisode === ep.toString();
                                          return (
                                            <button 
                                              key={`ep-btn-${ep}`}
                                              type="button"
                                              onClick={() => handleSelectEpisode(selectedSeason, ep.toString())}
                                              className={`h-10 rounded-xl text-xs font-black border transition-all cursor-pointer flex items-center justify-center ${
                                                isEpActive 
                                                  ? 'bg-emerald-500 border-emerald-400 text-white shadow-lg shadow-emerald-500/25 scale-105' 
                                                  : 'bg-white/5 border-white/10 text-white/70 hover:bg-white/10 hover:text-white'
                                              }`}
                                            >
                                              {ep}
                                            </button>
                                          );
                                        })}
                                      </div>
                                    </div>
                                  )}
                                </div>
                              ) : (
                                <div className="p-5 rounded-2xl bg-white/[0.02] border border-white/10 space-y-4">
                                  <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-1">
                                      <label className="text-[10px] font-bold uppercase text-white/60">Season Number</label>
                                      <input 
                                        type="text" 
                                        value={manualSeason} 
                                        onChange={e => setManualSeason(e.target.value)}
                                        placeholder="e.g. 1"
                                        className="w-full bg-black/40 border border-white/10 rounded-xl p-3 text-sm font-bold text-white outline-none focus:border-purple-500"
                                      />
                                    </div>
                                    <div className="space-y-1">
                                      <label className="text-[10px] font-bold uppercase text-white/60">Episode Number</label>
                                      <input 
                                        type="text" 
                                        value={manualEpisode} 
                                        onChange={e => setManualEpisode(e.target.value)}
                                        placeholder="e.g. 1 or 2"
                                        className="w-full bg-black/40 border border-white/10 rounded-xl p-3 text-sm font-bold text-white outline-none focus:border-purple-500"
                                      />
                                    </div>
                                  </div>
                                  <Button 
                                    onClick={() => {
                                      if (manualSeason && manualEpisode) {
                                        handleSelectEpisode(manualSeason, manualEpisode);
                                      } else {
                                        showError('Please enter both Season and Episode.');
                                      }
                                    }}
                                    className="w-full h-11 rounded-xl text-xs font-black uppercase tracking-wider bg-purple-600 hover:bg-purple-500 text-white shadow-lg"
                                  >
                                    Check Episode Availability
                                  </Button>
                                </div>
                              )}
                            </>
                          ) : (
                            <div className="p-5 rounded-2xl bg-purple-500/10 border border-purple-500/20 space-y-4">
                              <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-1">
                                  <label className="text-[10px] font-bold uppercase text-purple-300">Enter Season</label>
                                  <input 
                                    type="text" 
                                    value={manualSeason} 
                                    onChange={e => setManualSeason(e.target.value)}
                                    placeholder="e.g. 1"
                                    className="w-full bg-black/40 border border-white/10 rounded-xl p-3 text-sm font-bold text-white outline-none focus:border-purple-500"
                                  />
                                </div>
                                <div className="space-y-1">
                                  <label className="text-[10px] font-bold uppercase text-purple-300">Enter Episode</label>
                                  <input 
                                    type="text" 
                                    value={manualEpisode} 
                                    onChange={e => setManualEpisode(e.target.value)}
                                    placeholder="e.g. 1"
                                    className="w-full bg-black/40 border border-white/10 rounded-xl p-3 text-sm font-bold text-white outline-none focus:border-purple-500"
                                  />
                                </div>
                              </div>
                              <Button 
                                onClick={() => {
                                  if (manualSeason && manualEpisode) {
                                    handleSelectEpisode(manualSeason, manualEpisode);
                                  } else {
                                    showError('Please enter both numbers.');
                                  }
                                }}
                                className="w-full h-11 rounded-xl text-xs font-black uppercase tracking-wider bg-purple-600 hover:bg-purple-500 text-white shadow-lg"
                              >
                                Check Custom Episode
                              </Button>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Cloud Availability & Action CTA */}
                      <div className="pt-6 border-t border-white/10">
                        {isCheckingCloud ? (
                          <div className="py-8 flex flex-col items-center gap-3">
                            <RotatingSpinner />
                            <p className="text-xs font-black uppercase tracking-wider text-cyan-400 animate-pulse">Checking 4K Cloud Streaming Links...</p>
                          </div>
                        ) : cloudData ? (
                          <div className="space-y-4">
                            {selectedMovie.mediaType === 'series' && (
                              <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex gap-3 items-center">
                                <Check className="text-emerald-400 w-5 h-5 flex-shrink-0" />
                                <p className="text-xs text-emerald-300 font-bold uppercase tracking-wider">
                                  Episode {selectedEpisode} (Season {selectedSeason}) is ready to stream in 4K!
                                </p>
                              </div>
                            )}
                            <div className="space-y-3">
                              {/* 1. Primary: Watch in Cinema (Create Room) */}
                              <button 
                                onClick={handleWatchInCinema} 
                                className="w-full py-4 bg-gradient-to-r from-purple-600 via-indigo-600 to-cyan-600 hover:brightness-110 text-white rounded-2xl font-black uppercase tracking-wider text-xs flex items-center justify-center gap-2.5 shadow-xl shadow-purple-600/30 transition-all cursor-pointer active:scale-95"
                              >
                                <Users className="w-4 h-4" /> Watch in Cinema (Create Live Room)
                              </button>

                              {/* 2. Secondary: Solo Player & Direct Download */}
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <button 
                                  onClick={handleWatchNow} 
                                  className="py-3.5 bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white rounded-xl font-black uppercase tracking-wider text-xs flex items-center justify-center gap-2 shadow-lg shadow-cyan-600/20 transition-all cursor-pointer active:scale-95"
                                >
                                  <Play fill="currentColor" className="w-4 h-4" /> Solo 4K Player
                                </button>
                                <button 
                                  onClick={handleDownload} 
                                  className="py-3.5 bg-white/10 hover:bg-white/15 text-white rounded-xl font-black uppercase tracking-wider text-xs flex items-center justify-center gap-2 border border-white/15 transition-all cursor-pointer active:scale-95"
                                >
                                  <Download className="w-4 h-4" /> Download 4K Video
                                </button>
                              </div>
                            </div>
                          </div>
                        ) : (
                          <div className="space-y-4">
                            {(selectedMovie.mediaType === 'movie' || selectedEpisode !== null) && (() => {
                              const libMatch = findAuraLibraryMatch(selectedMovie);
                              if (libMatch) {
                                return (
                                  <div className="space-y-3">
                                    <div className="w-full py-4 px-4 bg-emerald-500/10 border border-emerald-500/25 text-emerald-200 rounded-2xl flex items-center justify-center gap-2.5 shadow-lg shadow-emerald-500/5 select-none">
                                      <span className="w-7 h-7 rounded-full bg-emerald-500/20 flex items-center justify-center shrink-0">
                                        <Check className="w-4 h-4 text-emerald-300" />
                                      </span>
                                      <span className="text-sm font-semibold tracking-tight">This movie is available to watch now.</span>
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                      <button onClick={() => handleWatchSolo(libMatch)} className="py-3.5 bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white rounded-xl font-black uppercase tracking-wider text-xs flex items-center justify-center gap-2 shadow-lg shadow-cyan-600/20 transition-all cursor-pointer active:scale-95">
                                        <Play fill="currentColor" className="w-4 h-4" /> Watch Now
                                      </button>
                                      <button onClick={() => handleWatchInPublicRoom(libMatch)} disabled={creatingRoom} className="py-3.5 bg-white/10 hover:bg-white/15 disabled:opacity-60 text-white rounded-xl font-black uppercase tracking-wider text-xs flex items-center justify-center gap-2 border border-white/15 transition-all cursor-pointer active:scale-95">
                                        {creatingRoom ? <Loader2 className="w-4 h-4 animate-spin" /> : <Users className="w-4 h-4" />} Watch with Friends
                                      </button>
                                    </div>
                                    {(() => { const did = String(libMatch?.id || libMatch?._id || ''); const active = !!downloadingIds[did]; const pct = downloadProgress[did] ?? 0; return (
                                    <button onClick={() => handleDownloadLibraryMovie(libMatch)} disabled={active} className="w-full py-3.5 bg-white/5 hover:bg-white/10 disabled:opacity-70 text-white/90 rounded-xl font-black uppercase tracking-wider text-xs flex items-center justify-center gap-2 border border-white/10 transition-all cursor-pointer active:scale-95">
                                      {active ? <><Loader2 className="w-4 h-4 animate-spin" /> {pct > 0 ? `Downloading ${pct}%` : 'Downloading...'}</> : <><Download className="w-4 h-4" /> Download</>}
                                    </button> ); })()}
                                  </div>
                                );
                              }
                              return (
                                <>
                                  <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex gap-3 items-center">
                                    <ShieldAlert className="text-amber-400 w-5 h-5 flex-shrink-0" />
                                    <p className="text-xs text-amber-200 font-medium leading-relaxed">
                                      {selectedMovie.mediaType === 'series'
                                        ? `Episode ${selectedEpisode} of Season ${selectedSeason} is not available on StreamAura yet.`
                                        : "This movie is not available on StreamAura yet."} 
                                      {' '}Pre-order now and we’ll notify you when it’s ready.
                                    </p>
                                  </div>
                                  {(preorderedMovieIds.has(String(selectedMovie.id)) || preOrderSuccess ? (
                                    <div className="w-full py-4 bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 font-black uppercase tracking-wider text-xs rounded-2xl flex items-center justify-center gap-2 shadow-xl shadow-emerald-500/10 select-none">
                                      <Check className="w-4 h-4 text-emerald-400" />
                                      <span>Pre-Ordered - Queued for Upload</span>
                                    </div>
                                  ) : (
                                    <button 
                                      onClick={handlePreOrder} 
                                      className="w-full py-4 bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 hover:from-amber-400 hover:to-rose-400 text-black font-black uppercase tracking-wider text-xs rounded-2xl shadow-xl shadow-amber-500/20 flex items-center justify-center gap-2 transition-all cursor-pointer active:scale-95"
                                    >
                                      <Play className="w-4 h-4" />
                                      <span>{selectedMovie.mediaType === 'series' ? 'Pre-Order Episode' : 'Pre-Order Movie'}</span>
                                    </button>
                                  ))}
                                </>
                              );
                            })()}
                            {selectedMovie.mediaType === 'series' && !selectedSeason && (
                              <div className="text-center py-6 border border-dashed border-white/10 rounded-2xl bg-white/[0.02]">
                                <p className="text-xs font-bold text-white/50 uppercase tracking-wider">Select a season and episode to check streaming status</p>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* TMDB Cast Section */}
                  {selectedMovie.tmdb?.cast && selectedMovie.tmdb.cast.length > 0 && (
                    <div className="space-y-3 pt-8 mt-8 border-t border-white/10 relative z-10">
                      <h4 className="text-xs font-black uppercase tracking-wider text-white flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-cyan-400" /> Cast & Starring Actors
                      </h4>
                      <div className="flex gap-4 overflow-x-auto pb-4 pt-1 scroll-smooth [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden overscroll-x-contain touch-pan-x">
                        {selectedMovie.tmdb.cast.map((c, idx) => {
                          const avatarSrc = c.avatar && c.avatar.trim() ? c.avatar : null;
                          return (
                            <div key={`cast-${idx}`} className="w-24 flex-shrink-0 text-center space-y-2">
                              <div className="w-16 h-16 rounded-full overflow-hidden bg-white/5 border border-white/15 mx-auto shadow-md">
                                {avatarSrc ? (
                                  <img 
                                    src={avatarSrc} 
                                    referrerPolicy="no-referrer"
                                    className="w-full h-full object-cover" 
                                    alt={c.name} 
                                  />
                                ) : (
                                  <div className="w-full h-full flex items-center justify-center text-xs font-black text-white/40 uppercase bg-white/5">
                                    {c.name.split(' ').map(n => n[0]).join('').slice(0, 2)}
                                  </div>
                                )}
                              </div>
                              <div className="space-y-0.5">
                                <p className="text-[11px] font-bold text-white truncate leading-tight">{c.name}</p>
                                <p className="text-[9px] text-white/50 truncate leading-tight">{c.character}</p>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* TMDB Similar Movies Section */}
                  {selectedMovie.tmdb?.similar && selectedMovie.tmdb.similar.length > 0 && (
                    <div className="space-y-3 pt-8 mt-8 border-t border-white/10 relative z-10">
                      <h4 className="text-xs font-black uppercase tracking-wider text-white flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-purple-400" /> More Like This
                      </h4>
                      <div className="flex gap-4 overflow-x-auto pb-4 pt-1 scroll-smooth [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden overscroll-x-contain touch-pan-x">
                        {selectedMovie.tmdb.similar.map((s, idx) => {
                          const simThumbnail = s.thumbnail && s.thumbnail.trim() ? s.thumbnail : null;
                          return (
                            <div 
                              key={`similar-${s.id}-${idx}`} 
                              onClick={() => handleSelectMovie(s as any)}
                              className="w-32 sm:w-36 flex-shrink-0 cursor-pointer group space-y-2 text-left"
                            >
                              <div className="aspect-[2/3] rounded-2xl overflow-hidden bg-white/5 border border-white/10 relative shadow-md group-hover:border-cyan-500/50 transition-colors">
                                {simThumbnail ? (
                                  <img 
                                    src={simThumbnail} 
                                    referrerPolicy="no-referrer"
                                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" 
                                    alt={s.title} 
                                  />
                                ) : (
                                  <div className="w-full h-full flex items-center justify-center text-[10px] text-white/40 uppercase bg-white/5">No Image</div>
                                )}
                                <div className="absolute top-2 left-2 px-1.5 py-0.5 rounded bg-black/70 text-[9px] font-black text-amber-400 flex items-center gap-0.5 shadow-md">
                                  <Star className="w-2.5 h-2.5 fill-current" /> {s.rating}
                                </div>
                              </div>
                              <div className="space-y-0.5">
                                <p className="text-[11px] font-bold text-white/90 truncate leading-tight group-hover:text-cyan-400 transition-colors">{s.title}</p>
                                <p className="text-[10px] text-white/50">{s.year}</p>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* TMDB Reviews Section */}
                  {selectedMovie.tmdb?.reviews && selectedMovie.tmdb.reviews.length > 0 && (
                    <div className="space-y-3 pt-8 mt-8 border-t border-white/10 relative z-10">
                      <h4 className="text-xs font-black uppercase tracking-wider text-white flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-amber-400" /> Audience Reviews
                      </h4>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-h-[300px] overflow-y-auto pr-2 scrollbar-none">
                        {selectedMovie.tmdb.reviews.map((r, idx) => (
                          <div key={`review-${idx}`} className="p-4 rounded-2xl bg-white/[0.02] border border-white/5 space-y-2 flex flex-col justify-between">
                            <p className="text-xs text-white/75 leading-relaxed italic line-clamp-4">
                              "{r.content}"
                            </p>
                            <div className="flex items-center gap-2 pt-2 border-t border-white/5">
                              <div className="w-6 h-6 rounded-full bg-cyan-500/20 text-cyan-300 flex items-center justify-center text-[10px] font-black uppercase">
                                {r.author ? r.author[0] : 'U'}
                              </div>
                              <p className="text-[11px] font-bold text-white">{r.author}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

          {/* B. DISCOVERY & SECTION TREE (Always preserved in DOM to retain scroll positions & image decodes) */}
          <div id="movie-flyer-tiles" className={selectedMovie ? "hidden" : "space-y-8 scroll-mt-24"}>
            {activeSection ? (
              /* DEDICATED CATEGORY / GENRE FULL SECTION VIEW (Netflix & MovieBox Style) */
              <div
                key={`section-${activeSection.genreId}`}
                className="space-y-6"
              >
                {/* Dedicated Section Top Header Bar */}
                <div className="p-5 sm:p-7 rounded-3xl bg-gradient-to-r from-[#0b1021] via-[#0d1630] to-[#120e29] border border-white/10 shadow-2xl relative overflow-hidden space-y-5">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <button
                        onClick={handleCloseSection}
                        className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-black uppercase tracking-wider flex items-center gap-2 border border-white/15 transition-all cursor-pointer active:scale-95 shadow-md flex-shrink-0"
                      >
                        <ArrowLeft className="w-4 h-4" /> <span>Back to Browse</span>
                      </button>
                      <div className="p-2.5 rounded-2xl bg-cyan-500/15 border border-cyan-500/30 text-cyan-400 flex-shrink-0">
                        {activeSection.icon || <Film className="w-5 h-5" />}
                      </div>
                      <div>
                        <h2 className="text-xl sm:text-2xl font-black uppercase text-white tracking-tight">
                          {activeSection.title}
                        </h2>
                        {activeSection.tagline && (
                          <p className="text-xs text-white/60 font-medium hidden sm:block">{activeSection.tagline}</p>
                        )}
                      </div>
                    </div>

                    {/* In-Section Quick Filter */}
                    <div className="relative w-full md:w-64">
                      <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-white/40 w-4 h-4" />
                      <input
                        type="text"
                        value={activeSection.searchFilter}
                        onChange={(e) => setActiveSection(prev => prev ? ({ ...prev, searchFilter: e.target.value }) : null)}
                        placeholder={`Filter in ${activeSection.title}...`}
                        className="w-full bg-black/40 border border-white/10 pl-10 pr-8 py-2.5 rounded-xl text-xs text-white placeholder:text-white/40 outline-none focus:border-cyan-500/50"
                      />
                      {activeSection.searchFilter && (
                        <button
                          onClick={() => setActiveSection(prev => prev ? ({ ...prev, searchFilter: '' }) : null)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-white/40 hover:text-white"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Sub-sort and filter chips */}
                  <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
                    <span className="text-[11px] font-bold text-white/40 uppercase mr-1 flex items-center gap-1 flex-shrink-0">
                      <SlidersHorizontal className="w-3 h-3 text-cyan-400" /> Sort & Filter:
                    </span>
                    {[
                      { id: 'default', label: 'All Titles' },
                      { id: 'rating', label: 'Top Rated (IMDb 8+)' },
                      { id: 'year', label: 'Newest Releases' },
                      { id: 'title', label: 'A - Z' }
                    ].map(filter => (
                      <button
                        key={filter.id}
                        onClick={() => setActiveSection(prev => prev ? ({ ...prev, sortBy: filter.id as any }) : null)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all border cursor-pointer ${
                          activeSection.sortBy === filter.id
                            ? 'bg-cyan-500/20 border-cyan-500/50 text-cyan-300 shadow-md ring-1 ring-cyan-500/30'
                            : 'bg-white/5 border-white/10 text-white/60 hover:text-white hover:bg-white/10'
                        }`}
                      >
                        {filter.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Section Responsive Grid */}
                {filteredSectionItems.length === 0 ? (
                  <div className="text-center py-20 border border-dashed border-white/10 rounded-3xl bg-white/[0.01] space-y-3">
                    <Clapperboard className="w-12 h-12 text-white/30 mx-auto" />
                    <h4 className="text-sm font-bold text-white uppercase">No Titles Match Filter</h4>
                    <p className="text-xs text-white/50">Try clearing the search filter or resetting sorting.</p>
                  </div>
                ) : (
                  <div className="space-y-8">
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 sm:gap-4 items-start">
                      {filteredSectionItems.map((movie, idx) => (
                        <MovieCard 
                          key={`section-${movie.id || 'm'}-${idx}`} 
                          movie={movie} 
                          onSelect={handleSelectMovie} 
                          isHighlighted={Boolean(highlightedMovieId && String(movie.id) === String(highlightedMovieId))}
                        />
                      ))}
                    </div>

                    {/* Load More Titles Button */}
                    {activeSection.hasMore && (
                      <div className="text-center pt-4 pb-8">
                        <button
                          onClick={handleLoadMoreSection}
                          disabled={activeSection.isLoadingMore}
                          className="px-8 py-3.5 rounded-2xl bg-gradient-to-r from-cyan-600 via-blue-600 to-indigo-600 hover:from-cyan-500 hover:to-indigo-500 text-white font-black text-xs uppercase tracking-wider shadow-xl shadow-cyan-500/25 flex items-center justify-center gap-2 mx-auto transition-all cursor-pointer active:scale-95 disabled:opacity-50"
                        >
                          {activeSection.isLoadingMore ? (
                            <>
                              <div className="w-4 h-4 border-2 border-white/20 border-t-white rounded-full animate-spin" />
                              <span>Loading More...</span>
                            </>
                          ) : (
                            <>
                              <RefreshCw className="w-4 h-4 text-cyan-300" />
                              <span>Load More</span>
                            </>
                          )}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              /* C. MAIN DISCOVERY OVERVIEW OR SEARCH RESULTS */
              <div key="grid" className="space-y-10">
                {/* 5. Themed Category Rows or Loading Skeleton */}
                {isSearching && !query.trim() && (!trendingRows || trendingRows.length === 0) ? (
                  <SkeletonDiscovery />
                ) : isTrending && trendingRows.length > 0 ? (
                  <div className="space-y-12">
                    {trendingRows.map((row, rIdx) => (
                      <MovieRow
                        key={`row-${row.id || row.category || rIdx}-${rIdx}`}
                        row={row}
                        onSelectMovie={handleSelectMovie}
                        onOpenSection={handleOpenSection}
                        highlightedMovieId={highlightedMovieId}
                      />
                    ))}
                  </div>
                ) : (
                  <>
                    {/* Search Results Grid with 40-items pagination */}
                    {searchResults.length === 0 ? (
                      <div className="text-center py-24 border border-dashed border-white/10 rounded-3xl bg-white/[0.01] space-y-3">
                        <Clapperboard className="w-12 h-12 text-white/30 mx-auto" />
                        <h4 className="text-base font-bold text-white">No Movies or Series Found</h4>
                        <p className="text-xs text-white/50 max-w-sm mx-auto">
                          We couldn't find matches for your query. Try searching by actor name or choose a genre chip above.
                        </p>
                        <button
                          onClick={() => loadTrending(true)}
                          className="px-5 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-black uppercase tracking-wider transition-all cursor-pointer"
                        >
                          Reset & View Trending
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-6">
                        <div className="flex items-center justify-between pb-3 border-b border-white/10">
                          <h4 className="text-sm font-black uppercase tracking-wider text-white flex items-center gap-2">
                            <Search className="w-4 h-4 text-cyan-400" />
                            <span>Results for "{query || selectedGenre}"</span>
                          </h4>
                          <span className="text-xs text-cyan-300 font-bold">{searchResults.length} Titles Found</span>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 sm:gap-4 items-start">
                          {searchResults.map((movie, idx) => (
                            <MovieCard 
                              key={`search-${movie.id || 'm'}-${idx}`} 
                              movie={movie} 
                              onSelect={handleSelectMovie} 
                              isHighlighted={Boolean(highlightedMovieId && String(movie.id) === String(highlightedMovieId))}
                            />
                          ))}
                        </div>

                        {/* Search Load More */}
                        {searchHasMore && searchResults.length >= 20 && (
                          <div className="text-center pt-4 pb-8">
                            <button
                              onClick={handleLoadMoreSearchResults}
                              disabled={isLoadingMoreSearch}
                              className="px-8 py-3.5 rounded-2xl bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white font-black text-xs uppercase tracking-wider shadow-xl shadow-cyan-500/25 flex items-center justify-center gap-2 mx-auto transition-all cursor-pointer active:scale-95 disabled:opacity-50"
                            >
                              {isLoadingMoreSearch ? (
                                <>
                                  <div className="w-4 h-4 border-2 border-white/20 border-t-white rounded-full animate-spin" />
                                  <span>Loading More Results...</span>
                                </>
                              ) : (
                                <>
                                  <RefreshCw className="w-4 h-4" />
                                  <span>Load More</span>
                                </>
                              )}
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
        </>
      ) : (
        /* 6. My Library & Pre-Orders Tab */
        <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="space-y-6">
          <div className="flex items-center justify-between border-b border-white/10 pb-4">
            <div>
              <h3 className="text-lg font-black uppercase tracking-tight text-white flex items-center gap-2">
                <Film className="w-5 h-5 text-purple-400" />
                <span>My Movie Library & Pre-Orders</span>
              </h3>
              <p className="text-xs text-white/50">Track your requested titles and instant 4K cloud streaming links.</p>
            </div>

            <button 
              onClick={loadLibrary} 
              disabled={isLoadingLibrary}
              className="p-2.5 hover:bg-white/10 rounded-2xl border border-white/10 transition-all active:scale-95 group cursor-pointer"
              title="Refresh Library"
            >
              <RefreshCw className={`w-4 h-4 text-purple-400 transition-all ${isLoadingLibrary ? 'animate-spin' : 'group-hover:rotate-180 duration-500'}`} />
            </button>
          </div>

          {isLoadingLibrary ? (
            <div className="py-24 flex flex-col items-center justify-center gap-4">
              <RotatingSpinner />
              <p className="text-xs font-black uppercase tracking-wider text-purple-400 animate-pulse">Syncing Cloud Library...</p>
            </div>
          ) : myPreOrders.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {myPreOrders.map(order => {
                const orderImg = order.thumbnail && order.thumbnail.trim() ? order.thumbnail : null;
                const isAvailable = order.status === 'available';
                return (
                  <Card 
                    key={order.id} 
                    className={`p-4 rounded-3xl flex flex-col sm:flex-row gap-4 transition-all duration-300 overflow-hidden relative shadow-xl ${
                      isAvailable 
                        ? 'bg-gradient-to-br from-[#0a1222] to-[#070b16] border border-emerald-500/30 hover:border-emerald-500/60 shadow-[0_0_25px_rgba(16,185,129,0.08)]' 
                        : 'bg-[#090e1c] border border-white/10 hover:border-purple-500/30'
                    }`}
                  >
                    {/* Top Right Status Badge */}
                    <div className="absolute top-3 right-3 z-10">
                      {isAvailable ? (
                        <span className="px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 font-black text-[9px] uppercase tracking-wider shadow-sm flex items-center gap-1">
                          <Check className="w-3 h-3 text-emerald-400" />
                          Order Fulfilled • Ready
                        </span>
                      ) : (
                        <span className="px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-400 border border-amber-500/30 font-black text-[9px] uppercase tracking-wider shadow-sm flex items-center gap-1">
                          <Clock className="w-3 h-3 text-amber-400" />
                          Queued for Upload
                        </span>
                      )}
                    </div>

                    {/* Movie Artwork / Poster */}
                    <div className="w-24 sm:w-28 h-36 sm:h-40 rounded-2xl overflow-hidden border border-white/15 flex-shrink-0 relative bg-black/60 shadow-lg group/poster">
                      {orderImg ? (
                        <img 
                          src={orderImg} 
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover group-hover/poster:scale-105 transition-transform duration-300" 
                          alt={order.title} 
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center bg-black/60 text-white/40">
                          <Film className="w-8 h-8 text-white/20" />
                        </div>
                      )}
                      {isAvailable && (
                        <div 
                          onClick={() => {
                            setCloudData({ streamUrl: order.movieUrl!, title: order.title, thumbnail: order.thumbnail, season: order.season, episode: order.episode } as any); 
                            setShowPlayer(true);
                          }}
                          className="absolute inset-0 bg-black/40 hover:bg-black/20 flex items-center justify-center cursor-pointer transition-colors"
                          title="Play 4K Stream"
                        >
                          <div className="w-10 h-10 rounded-full bg-cyan-500/90 text-white flex items-center justify-center shadow-lg shadow-cyan-500/40 hover:scale-110 active:scale-95 transition-transform">
                            <Play fill="currentColor" className="text-white w-4 h-4 ml-0.5" />
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Card Content & Action Area */}
                    <div className="flex-1 flex flex-col justify-between py-0.5 min-w-0 pr-1 sm:pr-2">
                      <div className="space-y-1.5 pt-1 sm:pt-0">
                        <div className="pr-28 sm:pr-32">
                          <h4 className="font-black text-sm sm:text-base text-white uppercase truncate tracking-wide">
                            {order.title}
                          </h4>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[10px] text-white/50 font-medium">
                            Requested {new Date(order.requestedAt).toLocaleDateString()}
                          </span>
                          {order.season && (
                            <Badge variant="outline" className="text-[10px] font-black border-purple-500/40 bg-purple-500/15 text-purple-300">
                              S{order.season} E{order.episode}
                            </Badge>
                          )}
                          {isAvailable && (
                            <span className="px-1.5 py-0.2 rounded bg-cyan-500/20 text-cyan-300 font-mono text-[9px] font-bold border border-cyan-500/30">
                              4K Ultra HD
                            </span>
                          )}
                        </div>
                      </div>
                      
                      <div className="space-y-2.5 pt-3">
                        {isAvailable ? (
                          <>
                            <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <Check className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                                <p className="text-[11px] font-bold text-emerald-300 leading-tight truncate">
                                  Your movie is ready to watch!
                                </p>
                              </div>
                              <span className="text-[9px] font-black text-emerald-400/80 uppercase tracking-widest shrink-0">
                                Available Now
                              </span>
                            </div>

                            {/* 1. Primary Action: Watch in Cinema (Create Watch Room) */}
                            <Button 
                              onClick={() => handleCreateRoomFromPreOrder(order)} 
                              className="w-full h-9 bg-gradient-to-r from-purple-600 via-indigo-600 to-cyan-600 hover:from-purple-500 hover:to-cyan-500 text-white font-black text-xs uppercase tracking-wider rounded-xl shadow-lg shadow-purple-500/20 active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer"
                            >
                              <Users className="w-4 h-4" />
                              <span>Create Cinema Room</span>
                            </Button>

                            {/* 2. Secondary Actions: Watch Solo & Direct Cloud Download */}
                            <div className="flex flex-wrap gap-2">
                              <Button 
                                onClick={() => { 
                                  setCloudData({ streamUrl: order.movieUrl!, title: order.title, thumbnail: order.thumbnail, season: order.season, episode: order.episode } as any); 
                                  setShowPlayer(true); 
                                }} 
                                className="h-8 flex-1 bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/30 text-cyan-300 hover:text-cyan-200 rounded-xl text-[10px] font-black uppercase tracking-wider active:scale-95 transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                              >
                                <Play className="w-3.5 h-3.5 fill-current" />
                                <span>Watch Solo (4K)</span>
                              </Button>
                              <Button 
                                onClick={() => { 
                                  if (order.movieUrl) window.open(order.movieUrl, '_blank'); 
                                  handleUpdateStatus(order.id, 'downloaded'); 
                                }} 
                                variant="outline" 
                                className="h-8 flex-1 border-white/15 text-white hover:bg-white/10 rounded-xl text-[10px] font-black uppercase tracking-wider active:scale-95 transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                              >
                                <Download className="w-3.5 h-3.5" />
                                <span>Download</span>
                              </Button>
                            </div>

                            <div className="flex justify-end pt-0.5">
                              <button 
                                onClick={() => handleUpdateStatus(order.id, order.userStatus === 'watched' ? 'none' as any : 'watched')} 
                                className="text-[9px] font-black uppercase tracking-wider text-white/50 hover:text-emerald-400 transition-colors cursor-pointer flex items-center gap-1"
                              >
                                {order.userStatus === 'watched' ? '✓ Marked as Watched' : 'Mark as Watched'}
                              </button>
                            </div>
                          </>
                        ) : (
                          <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 space-y-1">
                            <div className="flex items-center gap-2">
                              <Clock className="w-4 h-4 text-amber-400 flex-shrink-0 animate-pulse" />
                              <p className="text-[10px] font-black text-amber-300 uppercase tracking-wider">Processing Request</p>
                            </div>
                            <p className="text-[10px] text-white/60 leading-relaxed pl-6">
                              Our cloud delivery pipeline is fulfilling your upload. We'll send a notification to your inbox the moment it's live!
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          ) : (
            <div className="py-24 text-center border border-dashed border-white/10 rounded-3xl bg-white/[0.01] space-y-3">
              <Film className="w-12 h-12 mx-auto text-white/30" />
              <h4 className="text-sm font-bold uppercase tracking-wider text-white">Your library is currently empty</h4>
              <p className="text-xs text-white/50 max-w-sm mx-auto">
                Explore thousands of movies and TV series in the discovery tab and pre-order titles to add them here!
              </p>
              <button
                onClick={() => setActiveTab('search')}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 text-white text-xs font-black uppercase tracking-wider shadow-lg cursor-pointer"
              >
                Browse Cinema
              </button>
            </div>
          )}
        </motion.div>
      )}

      {/* 7. Pre-order Confirmation Modal */}
      {typeof document !== 'undefined' && createPortal(
        <AnimatePresence>
          {showPreOrderModal && (
            <div 
              className="fixed inset-0 w-screen h-screen z-[100000] flex items-center justify-center p-4 bg-black/85 md:backdrop-blur-md"
              onClick={handleClosePreOrderModal}
            >
              <motion.div 
                initial={{ scale: 0.9, opacity: 0 }} 
                animate={{ scale: 1, opacity: 1 }} 
                exit={{ scale: 0.9, opacity: 0 }} 
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-md p-7 text-center space-y-5 rounded-3xl border border-white/15 shadow-2xl bg-[#0b0f1d]"
              >
                {preOrderSuccess ? (
                  <div className="space-y-4 py-2">
                    <div className="w-16 h-16 rounded-2xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center mx-auto text-emerald-400 shadow-xl shadow-emerald-500/20 animate-bounce">
                      <Check className="w-8 h-8" />
                    </div>
                    <div className="space-y-1.5">
                      <h3 className="text-xl font-black uppercase tracking-tight text-white">
                        Pre-Order Confirmed!
                      </h3>
                      <p className="text-xs text-emerald-300 font-medium leading-relaxed">
                        Your request for <strong className="text-white">"{movieToPreOrder?.title}"</strong> has been queued. An in-app notification has been delivered to your inbox!
                      </p>
                    </div>
                    <div className="pt-2">
                      <Button
                        onClick={handleClosePreOrderModal}
                        className="w-full h-12 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-black uppercase tracking-wider text-xs shadow-lg shadow-emerald-500/20 cursor-pointer active:scale-95 transition-all"
                      >
                        Done (Continue Preview)
                      </Button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="w-16 h-16 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center mx-auto text-amber-400 shadow-lg">
                      <Info className="w-8 h-8" />
                    </div>
                    <div className="space-y-2">
                      <h3 className="text-xl font-black uppercase tracking-tight text-white">
                        Pre-Order {selectedEpisode ? 'Episode' : 'Title'}
                      </h3>
                      <p className="text-xs text-white/70 leading-relaxed">
                        You are placing a request for <strong className="text-white">"{movieToPreOrder?.title}"</strong>
                        {selectedEpisode && ` (Season ${selectedSeason}, Episode ${selectedEpisode})`}. 
                        Our system will prioritize this upload and alert you when it is live.
                      </p>
                    </div>
                    <div className="flex gap-3 pt-2">
                      <Button 
                        onClick={handleClosePreOrderModal} 
                        variant="ghost" 
                        className="flex-1 h-12 rounded-xl font-bold uppercase tracking-wider text-xs border border-white/10 hover:bg-white/5 text-white/80"
                      >
                        Cancel
                      </Button>
                      <Button 
                        onClick={confirmPreOrder} 
                        disabled={isPreOrdering} 
                        className="flex-[2] h-12 rounded-xl bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 hover:from-amber-400 hover:to-rose-400 text-black font-black uppercase tracking-wider text-xs shadow-lg shadow-amber-500/20"
                      >
                        {isPreOrdering ? <div className="w-4 h-4 border-2 border-black/30 border-t-black rounded-full animate-spin" /> : 'Confirm Pre-Order'}
                      </Button>
                    </div>
                  </>
                )}
              </motion.div>
            </div>
          )}
        </AnimatePresence>,
        document.body
      )}

      {/* 8. 4K Video Player Modal */}
      {typeof document !== 'undefined' && createPortal(
        <AnimatePresence>
          {showPlayer && cloudData && (
            <div className="fixed inset-0 w-screen h-screen z-[99999] bg-black/95 md:backdrop-blur-md flex flex-col">
              <div className="p-4 flex justify-between items-center bg-black/80 border-b border-white/10">
                <div className="flex items-center gap-3">
                  <Play className="text-cyan-400 w-5 h-5 fill-current" />
                  <h4 className="font-black text-white uppercase tracking-tight text-sm">
                    {cloudData.title} {selectedEpisode && `(S${selectedSeason} E${selectedEpisode})`}
                  </h4>
                  <span className="px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 text-[10px] font-black uppercase border border-cyan-500/30">
                    4K Stream
                  </span>
                </div>
                <button 
                  onClick={() => setShowPlayer(false)} 
                  className="p-2 hover:bg-white/10 rounded-full text-white transition-all cursor-pointer"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>
              <div className="flex-1 flex items-center justify-center p-2 sm:p-6">
                <video 
                  controls 
                  autoPlay 
                  className="w-full max-w-5xl max-h-[80vh] rounded-2xl shadow-2xl border border-white/10 bg-black"
                >
                  <source src={cloudData.streamUrl} type="video/mp4" />
                  Your browser does not support the video tag.
                </video>
              </div>
              <div className="p-4 text-center border-t border-white/5">
                <p className="text-[10px] text-white/40 uppercase font-black tracking-widest">
                  StreamAura High-Bitrate Cinema Cloud Delivery
                </p>
              </div>
            </div>
          )}
        </AnimatePresence>,
        document.body
      )}

      {/* Aura Library action modal */}
      {typeof document !== 'undefined' && createPortal(
        <AnimatePresence>
          {libraryActionMovie && (
            <div className="fixed inset-0 w-screen h-screen bg-black/80 md:backdrop-blur-md flex items-center justify-center z-[99999] p-4" onClick={() => !creatingRoom && setLibraryActionMovie(null)}>
              <motion.div initial={{ opacity: 0, scale: 0.95, y: 16 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95, y: 16 }} onClick={(e) => e.stopPropagation()} className="w-full max-w-lg rounded-3xl overflow-hidden border border-white/10 bg-[#0b1021] shadow-2xl">
                <div className="relative h-44 bg-black">
                  {libraryActionMovie.poster_url || libraryActionMovie.thumbnail ? (
                    <img src={libraryActionMovie.poster_url || libraryActionMovie.thumbnail} alt={libraryActionMovie.title} className="w-full h-full object-cover opacity-70" />
                  ) : null}
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0b1021] via-black/30 to-transparent" />
                  <button onClick={() => !creatingRoom && setLibraryActionMovie(null)} className="absolute top-3 right-3 w-9 h-9 rounded-full bg-black/50 text-white flex items-center justify-center border border-white/10"><X className="w-4 h-4" /></button>
                  <div className="absolute bottom-4 left-4 right-4">
                    <p className="text-[10px] font-black uppercase tracking-widest text-cyan-400">Aura Library</p>
                    <h3 className="text-xl font-black text-white uppercase leading-tight">{libraryActionMovie.title}</h3>
                    <p className="text-[11px] text-white/60 mt-1">{libraryActionMovie.year || ''} {libraryActionMovie.genre ? `• ${libraryActionMovie.genre}` : ''}</p>
                  </div>
                </div>
                <div className="p-4 space-y-3">
                  {libraryActionMovie.description ? <p className="text-xs text-white/60 line-clamp-3">{libraryActionMovie.description}</p> : null}
                  <button onClick={() => handleWatchSolo(libraryActionMovie)} className="w-full h-12 rounded-2xl bg-cyan-600 hover:bg-cyan-500 text-white font-black uppercase text-xs tracking-wider flex items-center justify-center gap-2"><Play className="w-4 h-4 fill-current" /> Watch Solo</button>
                  <button onClick={() => handleWatchInPublicRoom(libraryActionMovie)} disabled={creatingRoom} className="w-full h-12 rounded-2xl bg-purple-600 hover:bg-purple-500 disabled:opacity-60 text-white font-black uppercase text-xs tracking-wider flex items-center justify-center gap-2">{creatingRoom ? <Loader2 className="w-4 h-4 animate-spin" /> : <Users className="w-4 h-4" />} Watch in Public Room</button>
                  <button onClick={() => handleDownloadLibraryMovie(libraryActionMovie)} className="w-full h-12 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/10 text-white font-black uppercase text-xs tracking-wider flex items-center justify-center gap-2"><Download className="w-4 h-4" /> Download</button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>,
        document.body
      )}

      {/* Upload TMDB movie to Aura Library (admin/manager) */}
      {typeof document !== 'undefined' && createPortal(
        <AnimatePresence>
          {uploadMovieTarget && (
            <div className="fixed inset-0 w-screen h-screen bg-black/80 md:backdrop-blur-md flex items-center justify-center z-[100001] p-4" onClick={() => !uploadingMovie && setUploadMovieTarget(null)}>
              <motion.div initial={{ opacity: 0, scale: 0.95, y: 16 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95, y: 16 }} onClick={(e) => e.stopPropagation()} className="w-full max-w-lg rounded-3xl overflow-hidden border border-white/10 bg-[#0b1021] shadow-2xl">
                <div className="p-5 border-b border-white/10 flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[10px] font-black uppercase tracking-widest text-emerald-400">Upload to Aura Library</p>
                    <h3 className="text-lg font-black text-white uppercase mt-1">{uploadMovieTarget.title}</h3>
                    <p className="text-[11px] text-white/50 mt-1">Metadata is prefilled from the movie info. Just add the video file.</p>
                  </div>
                  <button onClick={() => !uploadingMovie && setUploadMovieTarget(null)} className="w-9 h-9 rounded-full bg-white/5 text-white flex items-center justify-center border border-white/10"><X className="w-4 h-4" /></button>
                </div>
                <div className="p-5 space-y-4">
                  <div className="flex gap-3">
                    <div className="w-20 h-28 rounded-xl bg-black/30 overflow-hidden shrink-0 border border-white/10">
                      {(uploadMovieTarget.thumbnail || uploadMovieTarget.poster_url) ? <img src={uploadMovieTarget.thumbnail || uploadMovieTarget.poster_url} alt="" className="w-full h-full object-cover" /> : null}
                    </div>
                    <div className="text-xs text-white/70 space-y-1 min-w-0">
                      <p><span className="text-white/40">Title:</span> {uploadMovieTarget.title}</p>
                      <p><span className="text-white/40">Year:</span> {uploadMovieTarget.year || '—'}</p>
                      <p><span className="text-white/40">Rating:</span> {uploadMovieTarget.rating || '—'}</p>
                      <p className="line-clamp-3"><span className="text-white/40">Description:</span> {uploadMovieTarget.description || uploadMovieTarget.tmdb?.overview || '—'}</p>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs text-white/60 font-bold mb-2">Movie video file *</label>
                    <input type="file" accept="video/*" onChange={(e) => setUploadMovieFile(e.target.files?.[0] || null)} className="block w-full text-xs text-white/70" />
                  </div>
                  <button onClick={handleUploadMovieFromDetails} disabled={uploadingMovie || !uploadMovieFile} className="w-full h-12 rounded-2xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white font-black uppercase text-xs tracking-wider flex items-center justify-center gap-2">
                    {uploadingMovie ? <><Loader2 className="w-4 h-4 animate-spin" /> Uploading {uploadMovieProgress}%</> : <><Upload className="w-4 h-4" /> Upload to Aura Library</>}
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>,
        document.body
      )}

      {/* Solo Player modal */}
      {typeof document !== 'undefined' && createPortal(
        <AnimatePresence>
          {soloPlayerMovie && (
            <div className="fixed inset-0 w-screen h-screen bg-black z-[100000] flex flex-col">
              <div className="flex items-center justify-between gap-3 px-4 py-3 bg-black/80 border-b border-white/10">
                <div className="min-w-0">
                  <p className="text-[9px] font-black uppercase tracking-widest text-cyan-400">StreamAura Player</p>
                  <h3 className="text-sm font-bold text-white truncate">{soloPlayerMovie.title}</h3>
                </div>
                <button onClick={() => setSoloPlayerMovie(null)} className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center border border-white/10"><X className="w-5 h-5" /></button>
              </div>
              <div className="flex-1 bg-black flex items-center justify-center">
                <video src={soloPlayerMovie.__playUrl || soloPlayerMovie.video_url || soloPlayerMovie.movie_file} controls autoPlay className="w-full h-full max-h-full" poster={soloPlayerMovie.poster_url || soloPlayerMovie.thumbnail || ''} onError={() => { showError('This video file could not be loaded. The uploaded file may be missing or inaccessible.'); }} />
              </div>
            </div>
          )}
        </AnimatePresence>,
        document.body
      )}

      {/* 9. StreamAura Cinema Trailer Modal */}
      {typeof document !== 'undefined' && createPortal(
        <AnimatePresence>
          {activeTrailer && (
            <div 
              className="fixed inset-0 w-screen h-screen bg-black/90 md:backdrop-blur-md flex items-center justify-center z-[99999] p-3 sm:p-4 md:p-6 font-sans"
              onClick={() => setActiveTrailer(null)}
            >
              <motion.div 
                initial={{ scale: 0.92, opacity: 0, y: 20 }} 
                animate={{ scale: 1, opacity: 1, y: 0 }} 
                exit={{ scale: 0.92, opacity: 0, y: 20 }}
                onClick={(e) => e.stopPropagation()}
                className="relative w-full max-w-4xl rounded-3xl overflow-hidden border border-cyan-500/30 shadow-[0_0_50px_rgba(6,182,212,0.2)] bg-[#0a0e1c] flex flex-col max-h-[92vh]"
              >
                {/* Modal Header */}
                <div className="flex items-center justify-between px-4 sm:px-6 py-3 bg-[#0a0e1c] border-b border-white/10 z-[3010]">
                  <div className="flex items-center gap-2.5 min-w-0 pr-2">
                    <div className="w-8 h-8 rounded-xl bg-cyan-500/20 text-cyan-400 border border-cyan-500/30 flex items-center justify-center flex-shrink-0">
                      <Play className="w-4 h-4 fill-current" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-[9px] font-black uppercase tracking-widest text-cyan-400">StreamAura Cinema Preview</span>
                        {activeTrailer.movie?.year && activeTrailer.movie.year !== 'N/A' && (
                          <span className="px-1.5 py-0.2 rounded bg-white/10 text-white/70 text-[9px] font-bold">
                            {activeTrailer.movie.year}
                          </span>
                        )}
                        {activeTrailer.movie?.genres && activeTrailer.movie.genres.length > 0 && (
                          <span className="px-1.5 py-0.2 rounded bg-primary/20 text-primary text-[9px] font-bold truncate max-w-[120px]">
                            {activeTrailer.movie.genres[0]}
                          </span>
                        )}
                      </div>
                      <h4 className="text-xs sm:text-sm font-black uppercase text-white tracking-wider truncate mt-0.5">
                        {activeTrailer.title}
                      </h4>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-shrink-0">
                    <button 
                      onClick={() => setActiveTrailer(null)}
                      className="p-2 rounded-xl bg-white/10 text-white hover:bg-white/20 hover:scale-105 active:scale-95 transition-all cursor-pointer"
                      title="Close Preview"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Video / Embed Area */}
                <div className="relative w-full aspect-video bg-black flex items-center justify-center overflow-hidden select-none">
                  {activeTrailer.playerMode === 'embed' && activeTrailer.embedUrl ? (
                    <div className="relative w-full h-full overflow-hidden flex items-center justify-center select-none">
                      <iframe
                        key={activeTrailer.embedUrl}
                        src={activeTrailer.embedUrl}
                        title={activeTrailer.title}
                        className="w-[110%] h-[116%] -mt-[4%] -mb-[4%] -ml-[5%] -mr-[5%] border-0 bg-black pointer-events-auto"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                        allowFullScreen
                        onLoad={() => setIsTrailerBuffering(false)}
                      />
                      {/* Click Interceptor Shield over bottom-right to fully block clicks to YouTube watermark */}
                      <div 
                        onClick={(e) => { e.stopPropagation(); e.preventDefault(); }}
                        onMouseDown={(e) => { e.stopPropagation(); e.preventDefault(); }}
                        onDoubleClick={(e) => { e.stopPropagation(); e.preventDefault(); }}
                        className="absolute bottom-0 right-0 w-52 h-20 pointer-events-auto z-20 flex items-end justify-end p-3 select-none cursor-default bg-transparent"
                      >
                        <div 
                          onClick={(e) => { e.stopPropagation(); e.preventDefault(); }}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-black/90 backdrop-blur-md border border-cyan-500/40 text-[10px] font-black text-cyan-400 tracking-wider shadow-2xl pointer-events-auto select-none cursor-default"
                        >
                          <Play className="w-2.5 h-2.5 fill-current" /> StreamAura Cinema
                        </div>
                      </div>
                    </div>
                  ) : activeTrailer.streamUrl ? (
                    <video
                      key={activeTrailer.streamUrl}
                      src={activeTrailer.streamUrl}
                      controls
                      autoPlay
                      playsInline
                      className="w-full h-full object-contain bg-black"
                      onLoadStart={() => setIsTrailerBuffering(true)}
                      onCanPlay={() => setIsTrailerBuffering(false)}
                      onPlaying={() => setIsTrailerBuffering(false)}
                      onWaiting={() => setIsTrailerBuffering(true)}
                      onError={() => {
                        // If direct streaming fails, seamlessly fallback to embed
                        if (activeTrailer.embedUrl) {
                          setActiveTrailer(prev => prev ? ({ ...prev, playerMode: 'embed' }) : null);
                        } else {
                          setIsTrailerBuffering(false);
                        }
                      }}
                    >
                      Your browser does not support HTML5 video streaming.
                    </video>
                  ) : (
                    <div className="flex flex-col items-center justify-center gap-3 p-8 text-center">
                      <Video className="w-12 h-12 text-white/20" />
                      <p className="text-sm font-bold text-white/80">Trailer unavailable for this title</p>
                    </div>
                  )}

                  {isTrailerBuffering && (
                    <div className="absolute inset-0 bg-black flex flex-col items-center justify-center gap-3 pointer-events-none z-20 transition-opacity">
                      <div className="w-10 h-10 border-2 border-cyan-500/20 border-t-cyan-400 rounded-full animate-spin" />
                      <p className="text-xs font-bold text-white/80 tracking-wide">Loading StreamAura Cinema Stream...</p>
                    </div>
                  )}
                </div>

                {/* Trailer Details & Quick Actions Footer */}
                {activeTrailer.movie && (
                  <div className="p-4 sm:p-5 bg-[#090c17] border-t border-white/10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <h5 className="text-xs font-black uppercase tracking-wider text-white truncate">
                        {activeTrailer.movie.title}
                      </h5>
                      <p className="text-[11px] text-muted-foreground line-clamp-2 mt-0.5">
                        {activeTrailer.movie.description || `Official preview and trailer for ${activeTrailer.movie.title}.`}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 flex-shrink-0 w-full sm:w-auto justify-end">
                      <button
                        onClick={() => {
                          const m = activeTrailer.movie!;
                          setActiveTrailer(null);
                          setSelectedMovie(m);
                        }}
                        className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-white border border-white/10 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                      >
                        <Info className="w-3.5 h-3.5" />
                        <span>Movie Details</span>
                      </button>

                      {activeTrailer.movie && findAuraLibraryMatch(activeTrailer.movie) ? (
                        <div className="px-4 py-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/25 text-emerald-200 text-sm font-semibold flex items-center gap-2 shadow-lg shadow-emerald-500/5 select-none">
                          <Check className="w-4 h-4 text-emerald-300" />
                          <span>Available to watch now</span>
                        </div>
                      ) : activeTrailer.movie && (preorderedMovieIds.has(String(activeTrailer.movie.id)) || ((activeTrailer.movie as any).subjectId && preorderedMovieIds.has(String((activeTrailer.movie as any).subjectId)))) ? (
                        <div className="px-4 py-2 rounded-xl bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 text-xs font-black uppercase tracking-wider flex items-center gap-1.5 shadow-lg shadow-emerald-500/10 select-none">
                          <Check className="w-3.5 h-3.5" />
                          <span>Pre-Ordered</span>
                        </div>
                      ) : (
                        <button
                          onClick={() => {
                            const m = activeTrailer.movie!;
                            handlePreOrder(m);
                          }}
                          className="px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-primary text-white text-xs font-black uppercase tracking-wider shadow-lg shadow-cyan-500/20 hover:scale-105 transition-all flex items-center gap-1.5 cursor-pointer"
                        >
                          <Tv className="w-3.5 h-3.5" />
                          <span>Pre-Order / Watch</span>
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </motion.div>
            </div>
          )}
        </AnimatePresence>,
        document.body
      )}
    </div>
  );
};

// Reusable Performance-Engineered Movie Poster Card (Zero lag, React.memo, pure CSS transitions, instant preloading)
const MovieCard = React.memo<{ 
  movie: MovieInfo; 
  onSelect: (m: MovieInfo) => void;
  priority?: boolean;
  isHighlighted?: boolean;
}>(({ movie, onSelect, priority = false, isHighlighted = false }) => {
  const rawSrc = movie.thumbnail && movie.thumbnail.trim() ? movie.thumbnail : null;
  const isPreloaded = rawSrc ? preloadedImageUrls.has(rawSrc) : false;
  const [imgError, setImgError] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);

  const imgSrc = !imgError && rawSrc ? rawSrc : null;

  return (
    <div 
      id={`movie-card-${movie.id}`}
      onClick={() => onSelect(movie)} 
      className={`group cursor-pointer overflow-hidden rounded-2xl border transition-[border-color,background-color] duration-200 flex flex-col h-auto self-start select-none relative ${
        isHighlighted 
          ? 'border-cyan-400 ring-2 ring-cyan-400/80 shadow-[0_0_20px_rgba(6,182,212,0.45)] z-30 bg-[#0e172e]' 
          : 'border-white/10 hover:border-cyan-500/50 bg-[#080d1a] hover:bg-[#0c1428] shadow-sm md:hover:shadow-cyan-500/10 md:hover:-translate-y-1 active:scale-[0.99]'
      }`}
    >
      <div className="aspect-[2/3] relative overflow-hidden bg-[#0a0f20]">
        {/* Placeholder behind image during network transfer */}
        {imgSrc && (
          <div className="absolute inset-0 bg-white/[0.03] flex items-center justify-center z-0">
            <Film className="w-6 h-6 text-white/10" />
          </div>
        )}

        {imgSrc ? (
          <img 
            ref={imgRef}
            src={imgSrc} 
            alt={movie.title}
            loading={priority || isPreloaded ? "eager" : "lazy"}
            decoding="async"
            fetchPriority={priority ? "high" : "auto"}
            referrerPolicy="no-referrer"
            onLoad={() => {
              if (imgSrc) preloadedImageUrls.add(imgSrc);
            }}
            onError={() => {
              setImgError(true);
            }}
            className="w-full h-full object-cover md:group-hover:scale-105 md:transition-transform md:duration-300 relative z-0" 
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-b from-[#0f172a] to-[#080d1a] text-white/40 gap-2 p-3 text-center">
            <Film className="w-8 h-8 text-cyan-400/30" />
            <span className="text-[10px] font-bold text-white/60 line-clamp-2 uppercase leading-tight">{movie.title}</span>
          </div>
        )}
        
        {/* Subtle bottom gradient for readability without darkening poster artwork */}
        <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/85 via-black/30 to-transparent pointer-events-none z-[1]" />

        {/* Top Badges */}
        <div className="absolute top-2 left-2 right-2 flex items-center justify-between z-10 pointer-events-none">
          <span className="px-1.5 py-0.5 rounded-md bg-black/85 border border-amber-500/40 text-[9px] font-black text-amber-400 flex items-center gap-0.5 shadow-md">
            <Star className="w-2.5 h-2.5 fill-current" /> {movie.rating && movie.rating !== '0.0' ? movie.rating : '7.5'}
          </span>

          {movie.mediaType === 'series' ? (
            <span className="px-2 py-0.5 rounded-md bg-purple-600 text-[8px] font-black text-white uppercase tracking-wider shadow-md">
              SERIES
            </span>
          ) : (
            <span className="px-2 py-0.5 rounded-md bg-cyan-600 text-[8px] font-black text-white uppercase tracking-wider shadow-md">
              MOVIE
            </span>
          )}
        </div>

        {/* Hover Action Overlay */}
        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex flex-col items-center justify-center gap-1.5 transition-opacity duration-200 p-2 text-center z-10">
          <div className="w-9 h-9 rounded-full bg-cyan-500 text-white flex items-center justify-center shadow-lg shadow-cyan-500/40 transform group-hover:scale-110 transition-transform">
            <Play className="w-4 h-4 fill-current ml-0.5" />
          </div>
          <span className="text-[9px] font-black uppercase tracking-wider text-white bg-black/70 px-2.5 py-0.5 rounded-full border border-white/20">
            Details
          </span>
        </div>
      </div>

      {/* Card Info Details */}
      <div className="p-2 sm:p-2.5 bg-gradient-to-b from-[#080d1a] to-[#0c1322]">
        <h4 className="font-bold text-[11px] sm:text-xs uppercase truncate text-white group-hover:text-cyan-400 transition-colors leading-tight">
          {movie.title}
        </h4>
        <div className="flex items-center justify-between gap-2 mt-0.5 text-[10px] text-white/50 font-bold">
          {movie.year && movie.year !== 'N/A' && movie.year !== '0' ? (
            <span className="uppercase">{movie.year}</span>
          ) : <span />}
          {movie.mediaType === 'series' ? (
            <span className="text-purple-400 font-mono text-[9px]">TV SHOW</span>
          ) : (
            <span className="text-cyan-400 font-mono text-[9px]">MOVIE</span>
          )}
        </div>
      </div>
    </div>
  );
});

// Reusable Performance-Engineered Category Row (Smooth Netflix/MovieBox touch & mouse slider)
const MovieRow = React.memo<{
  row: { id: string; category: string; genreId: string; items: MovieInfo[] };
  onSelectMovie: (movie: MovieInfo) => void;
  onOpenSection: (category: string, genreId: string, items: MovieInfo[]) => void;
  highlightedMovieId?: string | null;
}>(({ row, onSelectMovie, onOpenSection, highlightedMovieId }) => {
  const meta = getCategoryMeta(row.category);
  const displayItems = row.items.slice(0, 18);

  return (
    <div className="space-y-3.5 relative">
      {/* Row Header with Category info and Clean "View More ›" Button */}
      <div className="flex items-center justify-between gap-3 pb-2 border-b border-white/10">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-white/5 border border-white/10 shadow-sm text-cyan-400">
            {meta.icon}
          </div>
          <div>
            <h3 className="text-base sm:text-lg font-black uppercase text-white tracking-tight">
              {row.category}
            </h3>
            {meta.tagline && (
              <p className="text-[11px] text-white/50 font-medium mt-0.5 hidden sm:block">
                {meta.tagline}
              </p>
            )}
          </div>
        </div>

        {/* View More button opens dedicated section */}
        <button
          onClick={() => onOpenSection(row.category, row.genreId || 'trending', row.items)}
          className="px-3.5 py-1.5 rounded-xl text-xs font-black uppercase tracking-wider border bg-cyan-500/10 hover:bg-cyan-500/20 border-cyan-500/30 text-cyan-300 hover:text-cyan-200 flex items-center gap-1.5 transition-all cursor-pointer shadow-sm active:scale-95 flex-shrink-0"
        >
          <span>View More</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Smooth Netflix-Style Horizontal Touch/Swipe Slider */}
      <div className="flex items-start gap-3 sm:gap-4 overflow-x-auto pb-3 pt-1 snap-x snap-mandatory scroll-smooth [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden overscroll-x-contain touch-pan-x select-none">
        {displayItems.map((movie, idx) => (
          <div key={`carousel-${row.id || 'r'}-${movie.id || 'm'}-${idx}`} className="w-32 sm:w-44 flex-shrink-0 snap-start select-none">
            <MovieCard 
              movie={movie} 
              onSelect={onSelectMovie} 
              priority={idx < 4} 
              isHighlighted={Boolean(highlightedMovieId && String(movie.id) === String(highlightedMovieId))}
            />
          </div>
        ))}

        {/* End Card to Explore All on this genre */}
        <div
          onClick={() => onOpenSection(row.category, row.genreId || 'trending', row.items)}
          className="w-32 sm:w-44 flex-shrink-0 snap-start select-none group/end cursor-pointer flex flex-col"
        >
          <div className="aspect-[2/3] rounded-2xl border-2 border-dashed border-cyan-500/40 hover:border-cyan-400 bg-gradient-to-b from-cyan-500/10 via-[#090e1c] to-[#060a15] hover:bg-cyan-500/15 flex flex-col items-center justify-center gap-2.5 p-4 text-center transition-all duration-300 shadow-md group-hover/end:shadow-cyan-500/20 group-hover/end:scale-102">
            <div className="w-11 h-11 rounded-2xl bg-cyan-500/20 text-cyan-400 border border-cyan-500/40 flex items-center justify-center group-hover/end:scale-110 transition-transform">
              <ChevronRight className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-black text-white uppercase tracking-wider">Explore All</p>
            </div>
          </div>
          <div className="p-2 text-center">
            <span className="text-[10px] font-bold text-cyan-400 uppercase tracking-wider group-hover/end:underline">
              View Section ›
            </span>
          </div>
        </div>
      </div>
    </div>
  );
});

// MovieBox / Netflix Shimmer Skeleton Component
const SkeletonDiscovery = () => (
  <div className="space-y-10 animate-pulse">
    {/* Hero Skeleton */}
    <div className="rounded-3xl bg-white/[0.03] border border-white/10 h-[380px] sm:h-[460px] p-8 flex flex-col justify-end gap-4 relative overflow-hidden">
      <div className="w-32 h-6 rounded-lg bg-white/10" />
      <div className="w-3/4 sm:w-1/2 h-10 rounded-xl bg-white/10" />
      <div className="w-full sm:w-2/3 h-12 rounded-xl bg-white/5" />
      <div className="flex gap-3">
        <div className="w-36 h-11 rounded-2xl bg-cyan-500/20" />
        <div className="w-36 h-11 rounded-2xl bg-white/10" />
      </div>
    </div>

    {/* 3 Category Row Skeletons */}
    {[1, 2, 3].map((row) => (
      <div key={`skel-row-${row}`} className="space-y-4">
        <div className="flex justify-between items-center pb-2 border-b border-white/10">
          <div className="w-48 h-6 rounded-lg bg-white/10" />
          <div className="w-24 h-6 rounded-lg bg-white/5" />
        </div>
        <div className="flex gap-3 sm:gap-4 overflow-hidden">
          {[1, 2, 3, 4, 5, 6, 7].map((card) => (
            <div
              key={`skel-card-${card}`}
              className="w-32 sm:w-44 aspect-[2/3] rounded-2xl bg-white/[0.04] border border-white/5 flex-shrink-0"
            />
          ))}
        </div>
      </div>
    ))}
  </div>
);

export default MovieDownloader;







