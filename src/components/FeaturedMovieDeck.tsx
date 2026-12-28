import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Film,
  Play,
  Star,
  ChevronLeft,
  ChevronRight,
  Pause,
  ArrowRight,
  ArrowUpRight,
  Flame,
} from 'lucide-react';
import { collection, getDocs, limit, query } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { API_BASE_URL } from '../api/mediaApi';

export interface FeaturedMovie {
  key: string;
  id: string;
  title: string;
  poster: string;
  year: string;
  rating: string;
  description: string;
  mediaType: 'movie' | 'series';
  genre?: string;
  isUploaded: boolean;
  auraLibraryId?: string;
  videoUrl?: string;
  detailPath?: string;
}

interface FeaturedMovieDeckProps {
  onSelectMovie: (movie: FeaturedMovie) => void;
  onBrowseMovies: () => void;
}

const AUTO_INTERVAL_MS = 5000;
const BATCH_SIZE = 6;

const HIDDEN_BACK = { x: 22, y: 34, rotate: 12, scale: 0.8, opacity: 0, zIndex: 4 };

const getSlot = (pos: number) => {
  if (pos === 0) return { x: 0, y: 0, rotate: -2.5, scale: 1, opacity: 1, zIndex: 30 };
  if (pos === 1) return { x: 24, y: 13, rotate: 6, scale: 0.93, opacity: 0.95, zIndex: 25 };
  if (pos === 2) return { x: -20, y: 26, rotate: -9, scale: 0.86, opacity: 0.88, zIndex: 20 };
  return { ...HIDDEN_BACK, zIndex: Math.max(3, 12 - pos) };
};

const normalizeTitle = (t: string) => (t || '').toLowerCase().replace(/[^a-z0-9]/g, '');

const DeckPosterImage: React.FC<{ src: string; title: string }> = ({ src, title }) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#131d38] to-[#0a1020] p-3 text-center gap-2">
        <Film className="w-8 h-8 text-cyan-400/40" />
        <span className="text-[10px] font-semibold text-white/60 line-clamp-2">{title}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={title}
      loading="eager"
      decoding="async"
      draggable={false}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="w-full h-full object-cover select-none"
    />
  );
};

export const FeaturedMovieDeck: React.FC<FeaturedMovieDeckProps> = ({ onSelectMovie, onBrowseMovies }) => {
  const [pool, setPool] = useState<FeaturedMovie[]>([]);
  const [mode, setMode] = useState<'library' | 'recent'>('recent');
  const [isLoading, setIsLoading] = useState(true);
  const [offset, setOffset] = useState(0);
  const [dir, setDir] = useState<1 | -1>(1);
  const [activeMotion, setActiveMotion] = useState<{ key: string; type: 'in' | 'out' } | null>(null);
  const [progressCycle, setProgressCycle] = useState(0);
  const [userPaused, setUserPaused] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [isInView, setIsInView] = useState(true);

  const containerRef = useRef<HTMLDivElement>(null);
  const timerRef = useRef<number | null>(null);
  const startedAtRef = useRef<number>(0);
  const remainingRef = useRef<number>(AUTO_INTERVAL_MS);
  const isRunningRef = useRef<boolean>(false);
  const motionTimeoutRef = useRef<number | null>(null);
  const triggerAdvanceRef = useRef<(dir: 1 | -1) => void>(() => {});

  // Fetch uploaded movies first; fall back to recent movie posters if none uploaded
  useEffect(() => {
    let cancelled = false;

    const loadPool = async () => {
      try {
        const uploaded: FeaturedMovie[] = [];
        const seenTitles = new Set<string>();

        // 1a. Aura movie library (manager/admin uploaded files)
        try {
          const res = await fetch(`${API_BASE_URL}/api/cinema/movie-library`);
          if (res.ok) {
            const data = await res.json();
            const items = Array.isArray(data?.items) ? data.items : [];
            for (const item of items) {
              const videoUrl = String(item.video_url || '').trim();
              if (!videoUrl) continue;
              const poster = String(item.poster_url || item.thumbnail || '').trim();
              const title = String(item.title || 'Untitled').trim();
              const titleKey = normalizeTitle(title);
              if (!titleKey || seenTitles.has(titleKey)) continue;
              seenTitles.add(titleKey);
              uploaded.push({
                key: `lib_${item.id}`,
                id: String(item.id),
                title,
                poster,
                year: String(item.year || ''),
                rating: String(item.rating && item.rating !== '0.0' ? item.rating : '8.0'),
                description: String(item.description || ''),
                mediaType: item.content_type === 'series' || item.mediaType === 'series' ? 'series' : 'movie',
                genre: String(item.genre || ''),
                isUploaded: true,
                auraLibraryId: String(item.id),
                videoUrl,
              });
            }
          }
        } catch {}

        // 1b. Fulfilled cloud movie uploads (Firestore 'movies' collection with files)
        try {
          const snap = await getDocs(query(collection(db, 'movies'), limit(60)));
          snap.docs.forEach((docSnap) => {
            const d = docSnap.data() as any;
            const stream = String(d.streamUrl || d.downloadUrl || d.videoUrl || d.movieUrl || '').trim();
            const poster = String(d.thumbnail || d.poster_url || d.posterUrl || '').trim();
            const title = String(d.title || '').trim();
            const titleKey = normalizeTitle(title);
            if (!stream || !poster || !titleKey || seenTitles.has(titleKey)) return;
            seenTitles.add(titleKey);
            uploaded.push({
              key: `cloud_${docSnap.id}`,
              id: String(d.movieId || d.id || docSnap.id),
              title,
              poster,
              year: String(d.year || ''),
              rating: String(d.rating && d.rating !== '0.0' ? d.rating : '8.0'),
              description: String(d.description || ''),
              mediaType: d.mediaType === 'series' ? 'series' : 'movie',
              isUploaded: true,
              videoUrl: stream,
            });
          });
        } catch {
          // Listing may be restricted by rules — movie_library still works
        }

        if (cancelled) return;

        if (uploaded.length > 0) {
          setPool(uploaded);
          setMode('library');
          setIsLoading(false);
          return;
        }

        // 2. Fallback: recent movie posters
        let recentItems: FeaturedMovie[] = [];
        try {
          const r = await fetch(`${API_BASE_URL}/api/movies/recent`);
          if (r.ok) {
            const d = await r.json();
            const list = Array.isArray(d?.data) ? d.data : [];
            recentItems = list
              .filter((m: any) => m && m.thumbnail && String(m.thumbnail).trim())
              .map((m: any) => ({
                key: `recent_${m.id || m.title}`,
                id: String(m.id || ''),
                title: String(m.title || 'Untitled'),
                poster: String(m.thumbnail),
                year: String(m.year || ''),
                rating: String(m.rating && m.rating !== '0.0' ? m.rating : '7.5'),
                description: String(m.description || ''),
                mediaType: 'movie',
                detailPath: m.detailPath,
                isUploaded: false,
              }));
          }
        } catch {}

        if (recentItems.length === 0) {
          try {
            const r = await fetch(`${API_BASE_URL}/api/movies/genre?genre=popular&type=movie&per_page=24`);
            if (r.ok) {
              const d = await r.json();
              const list = Array.isArray(d?.data) ? d.data : [];
              recentItems = list
                .filter((m: any) => m && m.thumbnail && String(m.thumbnail).trim())
                .map((m: any) => ({
                  key: `genre_${m.id || m.title}`,
                  id: String(m.id || ''),
                  title: String(m.title || 'Untitled'),
                  poster: String(m.thumbnail),
                  year: String(m.year || ''),
                  rating: String(m.rating && m.rating !== '0.0' ? m.rating : '7.5'),
                  description: String(m.description || ''),
                  mediaType: m.mediaType === 'series' ? 'series' : 'movie',
                  detailPath: m.detailPath,
                  isUploaded: false,
                }));
            }
          } catch {}
        }

        if (cancelled) return;
        const deduped: FeaturedMovie[] = [];
        const seenRecent = new Set<string>();
        for (const m of recentItems) {
          const k = normalizeTitle(m.title);
          if (!k || seenRecent.has(k)) continue;
          seenRecent.add(k);
          deduped.push(m);
        }
        setPool(deduped);
        setMode('recent');
      } catch {
        if (!cancelled) {
          setPool([]);
          setMode('recent');
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    loadPool();
    return () => { cancelled = true; };
  }, []);

  // Reset deck position whenever pool refreshes
  useEffect(() => {
    setOffset(0);
    setActiveMotion(null);
    remainingRef.current = AUTO_INTERVAL_MS;
    setProgressCycle(c => c + 1);
  }, [pool]);

  // Pause when deck is off-screen or browser tab is hidden
  useEffect(() => {
    const el = containerRef.current;
    let observer: IntersectionObserver | null = null;
    let intersecting = true;

    const computeVisible = () => intersecting && !document.hidden;

    if (el && typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver((entries) => {
        intersecting = entries[0]?.isIntersecting ?? true;
        setIsInView(computeVisible());
      }, { threshold: 0.1 });
      observer.observe(el);
    }

    const onVisibility = () => setIsInView(computeVisible());
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      observer?.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  // Sliding window of up to 6 cards from pool. When pool <= 6, rotating offset
  // permutes the exact same card set so nothing unmounts mid-shuffle.
  const batch = useMemo(() => {
    const size = Math.min(pool.length, BATCH_SIZE);
    if (size === 0) return [];
    const out: FeaturedMovie[] = [];
    for (let i = 0; i < size; i++) {
      out.push(pool[(offset + i) % pool.length]);
    }
    return out;
  }, [pool, offset]);

  const batchSize = batch.length;
  const topMovie = batch[0];

  const triggerAdvance = useCallback((direction: 1 | -1) => {
    if (pool.length <= 1) return;

    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    isRunningRef.current = false;
    remainingRef.current = AUTO_INTERVAL_MS;

    setDir(direction);

    if (pool.length <= BATCH_SIZE) {
      // Permutation: card leaving or entering gets explicit arc keyframes
      const movingItem = direction === 1
        ? pool[((offset % pool.length) + pool.length) % pool.length]
        : pool[(((offset - 1) % pool.length) + pool.length) % pool.length];

      if (motionTimeoutRef.current) window.clearTimeout(motionTimeoutRef.current);
      setActiveMotion({ key: movingItem.key, type: direction === 1 ? 'out' : 'in' });
      motionTimeoutRef.current = window.setTimeout(() => {
        setActiveMotion(null);
      }, direction === 1 ? 560 : 700);
    }

    setOffset(prev => {
      const next = direction === 1 ? prev + 1 : prev - 1;
      return ((next % pool.length) + pool.length) % pool.length;
    });
    setProgressCycle(c => c + 1);
  }, [pool, offset]);

  triggerAdvanceRef.current = triggerAdvance;

  useEffect(() => {
    return () => {
      if (motionTimeoutRef.current) window.clearTimeout(motionTimeoutRef.current);
    };
  }, []);

  const isPaused = userPaused || isHovered || !isInView || pool.length <= 1 || isLoading;

  // Precise 5s timer with pause/resume of remaining time (zero per-frame re-renders)
  useEffect(() => {
    if (isPaused) {
      if (isRunningRef.current) {
        const elapsed = Date.now() - startedAtRef.current;
        remainingRef.current = Math.max(150, remainingRef.current - elapsed);
        isRunningRef.current = false;
      }
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      return;
    }

    if (remainingRef.current <= 0 || remainingRef.current > AUTO_INTERVAL_MS) {
      remainingRef.current = AUTO_INTERVAL_MS;
    }
    startedAtRef.current = Date.now();
    isRunningRef.current = true;
    timerRef.current = window.setTimeout(() => {
      isRunningRef.current = false;
      timerRef.current = null;
      triggerAdvanceRef.current(1);
    }, remainingRef.current);

    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      if (isRunningRef.current) {
        const elapsed = Date.now() - startedAtRef.current;
        remainingRef.current = Math.max(150, remainingRef.current - elapsed);
        isRunningRef.current = false;
      }
    };
  }, [isPaused, progressCycle]);

  return (
    <div
      ref={containerRef}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className="group/card relative rounded-3xl bg-gradient-to-br from-[#111a33] via-[#0d1529] to-[#130f26] border border-white/10 p-5 sm:p-6 overflow-hidden shadow-xl shadow-black/20"
    >
      <style>{`@keyframes auraDeckProgress { from { transform: scaleX(0); } to { transform: scaleX(1); } }`}</style>

      {/* Ambient glow */}
      <div className="pointer-events-none absolute -top-24 -right-16 w-52 h-52 rounded-full bg-cyan-500/12 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -left-16 w-48 h-48 rounded-full bg-purple-500/10 blur-3xl" />

      {/* Header */}
      <div className="relative flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          {mode === 'library' ? (
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/12 border border-emerald-500/25 text-emerald-300 text-[10px] font-bold uppercase tracking-wider">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.85)]" />
              <span>Available to Watch</span>
            </div>
          ) : (
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/12 border border-amber-500/25 text-amber-300 text-[10px] font-bold uppercase tracking-wider">
              <Flame className="w-3 h-3" />
              <span>Recent Releases</span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {!isLoading && pool.length > 1 && (
            <button
              type="button"
              onClick={() => setUserPaused(p => !p)}
              title={userPaused ? 'Resume auto-shuffle' : 'Pause auto-shuffle'}
              aria-label={userPaused ? 'Resume auto-shuffle' : 'Pause auto-shuffle'}
              className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                userPaused
                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                  : 'bg-white/[0.06] hover:bg-white/15 text-white/65 hover:text-white'
              }`}
            >
              {userPaused ? <Play className="w-3 h-3 fill-current ml-0.5" /> : <Pause className="w-3 h-3 fill-current" />}
            </button>
          )}
          <button
            type="button"
            onClick={onBrowseMovies}
            title="Browse all movies"
            aria-label="Browse all movies"
            className="w-8 h-8 rounded-full bg-white/[0.06] hover:bg-white/15 flex items-center justify-center text-white/70 hover:text-white transition-colors cursor-pointer"
          >
            <ArrowUpRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Deck Stage */}
      <div className="relative mt-5 h-[272px] sm:h-[286px] flex items-start justify-center select-none">
        {isLoading ? (
          <div className="relative w-[166px] h-[249px] sm:w-[172px] sm:h-[258px] mx-auto">
            <div className="absolute inset-0 rounded-2xl bg-white/[0.03] border border-white/10 rotate-[8deg] translate-x-4 translate-y-2 animate-pulse" />
            <div className="absolute inset-0 rounded-2xl bg-white/[0.04] border border-white/10 rotate-[-6deg] -translate-x-3 translate-y-1 animate-pulse" />
            <div className="absolute inset-0 rounded-2xl bg-gradient-to-br from-white/[0.07] to-white/[0.02] border border-white/15 flex items-center justify-center animate-pulse">
              <Film className="w-8 h-8 text-white/15" />
            </div>
          </div>
        ) : batch.length === 0 ? (
          <div className="w-full h-full flex flex-col items-center justify-center text-center px-6">
            <div className="w-14 h-14 rounded-2xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center mb-3">
              <Film className="w-7 h-7 text-cyan-400" />
            </div>
            <p className="text-sm font-semibold text-white">Explore StreamAura Movies</p>
            <p className="text-xs text-white/45 mt-1">Fresh blockbusters, series and uploads await.</p>
          </div>
        ) : (
          <div className="relative w-[166px] h-[249px] sm:w-[172px] sm:h-[258px]">
            <AnimatePresence initial={false}>
              {batch.map((item, pos) => {
                const slot = getSlot(pos);
                const isSmallPoolMotion = pool.length <= BATCH_SIZE && activeMotion?.key === item.key;
                const motionType = isSmallPoolMotion ? activeMotion.type : null;
                const isClickable = pos <= 2;

                let animateProps: any = { ...slot };
                let transitionProps: any = {
                  type: 'spring',
                  stiffness: 290,
                  damping: 27,
                  mass: 0.85,
                };

                if (motionType === 'out') {
                  animateProps = {
                    x: [0, 122, 96, slot.x],
                    y: [0, -36, -20, slot.y],
                    rotate: [-2.5, 16, 14, slot.rotate],
                    scale: [1, 1.04, 0.98, slot.scale],
                    opacity: [1, 1, 0.14, slot.opacity],
                  };
                  transitionProps = {
                    duration: 0.8,
                    times: [0, 0.35, 0.7, 1],
                    ease: 'easeInOut',
                  };
                } else if (motionType === 'in') {
                  const startSlot = getSlot(batchSize - 1);
                  animateProps = {
                    x: [startSlot.x, 88, slot.x],
                    y: [startSlot.y, -28, slot.y],
                    rotate: [startSlot.rotate, 8, slot.rotate],
                    scale: [startSlot.scale, 1.04, slot.scale],
                    opacity: [startSlot.opacity, 1, 1],
                  };
                  transitionProps = {
                    duration: 0.7,
                    times: [0, 0.45, 1],
                    ease: 'easeOut',
                  };
                }

                // Large pool: cards mount/unmount through sliding window via AnimatePresence
                const isLargePool = pool.length > BATCH_SIZE;
                const initialProp = isLargePool
                  ? (dir === -1 && pos === 0
                      ? { x: -120, y: -32, rotate: -16, scale: 1.03, opacity: 0, zIndex: 50 }
                      : getSlot(pos))
                  : false;

                const exitProp = isLargePool
                  ? (dir === 1
                      ? {
                          x: 130,
                          y: -34,
                          rotate: 16,
                          scale: 1.03,
                          opacity: 0,
                          zIndex: 50,
                          transition: {
                            duration: 0.75,
                            ease: [0.32, 0, 0.67, 0] as [number, number, number, number],
                            opacity: { duration: 0.48, delay: 0.22, ease: 'easeIn' as const },
                          },
                        }
                      : { opacity: 0, transition: { duration: 0.2 } })
                  : undefined;

                return (
                  <motion.div
                    key={item.key}
                    initial={initialProp}
                    animate={animateProps}
                    exit={exitProp}
                    transition={transitionProps}
                    style={{ zIndex: motionType ? 50 : slot.zIndex, position: 'absolute', inset: 0 }}
                    className={`${isClickable ? 'cursor-pointer pointer-events-auto' : 'pointer-events-none'} group rounded-2xl`}
                    onClick={() => {
                      if (isClickable) onSelectMovie(item);
                    }}
                  >
                    <div className="w-full h-full rounded-2xl overflow-hidden bg-[#0b1222] border border-white/15 group-hover:border-cyan-400/45 shadow-[0_18px_36px_-12px_rgba(0,0,0,0.85)] transition-colors duration-300 relative">
                      <DeckPosterImage src={item.poster} title={item.title} />

                      {/* Bottom readability gradient */}
                      <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/95 via-black/65 to-transparent pointer-events-none" />

                      {/* Top badges */}
                      <div className="absolute top-2 left-2 right-2 flex items-center justify-between gap-1 pointer-events-none">
                        {item.isUploaded ? (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-emerald-500/90 text-[8px] font-extrabold text-black uppercase tracking-wide shadow">
                            <Play className="w-2 h-2 fill-current" /> Uploaded
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-black/80 border border-amber-500/30 text-[9px] font-bold text-amber-400">
                            <Star className="w-2.5 h-2.5 fill-current" /> {item.rating}
                          </span>
                        )}
                        {item.isUploaded && (
                          <span className="px-1.5 py-0.5 rounded bg-black/75 text-[9px] font-bold text-amber-300">
                            ★ {item.rating}
                          </span>
                        )}
                      </div>

                      {/* Poster title */}
                      <div className="absolute inset-x-0 bottom-0 p-2.5 pointer-events-none">
                        <p className="text-[11.5px] font-bold text-white leading-tight line-clamp-2 drop-shadow">{item.title}</p>
                        <p className="text-[9.5px] text-white/60 mt-0.5">
                          {item.year || (item.mediaType === 'series' ? 'Series' : 'Movie')}{item.genre ? ` · ${item.genre.split(',')[0]}` : ''}
                        </p>
                      </div>

                      {/* Hover play cue on top card */}
                      {pos === 0 && (
                        <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center pointer-events-none">
                          <div className="w-12 h-12 rounded-full bg-cyan-500 text-black flex items-center justify-center shadow-xl shadow-cyan-500/40 scale-90 group-hover:scale-100 transition-transform">
                            <Play className="w-5 h-5 fill-current ml-0.5" />
                          </div>
                        </div>
                      )}
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        )}
      </div>

      {/* Current Top Movie Info */}
      <div className="relative mt-4 min-h-[44px]">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={topMovie ? topMovie.key : 'empty'}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.22 }}
            className="text-center px-1"
          >
            {topMovie ? (
              <>
                <h3 className="text-sm sm:text-[15px] font-bold text-white tracking-tight line-clamp-1">
                  {topMovie.title}
                </h3>
                <div className="mt-1 flex items-center justify-center gap-2 text-[11px] text-white/50">
                  {topMovie.year && <span>{topMovie.year}</span>}
                  {topMovie.year && <span className="text-white/20">•</span>}
                  <span className="inline-flex items-center gap-0.5 text-amber-300/90">
                    <Star className="w-2.5 h-2.5 fill-current" /> {topMovie.rating}
                  </span>
                  <span className="text-white/20">•</span>
                  <span className={topMovie.isUploaded ? 'text-emerald-300 font-medium' : ''}>
                    {topMovie.isUploaded ? 'Ready to stream & download' : 'Tap poster to view'}
                  </span>
                </div>
              </>
            ) : (
              <p className="text-xs text-white/50">Movies, series &amp; watch parties</p>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Manual Shuffle Controls + 5s Progress */}
      {!isLoading && pool.length > 1 && (
        <div className="relative mt-3.5 flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => triggerAdvance(-1)}
            aria-label="Previous movie"
            className="w-7 h-7 rounded-full bg-white/[0.05] hover:bg-white/15 text-white/60 hover:text-white flex items-center justify-center transition-colors shrink-0 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <div className="flex-1 h-1 rounded-full bg-white/[0.08] overflow-hidden">
            {pool.length > 1 && (
              <div
                key={progressCycle}
                className="h-full w-full origin-left rounded-full bg-gradient-to-r from-cyan-400 to-sky-400"
                style={{
                  animation: `auraDeckProgress ${AUTO_INTERVAL_MS}ms linear forwards`,
                  animationPlayState: isPaused ? 'paused' : 'running',
                }}
              />
            )}
          </div>

          <button
            type="button"
            onClick={() => triggerAdvance(1)}
            aria-label="Shuffle to next movie"
            className="w-7 h-7 rounded-full bg-white/[0.05] hover:bg-white/15 text-white/60 hover:text-white flex items-center justify-center transition-colors shrink-0 cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Browse CTA */}
      <button
        type="button"
        onClick={onBrowseMovies}
        className="relative mt-4 w-full h-11 rounded-xl bg-white hover:bg-white/90 active:scale-[0.99] text-slate-950 text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-lg shadow-black/20"
      >
        <Film className="w-3.5 h-3.5" />
        <span>Browse All Movies</span>
        <ArrowRight className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};

export default FeaturedMovieDeck;
