import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  Zap,
  Shield,
  Tv,
  Wallet,
  Gift,
  ArrowRight,
  ArrowUpRight,
  Music,
  Film,
  Gamepad2,
  Link2,
  Download,
  Clipboard,
  Layers,
  History,
  Users,
  Popcorn,
  Clock,
  Star,
  Truck,
  ShieldCheck,
  ShoppingBag,
  Store,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import type { ViewType, Product, Vendor } from '../types';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { db, getProducts, getVendors } from '../lib/firebase';
import Footer from '../components/Footer';
import FeaturedMovieDeck, { type FeaturedMovie } from '../components/FeaturedMovieDeck';

interface HomeProps {
  onNavigate: (view: ViewType) => void;
}

const ROTATING_WORDS = ['movies.', 'videos.', 'music.', 'memories.'];

const CRAVE_CATEGORIES = [
  { label: 'Popcorn & Combos', value: 'Popcorn & Cinema Combos', icon: '🍿' },
  { label: 'Small Chops', value: 'Snacks & Small Chops', icon: '🥟' },
  { label: 'Grills & Suya', value: 'Grills, BBQ & Suya', icon: '🍗' },
  { label: 'Drinks & Mocktails', value: 'Chilled Drinks & Mocktails', icon: '🍹' },
  { label: 'Bakery & Pastries', value: 'Pastries & Bakery', icon: '🥐' },
  { label: 'Desserts', value: 'Desserts & Ice Cream', icon: '🍨' },
];

type StoreDeepLinkTarget = {
  type: 'product' | 'vendor' | 'category' | 'search';
  id?: string;
  category?: string;
  query?: string;
};

const CraveImage: React.FC<{ src: string; alt: string; className?: string; iconClassName?: string }> = ({ src, alt, className, iconClassName }) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => { setFailed(false); }, [src]);

  if (!src || failed) {
    return (
      <div className={`flex items-center justify-center bg-amber-500/10 text-amber-500/60 ${className || ''}`}>
        <Popcorn className={iconClassName || 'w-8 h-8'} />
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};

const Home: React.FC<HomeProps> = ({ onNavigate }) => {
  const { user, isAuthenticated, openAuthModal } = useAuth();
  const [partners, setPartners] = useState<any[]>([]);
  const [wordIndex, setWordIndex] = useState(0);
  const [quickUrl, setQuickUrl] = useState('');
  const [quickMode, setQuickMode] = useState<'video' | 'music'>('video');
  const [storeProducts, setStoreProducts] = useState<Product[]>([]);
  const [storeVendors, setStoreVendors] = useState<Vendor[]>([]);
  const [storeLoading, setStoreLoading] = useState(true);

  useEffect(() => {
    const timer = setInterval(() => {
      setWordIndex(prev => (prev + 1) % ROTATING_WORDS.length);
    }, 2800);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [prodsRes, vendorsRes] = await Promise.allSettled([getProducts(), getVendors()]);
      if (cancelled) return;
      if (prodsRes.status === 'fulfilled') setStoreProducts(prodsRes.value || []);
      if (vendorsRes.status === 'fulfilled') setStoreVendors(vendorsRes.value || []);
      setStoreLoading(false);
    })();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    const fetchPartners = async () => {
      try {
        const partnersRef = collection(db, 'partners');
        const q = query(partnersRef, where('active', '==', true));
        const querySnapshot = await getDocs(q);
        const partnerData = querySnapshot.docs.map(doc => ({ ...doc.data(), id: doc.id }));
        setPartners(partnerData);
      } catch (err) {
        console.error('Error fetching partners:', err);
      }
    };
    fetchPartners();
  }, []);

  const handleQuickUrlChange = (value: string) => {
    setQuickUrl(value);
    if (/spotify\.com|music\.apple\.com|deezer\.com|soundcloud\.com/i.test(value)) {
      setQuickMode('music');
    } else if (value.trim()) {
      setQuickMode('video');
    }
  };

  const handleQuickSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    const link = quickUrl.trim();
    if (!link) {
      onNavigate(quickMode);
      return;
    }
    try {
      sessionStorage.setItem('aura_quick_link', JSON.stringify({ url: link, target: quickMode }));
    } catch {}
    onNavigate(quickMode);
    setTimeout(() => {
      window.dispatchEvent(new CustomEvent('aura_quick_link', { detail: { url: link, target: quickMode } }));
    }, 60);
    setQuickUrl('');
  };

  const handleClipboardPaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) handleQuickUrlChange(text.trim());
    } catch {
      // Clipboard permission not granted — user can paste manually
    }
  };

  // Open a featured movie's detail page on the Movies tab (works for fresh mount and keep-alive)
  const handleFeaturedMovieSelect = (movie: FeaturedMovie) => {
    const payload = {
      requestId: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      id: movie.id,
      title: movie.title,
      thumbnail: movie.poster,
      year: movie.year,
      rating: movie.rating,
      description: movie.description,
      mediaType: movie.mediaType,
      genres: movie.genre ? movie.genre.split(',').map(s => s.trim()).filter(Boolean) : [],
      auraLibraryId: movie.auraLibraryId || '',
      video_url: movie.videoUrl || '',
      detailPath: movie.detailPath || '',
      source: movie.isUploaded ? 'aura_library' : 'recent',
    };
    try {
      sessionStorage.setItem('aura_pending_open_movie', JSON.stringify(payload));
    } catch {}
    onNavigate('movie');
    setTimeout(() => {
      window.dispatchEvent(new CustomEvent('aura_open_movie', { detail: payload }));
    }, 80);
  };

  const firstName = user?.displayName ? user.displayName.split(' ')[0] : null;

  // Open Crave Aura store (root, or a specific product / brand / category)
  const handleOpenStore = (target?: StoreDeepLinkTarget) => {
    if (target) {
      const payload = {
        ...target,
        requestId: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      };
      try {
        sessionStorage.removeItem('aura_initial_vendor_store');
        sessionStorage.setItem('aura_pending_store_target', JSON.stringify(payload));
      } catch {}
      onNavigate('snacks');
      setTimeout(() => {
        window.dispatchEvent(new CustomEvent('aura_open_store_target', { detail: payload }));
      }, 120);
      return;
    }

    try {
      sessionStorage.removeItem('aura_initial_vendor_store');
      sessionStorage.removeItem('aura_pending_store_target');
    } catch {}
    onNavigate('snacks');
  };

  // In-stock items with images, featured and best sellers first
  const topStoreProducts = React.useMemo(() => {
    const inStock = storeProducts.filter(p => {
      const available = p.inStock ?? (p.available !== false && p.stockStatus !== 'out_of_stock');
      return available && Boolean(p.image && String(p.image).trim()) && Number(p.price) > 0;
    });
    const scored = inStock.map((p, idx) => ({
      p,
      idx,
      score: (p.isFeatured ? 4 : 0) + (p.isBestSeller ? 3 : 0) + (p.isNewArrival ? 1 : 0) + (p.slashPrice && p.slashPrice > p.price ? 1 : 0),
    }));
    scored.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      const salesDiff = (b.p.salesCount || 0) - (a.p.salesCount || 0);
      if (salesDiff !== 0) return salesDiff;
      return a.idx - b.idx;
    });
    return scored.slice(0, 4).map(s => s.p);
  }, [storeProducts]);

  const topStoreVendors = React.useMemo(() => {
    return storeVendors
      .filter(v => Boolean(v.name && String(v.name).trim()))
      .map(v => ({
        vendor: v,
        count: storeProducts.filter(p => p.vendorId === v.id).length,
      }))
      .sort((a, b) => {
        const imgA = (a.vendor.logo || a.vendor.flyer) ? 1 : 0;
        const imgB = (b.vendor.logo || b.vendor.flyer) ? 1 : 0;
        if (imgB !== imgA) return imgB - imgA;
        return b.count - a.count;
      })
      .slice(0, 4);
  }, [storeVendors, storeProducts]);

  // Order matters: Movies FIRST, then Video Downloader
  const features: Array<{
    id: ViewType;
    title: string;
    desc: string;
    icon: React.ElementType;
    tags: string[];
    featured?: boolean;
    iconBox: string;
    glow: string;
    accentText: string;
  }> = [
    {
      id: 'movie',
      title: 'Movies & Series',
      desc: 'Browse a massive catalog of blockbusters and series. Watch solo, host a free live room with friends, or download straight to your device.',
      icon: Film,
      tags: ['Watch Solo', 'Watch with Friends', 'Direct Download'],
      featured: true,
      iconBox: 'bg-cyan-500/10 text-cyan-400 border-cyan-500/20',
      glow: 'from-cyan-500/[0.12] via-sky-500/[0.04] to-transparent',
      accentText: 'text-cyan-400',
    },
    {
      id: 'video',
      title: 'Video Downloader',
      desc: 'Save videos from TikTok, YouTube, Instagram, Facebook, X and 100+ platforms in crisp 4K or 1080p.',
      icon: Download,
      tags: ['Up to 4K', 'MP4 & HD', '100+ Sites'],
      iconBox: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
      glow: 'from-blue-500/[0.1] to-transparent',
      accentText: 'text-blue-400',
    },
    {
      id: 'music',
      title: 'Music Downloader',
      desc: 'Extract high-bitrate MP3 or lossless audio from videos, Spotify, Apple Music and more.',
      icon: Music,
      tags: ['MP3 320kbps', 'FLAC', 'Playlists'],
      iconBox: 'bg-fuchsia-500/10 text-fuchsia-400 border-fuchsia-500/20',
      glow: 'from-fuchsia-500/[0.1] to-transparent',
      accentText: 'text-fuchsia-400',
    },
    {
      id: 'cinema',
      title: 'Virtual Cinema',
      desc: 'Host live watch parties with perfectly synced playback, real-time chat, voice and camera rooms.',
      icon: Tv,
      tags: ['Live Sync', 'Free Rooms', 'Group Voice'],
      iconBox: 'bg-rose-500/10 text-rose-400 border-rose-500/20',
      glow: 'from-rose-500/[0.1] to-transparent',
      accentText: 'text-rose-400',
    },
    {
      id: 'games',
      title: 'Split or Steal',
      desc: 'Enter the live arena, test your instincts and compete with other players for real cash prizes.',
      icon: Gamepad2,
      tags: ['Live Arena', 'Cash Prizes'],
      iconBox: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
      glow: 'from-amber-500/[0.1] to-transparent',
      accentText: 'text-amber-400',
    },
    {
      id: 'wallet',
      title: 'Wallet & Rewards',
      desc: 'Manage your balance securely with Paystack, buy tickets, withdraw earnings and track bonuses.',
      icon: Wallet,
      tags: ['Paystack Secured', 'Instant Payout'],
      iconBox: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
      glow: 'from-emerald-500/[0.1] to-transparent',
      accentText: 'text-emerald-400',
    },
  ];

  const quickTools = [
    {
      id: 'bulk' as ViewType,
      title: 'Bulk Downloader',
      desc: 'Save entire playlists and dozens of links at once.',
      icon: Layers,
      color: 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20',
    },
    {
      id: 'referral' as ViewType,
      title: 'Refer & Earn',
      desc: 'Invite friends and earn rewards on every signup.',
      icon: Gift,
      color: 'bg-orange-500/10 text-orange-400 border-orange-500/20',
    },
    {
      id: 'history' as ViewType,
      title: 'Download History',
      desc: 'Revisit and re-download files you saved earlier.',
      icon: History,
      color: 'bg-sky-500/10 text-sky-400 border-sky-500/20',
    },
  ];

  return (
    <div className="space-y-10 sm:space-y-14 pb-24 max-w-7xl mx-auto px-3 sm:px-6 pt-2 sm:pt-4">

      {/* HERO + QUICK LINK BAR */}
      <section className="relative rounded-[28px] sm:rounded-[32px] border border-slate-200/80 dark:border-white/[0.08] bg-white dark:bg-[#0a0f1c] overflow-hidden shadow-sm">
        {/* Static ambient gradients — no heavy animated blur */}
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_70%_80%_at_0%_0%,rgba(6,182,212,0.10),transparent_65%),radial-gradient(ellipse_60%_70%_at_100%_100%,rgba(139,92,246,0.09),transparent_65%)]" />
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyan-400/30 to-transparent" />

        <div className="relative p-5 sm:p-8 lg:p-12">
          <div className="grid lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            {/* Left: Copy + Quick Link Downloader */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45 }}
              className="lg:col-span-7 space-y-6"
            >
              <p className="text-xs sm:text-sm font-medium text-slate-500 dark:text-white/55">
                {isAuthenticated && firstName ? `Welcome back, ${firstName}` : 'All-in-one media & cinema hub'}
              </p>

              <div className="space-y-3.5">
                <h1 className="text-[34px] sm:text-5xl lg:text-[56px] font-bold tracking-[-0.04em] leading-[1.05] text-slate-900 dark:text-white">
                  Download &amp; stream
                  <br />
                  <span className="relative inline-grid overflow-hidden align-bottom text-cyan-500 dark:text-cyan-400 pb-1">
                    {ROTATING_WORDS.map((word, i) => (
                      <span
                        key={word}
                        aria-hidden={i !== wordIndex}
                        className={`col-start-1 row-start-1 transition-all duration-500 ease-out ${
                          i === wordIndex
                            ? 'opacity-100 translate-y-0'
                            : 'opacity-0 translate-y-full pointer-events-none'
                        }`}
                      >
                        {word}
                      </span>
                    ))}
                  </span>
                </h1>
                <p className="text-sm sm:text-[15px] text-slate-600 dark:text-white/55 leading-relaxed max-w-xl">
                  Paste a link to save it instantly, discover movies and series, or start a free watch party with friends, all in one place.
                </p>
              </div>

              {/* Quick Link Bar */}
              <form onSubmit={handleQuickSubmit} className="space-y-2.5 max-w-xl">
                <div className="p-1.5 sm:p-2 rounded-2xl bg-slate-100/90 dark:bg-white/[0.04] border border-slate-200 dark:border-white/10 focus-within:border-cyan-500/50 dark:focus-within:border-cyan-400/40 focus-within:bg-white dark:focus-within:bg-white/[0.06] transition-all shadow-sm">
                  {/* Mode switch */}
                  <div className="flex items-center justify-between px-1.5 pt-1 pb-2">
                    <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-slate-200/60 dark:bg-black/25">
                      <button
                        type="button"
                        onClick={() => setQuickMode('video')}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                          quickMode === 'video'
                            ? 'bg-white dark:bg-white/10 text-slate-900 dark:text-white shadow-sm'
                            : 'text-slate-500 dark:text-white/45 hover:text-slate-700 dark:hover:text-white/70'
                        }`}
                      >
                        <Film className="w-3 h-3" /> Video
                      </button>
                      <button
                        type="button"
                        onClick={() => setQuickMode('music')}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                          quickMode === 'music'
                            ? 'bg-white dark:bg-white/10 text-slate-900 dark:text-white shadow-sm'
                            : 'text-slate-500 dark:text-white/45 hover:text-slate-700 dark:hover:text-white/70'
                        }`}
                      >
                        <Music className="w-3 h-3" /> MP3 Audio
                      </button>
                    </div>
                    <span className="hidden sm:inline text-[10px] font-medium text-slate-400 dark:text-white/30 pr-1">No watermark · HD quality</span>
                  </div>

                  {/* Input row */}
                  <div className="flex items-center gap-2 bg-white dark:bg-[#0d1324] rounded-xl border border-slate-200/80 dark:border-white/[0.06] p-1.5 pl-3">
                    <Link2 className="w-4 h-4 text-slate-400 dark:text-white/35 shrink-0" />
                    <input
                      type="url"
                      value={quickUrl}
                      onChange={(e) => handleQuickUrlChange(e.target.value)}
                      placeholder={quickMode === 'music' ? 'Paste Spotify, Apple Music or video link…' : 'Paste TikTok, YouTube, Instagram link…'}
                      className="flex-1 min-w-0 bg-transparent text-[13px] text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-white/30 outline-none h-9"
                      aria-label="Paste media link"
                    />
                    {quickUrl && (
                      <button
                        type="button"
                        onClick={() => setQuickUrl('')}
                        className="text-[11px] font-medium text-slate-400 hover:text-slate-600 dark:text-white/40 dark:hover:text-white px-1.5 cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleClipboardPaste}
                      title="Paste from clipboard"
                      className="h-9 w-9 rounded-lg bg-slate-100 dark:bg-white/[0.05] hover:bg-slate-200 dark:hover:bg-white/10 text-slate-600 dark:text-white/65 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
                    >
                      <Clipboard className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="submit"
                      className="h-9 px-4 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-950 hover:opacity-90 active:scale-[0.98] text-xs font-bold flex items-center gap-1.5 transition-all shrink-0 cursor-pointer"
                    >
                      <span>{quickUrl.trim() ? 'Go' : 'Open'}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-1 text-[11px] text-slate-500 dark:text-white/35">
                  <span className="font-medium text-slate-600 dark:text-white/45">Works with:</span>
                  <span>TikTok</span>
                  <span className="text-white/15">·</span>
                  <span>YouTube</span>
                  <span className="text-white/15">·</span>
                  <span>Instagram</span>
                  <span className="text-white/15">·</span>
                  <span>Spotify</span>
                  <span className="text-white/15">·</span>
                  <span>Facebook</span>
                  <span className="text-white/15">·</span>
                  <span>+100 more</span>
                </div>
              </form>
            </motion.div>

            {/* Right: Live Shuffling Movie Deck (uploaded movies first, recent posters fallback) */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.08 }}
              className="lg:col-span-5"
            >
              <FeaturedMovieDeck
                onSelectMovie={handleFeaturedMovieSelect}
                onBrowseMovies={() => onNavigate('movie')}
              />
            </motion.div>
          </div>

          {/* Bottom stat strip — readable, quiet */}
          <div className="relative mt-8 pt-6 border-t border-slate-200/80 dark:border-white/[0.06] grid grid-cols-3 sm:grid-cols-4 gap-4">
            {[
              { value: '100+', label: 'Supported platforms' },
              { value: '4K UHD', label: 'Video resolution' },
              { value: '320kbps', label: 'MP3 bitrate' },
              { value: 'Free', label: 'Public cinema rooms', hideMobile: true },
            ].map(stat => (
              <div key={stat.label} className={stat.hideMobile ? 'hidden sm:block' : ''}>
                <p className="text-base sm:text-xl font-bold text-slate-900 dark:text-white tracking-tight">{stat.value}</p>
                <p className="text-[11px] text-slate-500 dark:text-white/40 mt-0.5">{stat.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* EXPLORE — MOVIES FIRST, THEN VIDEO DOWNLOADER */}
      <section className="space-y-5 sm:space-y-6">
        <div className="flex items-end justify-between gap-4 px-1">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">Everything you can do</h2>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-white/45 mt-1">Pick a tool or jump straight into a movie.</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
          {features.map((feature, idx) => {
            const Icon = feature.icon;
            return (
              <motion.div
                key={feature.id}
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-30px' }}
                transition={{ duration: 0.35, delay: (idx % 3) * 0.05 }}
                onClick={() => onNavigate(feature.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => e.key === 'Enter' && onNavigate(feature.id)}
                className={`group relative rounded-3xl p-5 sm:p-6 cursor-pointer overflow-hidden bg-white dark:bg-[#0d1322] border transition-all duration-300 select-none ${
                  feature.featured
                    ? 'sm:col-span-2 lg:col-span-1 border-cyan-500/30 hover:border-cyan-400/60 shadow-[0_0_40px_-16px_rgba(6,182,212,0.35)]'
                    : 'border-slate-200/80 dark:border-white/[0.07] hover:border-slate-300 dark:hover:border-white/[0.16] hover:-translate-y-0.5'
                }`}
              >
                {/* Subtle hover wash */}
                <div className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${feature.glow} opacity-0 group-hover:opacity-100 transition-opacity duration-300`} />

                <div className="relative flex flex-col h-full">
                  <div className="flex items-start justify-between">
                    <div className={`w-11 h-11 rounded-2xl border flex items-center justify-center ${feature.iconBox}`}>
                      <Icon className="w-5 h-5" strokeWidth={2} />
                    </div>
                    <div className="flex items-center gap-2">
                      {feature.featured && (
                        <span className="px-2 py-0.5 rounded-full bg-cyan-500/10 text-cyan-400 text-[10px] font-semibold">Popular</span>
                      )}
                      <ArrowUpRight className="w-4 h-4 text-slate-300 dark:text-white/25 group-hover:text-slate-700 dark:group-hover:text-white group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all" />
                    </div>
                  </div>

                  <div className="mt-4 flex-1">
                    <h3 className="text-[16px] font-semibold text-slate-900 dark:text-white tracking-tight">{feature.title}</h3>
                    <p className="text-xs sm:text-[13px] text-slate-500 dark:text-white/45 leading-relaxed mt-1.5">
                      {feature.desc}
                    </p>
                  </div>

                  <div className="mt-5 flex flex-wrap items-center gap-1.5">
                    {feature.tags.map(tag => (
                      <span
                        key={tag}
                        className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/[0.05] text-[10px] font-medium text-slate-600 dark:text-white/50"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* CRAVE AURA STORE */}
      <section className="relative rounded-[28px] sm:rounded-[32px] border border-amber-500/20 dark:border-amber-500/15 bg-gradient-to-br from-amber-50/90 via-white to-orange-50/60 dark:from-[#17121d] dark:via-[#101421] dark:to-[#0d1322] p-5 sm:p-7 lg:p-8 overflow-hidden">
        <div className="pointer-events-none absolute -top-24 -right-20 w-64 h-64 rounded-full bg-amber-400/15 blur-3xl" />

        <div className="relative flex flex-col lg:flex-row lg:items-end justify-between gap-5">
          <div className="space-y-2.5 max-w-xl">
            <div className="inline-flex items-center gap-1.5 text-amber-600 dark:text-amber-400 text-xs font-bold uppercase tracking-wider">
              <Popcorn className="w-4 h-4" />
              <span>Crave Aura Store</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              Movie night cravings, delivered.
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-white/50 leading-relaxed">
              Fresh popcorn, chilled drinks, grills and small chops from food brands on StreamAura. Order straight to your location or into your watch party.
            </p>
          </div>

          <button
            type="button"
            onClick={() => handleOpenStore()}
            className="self-start lg:self-auto h-11 px-5 rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-slate-950 text-xs font-bold flex items-center gap-2 transition-all shadow-lg shadow-amber-500/20 cursor-pointer shrink-0"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>Open Crave Aura</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Category shortcuts */}
        <div className="relative mt-6 flex items-center gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden pb-1">
          {CRAVE_CATEGORIES.map(cat => (
            <button
              key={cat.value}
              type="button"
              onClick={() => handleOpenStore({ type: 'category', category: cat.value })}
              className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/85 dark:bg-white/[0.04] hover:bg-white dark:hover:bg-white/[0.09] border border-slate-200/80 dark:border-white/10 text-xs font-semibold text-slate-700 dark:text-white/75 transition-colors cursor-pointer"
            >
              <span>{cat.icon}</span>
              <span>{cat.label}</span>
            </button>
          ))}
        </div>

        {/* Live menu items or category showcase */}
        {storeLoading ? (
          <div className="relative mt-5 grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            {[0, 1, 2, 3].map(i => (
              <div key={i} className="rounded-2xl bg-white/60 dark:bg-white/[0.03] border border-slate-200/60 dark:border-white/[0.06] p-2.5 animate-pulse">
                <div className="aspect-square rounded-xl bg-slate-200/70 dark:bg-white/[0.05]" />
                <div className="h-3.5 w-3/4 rounded bg-slate-200/80 dark:bg-white/[0.06] mt-3" />
                <div className="h-3 w-1/2 rounded bg-slate-200/80 dark:bg-white/[0.06] mt-2 mb-1" />
              </div>
            ))}
          </div>
        ) : topStoreProducts.length > 0 ? (
          <div className="relative mt-5 grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            {topStoreProducts.map(item => {
              const vendorName = storeVendors.find(v => v.id === item.vendorId)?.name;
              const hasDiscount = Boolean(item.slashPrice && item.slashPrice > item.price);
              const discountPct = hasDiscount
                ? Math.round((((item.slashPrice as number) - item.price) / (item.slashPrice as number)) * 100)
                : 0;
              return (
                <div
                  key={item.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => handleOpenStore({ type: 'product', id: item.id })}
                  onKeyDown={(e) => e.key === 'Enter' && handleOpenStore({ type: 'product', id: item.id })}
                  className="group rounded-2xl bg-white dark:bg-white/[0.035] border border-slate-200/80 dark:border-white/[0.08] hover:border-amber-400/50 dark:hover:border-amber-400/35 p-2.5 sm:p-3 cursor-pointer transition-all hover:-translate-y-0.5 shadow-sm"
                >
                  <div className="relative aspect-square rounded-xl overflow-hidden bg-slate-100 dark:bg-black/30">
                    <CraveImage
                      src={item.image}
                      alt={item.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    {hasDiscount && (
                      <span className="absolute top-2 left-2 px-1.5 py-0.5 rounded-md bg-amber-500 text-slate-950 text-[10px] font-bold">
                        -{discountPct}%
                      </span>
                    )}
                    {(item.isBestSeller || item.isFeatured) && (
                      <span className="absolute bottom-2 left-2 px-1.5 py-0.5 rounded-md bg-black/75 text-amber-300 text-[9px] font-semibold">
                        {item.isBestSeller ? 'Best Seller' : 'Featured'}
                      </span>
                    )}
                  </div>
                  <div className="mt-2.5 px-0.5">
                    <p className="text-xs sm:text-[13px] font-semibold text-slate-900 dark:text-white line-clamp-1">{item.name}</p>
                    <p className="text-[11px] text-slate-500 dark:text-white/40 line-clamp-1 mt-0.5">
                      {vendorName || item.category || 'Crave Aura'}
                    </p>
                    <div className="mt-2 flex items-center justify-between gap-1.5">
                      <div className="min-w-0">
                        <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-amber-300">
                          ₦{Number(item.price).toLocaleString()}
                        </span>
                        {hasDiscount && (
                          <span className="ml-1.5 text-[10px] text-slate-400 dark:text-white/30 line-through">
                            ₦{Number(item.slashPrice).toLocaleString()}
                          </span>
                        )}
                      </div>
                      {(item.deliveryTime || '') && (
                        <span className="hidden sm:inline-flex items-center gap-0.5 text-[10px] text-slate-500 dark:text-white/40 shrink-0">
                          <Clock className="w-2.5 h-2.5" /> {item.deliveryTime}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="relative mt-5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {CRAVE_CATEGORIES.map(cat => (
              <button
                key={`tile-${cat.value}`}
                type="button"
                onClick={() => handleOpenStore({ type: 'category', category: cat.value })}
                className="group rounded-2xl bg-white/85 dark:bg-white/[0.035] hover:bg-white dark:hover:bg-white/[0.06] border border-slate-200/80 dark:border-white/[0.08] hover:border-amber-400/45 p-4 text-left transition-all cursor-pointer"
              >
                <span className="text-2xl">{cat.icon}</span>
                <p className="mt-2.5 text-xs font-semibold text-slate-900 dark:text-white leading-snug">{cat.label}</p>
                <p className="mt-1 inline-flex items-center gap-1 text-[10px] font-medium text-amber-600 dark:text-amber-400">
                  Order now <ArrowRight className="w-2.5 h-2.5 group-hover:translate-x-0.5 transition-transform" />
                </p>
              </button>
            ))}
          </div>
        )}

        {/* Brand stores */}
        {topStoreVendors.length > 0 && (
          <div className="relative mt-6 pt-5 border-t border-amber-500/10 dark:border-white/[0.06]">
            <div className="flex items-center justify-between mb-3">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-white/40">Popular brand stores</p>
              <span className="inline-flex items-center gap-1 text-[11px] text-amber-600 dark:text-amber-400 font-medium">
                <Star className="w-3 h-3 fill-current" /> Freshly prepared on order
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {topStoreVendors.map(({ vendor, count }) => (
                <div
                  key={vendor.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => handleOpenStore({ type: 'vendor', id: vendor.id })}
                  onKeyDown={(e) => e.key === 'Enter' && handleOpenStore({ type: 'vendor', id: vendor.id })}
                  className="group flex items-center gap-3 p-3 rounded-2xl bg-white/85 dark:bg-white/[0.035] border border-slate-200/80 dark:border-white/[0.08] hover:border-amber-400/45 transition-all cursor-pointer"
                >
                  <CraveImage
                    src={vendor.logo || vendor.flyer || vendor.banner || ''}
                    alt={vendor.name}
                    className="w-11 h-11 rounded-xl object-cover shrink-0 border border-slate-200/60 dark:border-white/10"
                    iconClassName="w-5 h-5"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">{vendor.name}</p>
                    <p className="text-[11px] text-slate-500 dark:text-white/40 truncate mt-0.5">
                      {count > 0 ? `${count} ${count === 1 ? 'item' : 'items'}` : (vendor.category || 'Brand store')}
                      {vendor.deliveryTime ? ` · ${vendor.deliveryTime}` : ''}
                    </p>
                  </div>
                  <ArrowUpRight className="w-4 h-4 text-slate-400 dark:text-white/25 group-hover:text-amber-500 shrink-0" />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Perks row */}
        <div className="relative mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 text-[11px] font-medium text-slate-600 dark:text-white/50">
          <span className="inline-flex items-center gap-1.5">
            <Truck className="w-3.5 h-3.5 text-amber-500" /> Fast delivery to your location
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Tv className="w-3.5 h-3.5 text-amber-500" /> Order straight into cinema rooms
          </span>
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-amber-500" /> Secured wallet &amp; card payments
          </span>
          {topStoreVendors.length === 0 && (
            <button
              type="button"
              onClick={() => handleOpenStore()}
              className="inline-flex items-center gap-1.5 text-amber-600 dark:text-amber-400 font-semibold hover:underline cursor-pointer"
            >
              <Store className="w-3.5 h-3.5" /> Explore all Crave Aura stores
            </button>
          )}
        </div>
      </section>

      {/* QUICK TOOLS & REWARDS */}
      <section className="space-y-4">
        <div className="px-1">
          <h2 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-white">Tools &amp; rewards</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {quickTools.map(tool => {
            const Icon = tool.icon;
            return (
              <div
                key={tool.id}
                onClick={() => onNavigate(tool.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => e.key === 'Enter' && onNavigate(tool.id)}
                className="group flex items-center gap-3.5 p-4 rounded-2xl bg-white dark:bg-[#0d1322] border border-slate-200/80 dark:border-white/[0.07] hover:border-slate-300 dark:hover:border-white/15 transition-all cursor-pointer"
              >
                <div className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${tool.color}`}>
                  <Icon className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <h4 className="text-sm font-semibold text-slate-900 dark:text-white">{tool.title}</h4>
                  <p className="text-xs text-slate-500 dark:text-white/40 mt-0.5 leading-snug">{tool.desc}</p>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-300 dark:text-white/25 group-hover:text-slate-700 dark:group-hover:text-white group-hover:translate-x-0.5 transition-all shrink-0" />
              </div>
            );
          })}
        </div>
      </section>

      {/* SLIM TRUST STRIP (replaces bulky mission/vision block) */}
      <section className="rounded-2xl bg-slate-100/70 dark:bg-white/[0.02] border border-slate-200/70 dark:border-white/[0.05] px-4 py-4 sm:px-6">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-6">
          {[
            { icon: Shield, text: 'Private downloads, no link tracking' },
            { icon: Zap, text: 'High-speed direct extraction servers' },
            { icon: Users, text: 'Synced watch parties with friends' },
          ].map(item => {
            const Icon = item.icon;
            return (
              <div key={item.text} className="flex items-center gap-2.5 text-xs font-medium text-slate-600 dark:text-white/60">
                <Icon className="w-4 h-4 text-cyan-500 dark:text-cyan-400 shrink-0" />
                <span>{item.text}</span>
              </div>
            );
          })}
        </div>
      </section>

      {/* PARTNERS */}
      {partners.length > 0 ? (
        <section className="py-4">
          <p className="text-center text-[11px] font-medium uppercase tracking-[0.2em] text-slate-400 dark:text-white/35 mb-6">Trusted infrastructure</p>
          <div className="flex flex-wrap items-center justify-center gap-8 md:gap-14">
            {partners.map((partner, idx) => (
              <div key={partner.id || `partner-${idx}`} className="flex items-center gap-2.5 opacity-75 hover:opacity-100 transition-opacity">
                {partner.logo && <img src={partner.logo} alt={partner.name || 'Partner'} className="h-7 md:h-9 object-contain" loading="lazy" />}
                <span className="text-xs font-semibold text-slate-600 dark:text-white/60">{partner.name}</span>
              </div>
            ))}
          </div>
        </section>
      ) : (
        <section className="py-3 border-y border-slate-200/60 dark:border-white/[0.04]">
          <div className="flex flex-wrap items-center justify-center gap-x-10 gap-y-4 py-2 opacity-60 hover:opacity-90 transition-opacity">
            <div className="flex items-center gap-2">
              <img src="/icons/Cloudflare_Logo.png" className="h-5 w-auto" alt="Cloudflare" loading="lazy" />
              <span className="font-semibold text-sm text-slate-700 dark:text-white/80">Cloudflare</span>
            </div>
            <div className="flex items-center gap-2">
              <img src="/icons/agora logo.png" className="h-5 w-auto" alt="Agora" loading="lazy" />
            </div>
            <div className="flex items-center gap-2">
              <img src="/icons/tmdb.svg" className="h-4 w-auto" alt="TMDB" loading="lazy" />
              <span className="font-semibold text-sm text-slate-700 dark:text-white/80">TMDB</span>
            </div>
            <div className="flex items-center gap-2">
              <img src="/icons/transactpay logo 1.png" className="h-5 w-auto object-contain" alt="TransactPay" loading="lazy" />
              <span className="font-semibold text-sm text-slate-700 dark:text-white/80">TransactPay</span>
            </div>
          </div>
        </section>
      )}

      {/* CLEAN BOTTOM CTA — only show account CTA when logged out */}
      {!isAuthenticated && (
        <section className="relative rounded-[28px] bg-gradient-to-br from-cyan-500/10 via-sky-500/[0.04] to-purple-500/10 dark:from-cyan-500/[0.12] dark:via-[#0b1224] dark:to-purple-500/[0.1] border border-cyan-500/20 dark:border-white/10 p-6 sm:p-10 overflow-hidden">
          <div className="relative flex flex-col sm:flex-row items-center justify-between gap-6 text-center sm:text-left">
            <div className="space-y-2 max-w-xl">
              <h3 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">Make StreamAura yours</h3>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-white/50 leading-relaxed">
                Create a free account to sync watch parties, track your downloads, join games and earn rewards.
              </p>
            </div>
            <div className="flex items-center gap-2.5 w-full sm:w-auto shrink-0">
              <button
                onClick={() => openAuthModal('login')}
                className="flex-1 sm:flex-none h-11 px-5 rounded-xl border border-slate-300 dark:border-white/15 text-slate-700 dark:text-white text-xs font-semibold hover:bg-slate-100 dark:hover:bg-white/5 transition-colors cursor-pointer"
              >
                Log in
              </button>
              <button
                onClick={() => openAuthModal('signup')}
                className="flex-1 sm:flex-none h-11 px-6 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-950 text-xs font-bold hover:opacity-90 transition-opacity flex items-center justify-center gap-1.5 cursor-pointer"
              >
                Sign up free <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </section>
      )}

      <Footer onNavigate={onNavigate} />
    </div>
  );
};

export default Home;
