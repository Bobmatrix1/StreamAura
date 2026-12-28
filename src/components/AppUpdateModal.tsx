import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Sparkles,
  Zap,
  Wrench,
  X,
  ArrowUpRight,
  Loader2,
  Lock,
} from 'lucide-react';
import { triggerAppUpdate } from '@/lib/appLifecycle';
import { db } from '@/lib/firebase';
import { doc, onSnapshot } from 'firebase/firestore';
import type { AppUpdateData, AppUpdateHighlight } from '@/types';

interface AppUpdateModalProps {
  forceOpen?: boolean;
  onClose?: () => void;
  previewData?: Partial<AppUpdateData>;
}

const DEFAULT_HIGHLIGHTS: AppUpdateHighlight[] = [
  {
    id: 'h1',
    type: 'improved',
    title: 'Faster streaming engine',
    description: 'Quicker media extraction, smoother playback and near-instant seeking.'
  },
  {
    id: 'h2',
    type: 'added',
    title: 'Smarter referral rewards',
    description: 'Direct invite links with automatic welcome bonuses on signup.'
  },
  {
    id: 'h3',
    type: 'fixed',
    title: 'Cinema sync & checkout fixes',
    description: 'Tighter room sync, reliable refreshment orders and cleaner navigation.'
  }
];

type HighlightType = 'added' | 'fixed' | 'improved';
type FilterType = 'all' | HighlightType;

const TYPE_META: Record<HighlightType, { icon: React.ElementType; short: string; box: string; text: string; dot: string }> = {
  added: {
    icon: Sparkles,
    short: 'New',
    box: 'bg-emerald-500/10 border-emerald-500/15 text-emerald-400',
    text: 'text-emerald-400/80',
    dot: 'bg-emerald-400',
  },
  improved: {
    icon: Zap,
    short: 'Improved',
    box: 'bg-sky-500/10 border-sky-500/15 text-sky-400',
    text: 'text-sky-400/80',
    dot: 'bg-sky-400',
  },
  fixed: {
    icon: Wrench,
    short: 'Fixed',
    box: 'bg-amber-500/10 border-amber-500/15 text-amber-400',
    text: 'text-amber-400/80',
    dot: 'bg-amber-400',
  },
};

export const AppUpdateModal: React.FC<AppUpdateModalProps> = ({ forceOpen, onClose, previewData }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [progress, setProgress] = useState(0);
  const [filter, setFilter] = useState<FilterType>('all');
  const [updateData, setUpdateData] = useState<AppUpdateData | null>(null);

  useEffect(() => {
    try {
      const updateRef = doc(db, 'app_updates', 'latest');
      const unsubscribe = onSnapshot(updateRef, (snap) => {
        if (snap.exists()) {
          const data = snap.data() as AppUpdateData;
          setUpdateData(data);

          if (data.forcePopup && data.id) {
            const appliedId = localStorage.getItem('aura_applied_update_id');
            const dismissedSession = sessionStorage.getItem(`aura_update_dismissed_${data.id}`);
            if (appliedId !== data.id && dismissedSession !== 'true') {
              setIsOpen(true);
            }
          }
        }
      }, (err) => {
        console.warn('App updates listener note:', err);
      });
      return () => unsubscribe();
    } catch (e) {
      console.warn('App updates onSnapshot setup note:', e);
    }
  }, []);

  useEffect(() => {
    if (forceOpen !== undefined) {
      setIsOpen(forceOpen);
      if (forceOpen) setIsUpdating(false);
    }
  }, [forceOpen]);

  useEffect(() => {
    const handleUpdateAvailable = () => {
      setIsOpen(true);
      setIsUpdating(false);
    };

    window.addEventListener('aura_update_available', handleUpdateAvailable);
    return () => window.removeEventListener('aura_update_available', handleUpdateAvailable);
  }, []);

  const effectiveData: Partial<AppUpdateData> = previewData || updateData || {};
  const version = effectiveData.version || 'v2.5.0';
  const title = effectiveData.title || 'StreamAura Upgraded';
  const description = effectiveData.description || 'A new build is available with performance improvements, bug fixes, and new features.';
  const rawHighlights = (effectiveData.highlights && effectiveData.highlights.length > 0)
    ? effectiveData.highlights
    : DEFAULT_HIGHLIGHTS;

  useEffect(() => {
    setFilter('all');
  }, [isOpen, effectiveData.id]);

  const counts = useMemo(() => ({
    all: rawHighlights.length,
    added: rawHighlights.filter(h => h.type === 'added').length,
    improved: rawHighlights.filter(h => h.type === 'improved').length,
    fixed: rawHighlights.filter(h => h.type === 'fixed').length,
  }), [rawHighlights]);

  const filteredHighlights = useMemo(
    () => (filter === 'all' ? rawHighlights : rawHighlights.filter(h => h.type === filter)),
    [rawHighlights, filter]
  );

  // Simulated install progress indicator (actual reload is triggered by SW lifecycle)
  useEffect(() => {
    if (!isUpdating) {
      setProgress(0);
      return;
    }
    const start = Date.now();
    const timer = setInterval(() => {
      const elapsed = Date.now() - start;
      const pct = Math.min(94, Math.round((1 - Math.exp(-elapsed / 900)) * 100));
      setProgress(pct);
    }, 60);
    return () => clearInterval(timer);
  }, [isUpdating]);

  const handleUpdateNow = () => {
    setIsUpdating(true);
    try {
      const updateId = effectiveData.id || `build_${Date.now()}`;
      localStorage.setItem('aura_applied_update_id', updateId);
      triggerAppUpdate();
    } catch (err) {
      console.error('Update trigger error:', err);
      window.location.reload();
    }
  };

  const handleDismiss = () => {
    if (isUpdating) return;
    const updateId = effectiveData.id || 'latest';
    try {
      sessionStorage.setItem(`aura_update_dismissed_${updateId}`, 'true');
    } catch {}
    setIsOpen(false);
    if (onClose) onClose();
  };

  // Escape key to dismiss
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isUpdating) handleDismiss();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, isUpdating, effectiveData.id]);

  const filterTabs: { id: FilterType; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'added', label: 'New' },
    { id: 'improved', label: 'Improved' },
    { id: 'fixed', label: 'Fixed' },
  ];

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-[999999] flex items-center justify-center p-4 sm:p-6 bg-black/75 backdrop-blur-xl font-sans"
          onClick={handleDismiss}
        >
          <motion.div
            onClick={(e) => e.stopPropagation()}
            initial={{ opacity: 0, y: 28, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 380, damping: 30, mass: 0.85 }}
            className="relative w-full max-w-[500px] max-h-[88dvh] rounded-[28px] bg-[#0c0f17] border border-white/[0.08] ring-1 ring-inset ring-white/[0.03] shadow-[0_40px_120px_-20px_rgba(0,0,0,0.95)] flex flex-col overflow-hidden"
          >
            {/* Soft top ambient light (not a neon bar) */}
            <div className="pointer-events-none absolute inset-x-0 top-0 h-48 bg-[radial-gradient(ellipse_60%_100%_at_20%_0%,rgba(6,182,212,0.12),transparent_70%)]" />
            <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent" />

            {/* Top Brand Bar */}
            <div className="relative flex items-center justify-between px-6 sm:px-7 pt-6 pb-1">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-white/[0.04] border border-white/[0.08] flex items-center justify-center p-1.5 shadow-inner">
                  <img src="/logo.png" alt="StreamAura" className="w-full h-full object-contain" />
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[13px] font-semibold text-white/80 tracking-tight">StreamAura</span>
                  <span className="font-mono text-[10px] font-medium px-1.5 py-0.5 rounded-md bg-white/[0.06] border border-white/[0.06] text-white/60">
                    {version}
                  </span>
                </div>
              </div>

              {!isUpdating && (
                <button
                  onClick={handleDismiss}
                  className="w-8 h-8 -mr-1.5 rounded-full hover:bg-white/[0.07] active:scale-95 flex items-center justify-center text-white/40 hover:text-white transition-all cursor-pointer"
                  aria-label="Close update dialog"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Scrollable body */}
            <div className="relative flex-1 overflow-y-auto min-h-0 px-6 sm:px-7 pt-4 pb-5 custom-scrollbar [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:bg-white/10 [&::-webkit-scrollbar-thumb]:rounded-full">
              {/* Editorial Heading */}
              <div className="pr-8">
                <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-cyan-400/90">
                  <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 shadow-[0_0_10px_rgba(34,211,238,0.9)]" />
                  <span>New release</span>
                </div>
                <h2 className="mt-2.5 text-[25px] sm:text-[30px] font-bold text-white tracking-[-0.035em] leading-[1.12]">
                  {title}
                </h2>
                <p className="mt-2.5 text-[13.5px] leading-relaxed text-white/50">
                  {description}
                </p>
              </div>

              {/* Release Notes Section */}
              <div className="mt-6 space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-white/35">
                    Release notes
                  </span>

                  {/* Segmented Filter */}
                  <div className="flex items-center gap-0.5 p-0.5 rounded-lg bg-white/[0.04] border border-white/[0.05]">
                    {filterTabs.map(tab => {
                      const isActive = filter === tab.id;
                      const count = counts[tab.id];
                      if (tab.id !== 'all' && count === 0) return null;
                      return (
                        <button
                          key={tab.id}
                          onClick={() => setFilter(tab.id)}
                          className={`relative px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                            isActive ? 'text-white' : 'text-white/45 hover:text-white/80'
                          }`}
                        >
                          {isActive && (
                            <motion.span
                              layoutId="update-filter-pill"
                              transition={{ type: 'spring', stiffness: 450, damping: 35 }}
                              className="absolute inset-0 rounded-md bg-white/[0.1] border border-white/[0.08] shadow-sm"
                            />
                          )}
                          <span className="relative z-10">{tab.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Changelog list container */}
                <div className="rounded-2xl bg-white/[0.02] border border-white/[0.06] overflow-hidden divide-y divide-white/[0.05]">
                  <AnimatePresence mode="popLayout" initial={false}>
                    {filteredHighlights.map((item, idx) => {
                      const meta = TYPE_META[item.type] || TYPE_META.improved;
                      const Icon = meta.icon;
                      return (
                        <motion.div
                          layout
                          key={item.id || `${item.title}-${idx}`}
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, scale: 0.98 }}
                          transition={{ duration: 0.2, delay: idx * 0.035 }}
                          className="group flex items-start gap-3.5 p-3.5 sm:p-4 hover:bg-white/[0.025] transition-colors"
                        >
                          <div className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 ${meta.box}`}>
                            <Icon className="w-4 h-4" strokeWidth={2.2} />
                          </div>

                          <div className="min-w-0 flex-1 pt-0.5">
                            <div className="flex items-baseline justify-between gap-2">
                              <h4 className="text-[13.5px] font-semibold text-white/90 leading-snug tracking-[-0.01em]">
                                {item.title}
                              </h4>
                              <span className={`text-[10px] font-semibold shrink-0 ${meta.text}`}>
                                {meta.short}
                              </span>
                            </div>
                            {item.description && (
                              <p className="text-xs text-white/45 mt-1 leading-relaxed">
                                {item.description}
                              </p>
                            )}
                          </div>
                        </motion.div>
                      );
                    })}
                  </AnimatePresence>

                  {filteredHighlights.length === 0 && (
                    <div className="p-6 text-center text-xs text-white/35">Nothing in this category.</div>
                  )}
                </div>
              </div>
            </div>

            {/* Sticky Footer Actions */}
            <div className="relative px-6 sm:px-7 py-5 border-t border-white/[0.06] bg-[#0a0d14]/90 backdrop-blur-xl">
              {isUpdating ? (
                <div className="space-y-3 py-1">
                  <div className="flex items-center justify-between text-xs font-medium">
                    <span className="flex items-center gap-2 text-white/85">
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-cyan-400" />
                      Installing update…
                    </span>
                    <span className="font-mono text-white/50">{progress}%</span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-white/[0.06] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-sky-400 transition-all duration-150 ease-out"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-white/35 text-center">StreamAura will restart automatically.</p>
                </div>
              ) : (
                <>
                  <div className="flex items-center gap-2.5">
                    <button
                      onClick={handleDismiss}
                      className="h-12 px-4 rounded-2xl text-[13px] font-medium text-white/50 hover:text-white hover:bg-white/[0.05] transition-colors cursor-pointer shrink-0"
                    >
                      Later
                    </button>
                    <button
                      onClick={handleUpdateNow}
                      className="group flex-1 h-12 rounded-2xl bg-white hover:bg-white/90 active:scale-[0.98] text-black font-semibold text-[14px] tracking-tight flex items-center justify-center gap-2 shadow-[0_8px_30px_-6px_rgba(255,255,255,0.2)] transition-all cursor-pointer"
                    >
                      <span>Update now</span>
                      <ArrowUpRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                    </button>
                  </div>
                  <p className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-white/30">
                    <Lock className="w-3 h-3" />
                    <span>Takes a few seconds · Your downloads and coins stay safe</span>
                  </p>
                </>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default AppUpdateModal;
