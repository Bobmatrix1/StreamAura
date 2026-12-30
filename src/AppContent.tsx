import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Wrench, RefreshCw } from 'lucide-react';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useAuth } from './contexts/AuthContext';
import Layout from '@/sections/Layout';
import Home from '@/sections/Home';
import VideoDownloader from '@/sections/VideoDownloader';
import MusicDownloader from '@/sections/MusicDownloader';
import MovieDownloader from '@/sections/MovieDownloader';
import MovieManager from '@/sections/MovieManager';
import CinemaRoom from '@/sections/CinemaRoom';
import Games from '@/sections/Games';
import Wallet from '@/sections/Wallet';
import Referral from '@/sections/Referral';
import Profile from '@/sections/Profile';
import BulkDownloader from '@/sections/BulkDownloader';
import History from '@/sections/History';
import AdminDashboard from '@/sections/AdminDashboard';
import { VendorDashboard } from '@/sections/VendorDashboard';
import Notifications from '@/sections/Notifications';
import About from '@/sections/About';
import PrivacyPolicy from '@/sections/PrivacyPolicy';
import TermsOfUse from '@/sections/TermsOfUse';
import CookiePolicy from '@/sections/CookiePolicy';
import ContactUs from '@/sections/ContactUs';
import { CinemaStoreModal } from '@/sections/CinemaStoreModal';
import InstallPWA from '@/components/InstallPWA';
import CookieBanner from '@/components/CookieBanner';
import { AppUpdateModal } from '@/components/AppUpdateModal';
import { GlobalAdLayer } from '@/components/ads/GlobalAdLayer';
import { 
  logVisit, 
  updateUserPresence, 
  setUserOffline,
  getClientDeviceName,
  logFeatureUsage, 
  requestNotificationPermission, 
  listenToNotifications, 
  logPageEnter,
  logPageLeave,
  recordClick,
  recordTap,
  flushUserInteractions,
  auth 
} from '@/lib/firebase';
import { API_BASE_URL } from '@/api/mediaApi';
import { captureReferralFromURL, getStoredReferralCode } from '@/lib/referral';
import { toast } from 'sonner';
import type { ViewType } from '@/types';

/**
 * Main App Content Component
 * Handles the main application logic and routing
 */
export const AppContent: React.FC = () => {
  const { isAuthenticated, isLoading, isAdmin, user, openAuthModal } = useAuth();
  const [capturedReferral, setCapturedReferral] = useState<string | null>(null);
  const [maintenance, setMaintenance] = useState<{ enabled: boolean; message?: string }>({ enabled: false });

  useEffect(() => {
    const ref = doc(db, 'system_settings', 'maintenance');
    const unsub = onSnapshot(ref, (snap) => {
      const data = snap.data() as any;
      setMaintenance({ enabled: !!data?.enabled, message: data?.message || '' });
    }, () => {
      // Fail open: if settings can't be read, do not block the app.
      setMaintenance({ enabled: false });
    });
    return () => unsub();
  }, []);
  
  const [activeView, setActiveView] = useState<ViewType>(() => {
    if (typeof window !== 'undefined') {
      const saved = sessionStorage.getItem('aura_active_view') as ViewType;
      const allowedTabs = ['home', 'video', 'music', 'movie', 'cinema', 'snacks', 'games', 'wallet', 'bulk', 'admin', 'notifications', 'history', 'referral', 'profile', 'about', 'privacy', 'terms', 'cookies', 'contact', 'vendor', 'movie-manager'];
      if (saved && allowedTabs.includes(saved)) return saved;
    }
    return 'home';
  });

  const visitedTabsRef = React.useRef<Set<ViewType>>(new Set<ViewType>(['home']));
  visitedTabsRef.current.add(activeView);

  const [navStack, setNavStack] = useState<ViewType[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = sessionStorage.getItem('aura_nav_stack');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch {}
      const savedActive = sessionStorage.getItem('aura_active_view') as ViewType;
      if (savedActive && savedActive !== 'home') {
        return ['home', savedActive];
      }
    }
    return ['home'];
  });

  const [viewStartTime, setViewStartTime] = useState(Date.now());

  // URL Parameter Sync & View Persistence
  useEffect(() => {
    // Capture referral from query params / hash / path
    const captured = captureReferralFromURL();
    if (captured) {
      setCapturedReferral(captured);
    }

    const params = new URLSearchParams(window.location.search);
    const tab = params.get('tab') as ViewType;
    const allowedTabs = ['home', 'video', 'music', 'movie', 'cinema', 'snacks', 'games', 'wallet', 'bulk', 'admin', 'notifications', 'history', 'referral', 'profile', 'about', 'privacy', 'terms', 'cookies', 'contact', 'vendor', 'movie-manager'];
    
    // Explicit Auth tab deep-link
    const authTab = params.get('tab');
    if (authTab === 'signup' || authTab === 'login') {
      openAuthModal(authTab === 'signup' ? 'signup' : 'login');
      params.delete('tab');
      const newUrl = window.location.pathname + (params.toString() ? `?${params.toString()}` : '');
      window.history.replaceState({}, '', newUrl);
    }

    // Handle Referral Code cleanup so URL looks clean
    if (params.has('ref') || params.has('referral') || params.has('referralCode') || params.has('r')) {
      params.delete('ref');
      params.delete('referral');
      params.delete('referralCode');
      params.delete('r');
      const newUrl = window.location.pathname + (params.toString() ? `?${params.toString()}` : '');
      window.history.replaceState({}, '', newUrl);
    }

    const gameId = params.get('gameId');
    if (gameId) {
      sessionStorage.setItem('aura_auto_join_game', gameId);
      setActiveView('games');
      sessionStorage.setItem('aura_active_view', 'games');
      params.delete('gameId');
      const newUrl = window.location.pathname + (params.toString() ? `?${params.toString()}` : '');
      window.history.replaceState({}, '', newUrl);
    }

    const craveStore = params.get('craveStore') || params.get('store');
    if (craveStore) {
      sessionStorage.setItem('aura_initial_vendor_store', craveStore);
      setActiveView('snacks');
      sessionStorage.setItem('aura_active_view', 'snacks');
    }

    const roomParam = params.get('room');
    if (roomParam) {
      sessionStorage.setItem('aura_active_cinema_room_id', roomParam);
      setActiveView('cinema');
      sessionStorage.setItem('aura_active_view', 'cinema');
    }

    if (tab && allowedTabs.includes(tab)) {
      setActiveView(tab);
      sessionStorage.setItem('aura_active_view', tab);
      if (!params.has('room') && !params.has('verify') && !params.has('ticket')) {
        window.history.replaceState({}, '', window.location.pathname);
      }
    }
  }, []);

  // Referral Deep-Link Handling & Automatic Signup Prompt
  useEffect(() => {
    if (isLoading) return;

    const activeRef = capturedReferral || getStoredReferralCode();
    if (!activeRef) return;

    // Only prompt once per session visit
    const hasHandled = sessionStorage.getItem('aura_referral_prompt_handled');
    if (hasHandled) return;

    if (user) {
      sessionStorage.setItem('aura_referral_prompt_handled', 'true');
      if (user.uid === activeRef) {
        toast.info("This is your referral invite link! Share it with friends to earn 500 AuraCoins when they join.", {
          duration: 5000,
          id: 'self-referral-notice'
        });
      } else {
        toast.info(`You're already logged in as ${user.displayName || user.email || 'a registered user'}. Referral bonuses are for new accounts.`, {
          duration: 5000,
          id: 'already-registered-referral'
        });
      }
      return;
    }

    // Unauthenticated visitor arrived via referral link: direct straight to Signup!
    sessionStorage.setItem('aura_referral_prompt_handled', 'true');
    openAuthModal('signup', 'Sign up to claim your 1,000 AuraCoins welcome bonus!');
    toast.success("🎁 Referral Invite Active! Sign up to claim your 1,000 AuraCoins bonus.", {
      duration: 6000,
      id: 'referral-signup-prompt'
    });
  }, [isLoading, user, capturedReferral, openAuthModal]);

  // Update prompts are handled by the admin-controlled AppUpdateModal (Firestore app_updates/latest).

  // Custom Navigation Event Listener
  useEffect(() => {
    const handleCustomNav = (e: any) => {
      if (e.detail?.view) {
        handleTabChange(e.detail.view as ViewType);
      }
    };
    window.addEventListener('navigate', handleCustomNav);
    return () => window.removeEventListener('navigate', handleCustomNav);
  }, [viewStartTime, activeView]);

  // Service Worker Message Listener (e.g. notification clicks)
  useEffect(() => {
    if ('serviceWorker' in navigator) {
      const handleMessage = (event: MessageEvent) => {
        if (event.data?.type === 'NAVIGATE_TAB' && event.data.tab) {
          handleTabChange(event.data.tab as ViewType);
        }
      };
      navigator.serviceWorker.addEventListener('message', handleMessage);
      return () => navigator.serviceWorker.removeEventListener('message', handleMessage);
    }
  }, [viewStartTime, activeView]);

  // 1. Track Initial Visit (Geographic & Device Intel)
  useEffect(() => {
    const trackVisit = async () => {
      try {
        let country = 'Nigeria';
        let state = 'Lagos';
        let device = 'Desktop';
        
        try {
          const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
          const response = await fetch(`${API_BASE_URL}/api/analytics/location?tz=${encodeURIComponent(tz)}`);
          if (response.ok) {
            const data = await response.json();
            country = data.country || 'Nigeria';
            state = data.region || 'Lagos';
            device = data.device || 'Desktop';
          }
        } catch (backendErr) {
          if (window.location.hostname === 'localhost') {
            country = 'Nigeria';
            state = 'Lagos';
          }
        }
        
        await logVisit(country, state, device, auth.currentUser?.uid);
      } catch (err) {
        console.warn('Analytics logging skipped');
      }
    };
    
    trackVisit();
    logPageEnter(activeView, auth.currentUser?.uid);
  }, [auth.currentUser?.uid]);

  // 2. Real-time Presence, Badges, and Notifications
  useEffect(() => {
    if (isAuthenticated && user?.uid) {
      // Sync unread count for browser/mobile icon badge
      const unsubscribeBadge = listenToNotifications(user.uid, (notifs) => {
        const count = notifs.filter(n => !n.read).length;
        if ('setAppBadge' in navigator) {
          if (count > 0) (navigator as any).setAppBadge(count);
          else (navigator as any).clearAppBadge();
        }
      });

      // Firestore cost control: no periodic heartbeat. Presence writes are throttled
      // to at most once per 10 minutes in updateUserPresence().
      const syncPresence = async (tab?: string, force = false) => {
        try {
          const clientDev = getClientDeviceName();
          updateUserPresence(user.uid, clientDev, tab || activeView, force);
        } catch (e) {
          updateUserPresence(user.uid, undefined, tab || activeView, force);
        }
      };

      // Initial ping on session/tab change
      syncPresence(undefined, true);

      const handleVisibilityChange = () => {
        if (document.visibilityState === 'visible') {
          syncPresence();
        }
      };
      const handleFocus = () => syncPresence();

      const handleBeforeUnload = () => {
        setUserOffline(user.uid).catch(() => {});
      };

      document.addEventListener('visibilitychange', handleVisibilityChange);
      window.addEventListener('focus', handleFocus);
      window.addEventListener('beforeunload', handleBeforeUnload);
      window.addEventListener('pagehide', handleBeforeUnload);
      
      // Auto-request notification permission
      requestNotificationPermission(user.uid).catch(console.error);

      return () => {
        unsubscribeBadge();
        document.removeEventListener('visibilitychange', handleVisibilityChange);
        window.removeEventListener('focus', handleFocus);
        window.removeEventListener('beforeunload', handleBeforeUnload);
        window.removeEventListener('pagehide', handleBeforeUnload);
      };
    }
  }, [isAuthenticated, user?.uid, activeView]);

  const handleTabChange = (tab: ViewType, isBack: boolean = false) => {
    if (tab === activeView) return;

    // 1. Log time spent on previous page
    const timeSpent = Date.now() - viewStartTime;
    logPageLeave(activeView, timeSpent, auth.currentUser?.uid);

    // 2. Switch View & Log entry to new page
    setActiveView(tab);
    sessionStorage.setItem('aura_active_view', tab);
    setViewStartTime(Date.now());
    logPageEnter(tab, auth.currentUser?.uid);

    // 3. Update persistent Navigation Stack
    if (!isBack) {
      try {
        window.history.pushState({ auraNav: true, view: tab }, '', window.location.pathname);
      } catch {}

      setNavStack(prev => {
        if (tab === 'home') {
          const reset: ViewType[] = ['home'];
          sessionStorage.setItem('aura_nav_stack', JSON.stringify(reset));
          return reset;
        }
        // Avoid duplicate consecutive entry
        if (prev.length > 0 && prev[prev.length - 1] === tab) {
          return prev;
        }
        const next: ViewType[] = [...prev, tab];
        sessionStorage.setItem('aura_nav_stack', JSON.stringify(next));
        return next;
      });
    }

    // 4. Scroll the main content area to top (since main has overflow-auto)
    setTimeout(() => {
      const mainEl = document.querySelector('main');
      if (mainEl) {
        mainEl.scrollTo({ top: 0, behavior: 'instant' });
      }
      window.scrollTo({ top: 0, behavior: 'instant' });
    }, 50);

    if (isAuthenticated && user?.uid) {
      updateUserPresence(user.uid, undefined, tab).catch(() => {});
      logFeatureUsage(tab, user.uid);
    }
  };

  const handleBack = () => {
    setNavStack(prev => {
      const stack = [...prev];
      // Pop the current activeView from the top of the stack if present
      while (stack.length > 1 && stack[stack.length - 1] === activeView) {
        stack.pop();
      }

      let targetView: ViewType = 'home';
      if (stack.length > 0) {
        targetView = stack[stack.length - 1];
      } else {
        stack.push('home');
        targetView = 'home';
      }

      sessionStorage.setItem('aura_nav_stack', JSON.stringify(stack));
      handleTabChange(targetView, true);
      return stack;
    });
  };

  // Synchronize browser history / mobile back button with our navigation stack
  useEffect(() => {
    const handlePopState = () => {
      if ((window as any).__AURA_CINEMA_ROOM_ACTIVE__) {
        return; // CinemaRoom handles back gesture to close the live room.
      }

      const raw = sessionStorage.getItem('aura_nav_stack');
      let stack: ViewType[] = ['home'];
      try {
        const parsed = raw ? JSON.parse(raw) : null;
        if (Array.isArray(parsed) && parsed.length > 0) stack = parsed as ViewType[];
      } catch {}

      const current = (sessionStorage.getItem('aura_active_view') as ViewType | null) || 'home';

      // If already at app root, keep the app open and do not exit.
      if (stack.length <= 1 || current === 'home') {
        if (current !== 'home') {
          handleTabChange('home', true);
        }
        try {
          window.history.pushState({ auraNav: true, view: 'home', root: true }, '', window.location.pathname);
        } catch {}
        return;
      }

      handleBack();
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [activeView, navStack]);

  // Ensure a base history entry exists so mobile back gesture doesn't immediately exit the app.
  useEffect(() => {
    try {
      const state = window.history.state;
      if (!state?.auraNav) {
        window.history.replaceState({ auraNav: true, view: activeView, root: true }, '', window.location.pathname);
        window.history.pushState({ auraNav: true, view: activeView }, '', window.location.pathname);
      }
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Global Interaction Tracking (Accurate Clicks and Touch Taps)
  useEffect(() => {
    const handleGlobalClick = () => {
      recordClick();
    };

    const handleGlobalTouch = () => {
      recordTap();
    };

    const handleBeforeUnload = () => {
      const timeSpent = Date.now() - viewStartTime;
      logPageLeave(activeView, timeSpent, auth.currentUser?.uid);
      flushUserInteractions();
    };

    window.addEventListener('click', handleGlobalClick, { passive: true });
    window.addEventListener('touchstart', handleGlobalTouch, { passive: true });
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      window.removeEventListener('click', handleGlobalClick);
      window.removeEventListener('touchstart', handleGlobalTouch);
      window.removeEventListener('beforeunload', handleBeforeUnload);
      flushUserInteractions();
    };
  }, [activeView, viewStartTime, auth.currentUser?.uid]);

  if (isLoading) {
    return (
      <div className="fixed inset-0 bg-[#00040d] flex flex-col items-center justify-center z-[2000] overflow-hidden">
        {/* Performance-Optimized Background Aura */}
        <div className="absolute inset-0 pointer-events-none">
          <motion.div 
            animate={{ 
              opacity: [0.1, 0.2, 0.1],
            }}
            transition={{ duration: 10, repeat: Infinity, ease: "linear" }}
            className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(30,58,138,0.15)_0%,transparent_70%)]" 
          />
        </div>

        {/* Central Core */}
        <div className="relative flex flex-col items-center">
          <div className="relative w-64 h-64 flex items-center justify-center">
            {/* Pulsing Core Shadow - Using Gradient instead of Blur for Speed */}
            <motion.div
              animate={{ 
                scale: [1, 1.1, 1],
                opacity: [0.3, 0.5, 0.3],
              }}
              transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
              className="absolute w-56 h-56 rounded-full bg-[radial-gradient(circle,rgba(34,197,94,0.1)_0%,transparent_70%)]"
            />
            
            {/* Geometric Orbit */}
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ duration: 12, repeat: Infinity, ease: "linear" }}
              className="absolute inset-0 rounded-full border border-white/[0.05] will-change-transform"
            >
              <div className="w-full h-full rounded-full border-t-2 border-primary/20" />
            </motion.div>

            {/* Logo Housing */}
            <motion.div
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.8, ease: "easeOut" }}
              className="relative w-32 h-32 rounded-[2.5rem] bg-[#020617] border border-white/10 shadow-2xl flex items-center justify-center p-6 z-50 overflow-hidden"
            >
              <img src="/logo.png" className="w-full h-full object-contain relative z-10 scale-125" alt="Aura" />
            </motion.div>
          </div>

          {/* Typography */}
          <div className="mt-8 text-center px-6">
            <motion.h1 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="text-3xl md:text-4xl font-black uppercase tracking-widest md:tracking-[0.4em] text-white ml-[0.1em] md:ml-[0.4em]"
            >
              Stream<span className="text-primary italic">Aura</span>
            </motion.h1>
            
            {/* Optimized Progress Bar - Using scaleX instead of width to prevent lag */}
            <div className="w-32 h-[2px] bg-white/5 mt-4 mx-auto overflow-hidden rounded-full">
              <motion.div 
                animate={{ 
                  scaleX: [0, 1, 0],
                  x: ['-50%', '0%', '50%']
                }}
                transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
                className="w-full h-full bg-primary origin-left will-change-transform"
              />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (maintenance.enabled && !isAdmin) {
    return (
      <div className="min-h-screen bg-[#0a0a0f] flex items-center justify-center p-6 relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-purple-900/20 via-black to-cyan-900/10" />
        <div className="absolute top-1/4 left-1/4 w-72 h-72 bg-purple-500/10 rounded-full blur-3xl" />
        <div className="absolute bottom-1/4 right-1/4 w-72 h-72 bg-cyan-500/10 rounded-full blur-3xl" />
        <div className="relative z-10 max-w-lg w-full text-center">
          <div className="mx-auto w-20 h-20 rounded-3xl bg-gradient-to-br from-purple-500/20 to-cyan-500/20 border border-white/10 flex items-center justify-center mb-6 shadow-2xl">
            <Wrench className="w-10 h-10 text-purple-300" />
          </div>
          <p className="text-xs font-black uppercase tracking-[0.35em] text-purple-300/80 mb-3">StreamAura</p>
          <h1 className="text-3xl md:text-4xl font-black text-white mb-4">We’ll be right back</h1>
          <p className="text-gray-300 leading-relaxed mb-6">
            {maintenance.message?.trim() || "We're doing a quick maintenance to improve your experience. Please check back in a little while."}
          </p>
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/5 border border-white/10 text-sm text-gray-300 mb-8">
            <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
            Maintenance in progress
          </div>
          <div className="flex items-center justify-center">
            <button
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/10 text-white font-semibold transition-colors"
            >
              <RefreshCw className="w-4 h-4" />
              Check again
            </button>
          </div>
          <p className="mt-8 text-xs text-gray-500">Thank you for your patience.</p>
        </div>
      </div>
    );
  }

  return (
    <>
      {maintenance.enabled && isAdmin && (
        <div className="fixed top-2 left-1/2 -translate-x-1/2 z-[200] px-4 py-2 rounded-full bg-amber-500 text-black text-xs font-black shadow-lg border border-amber-300">
          Maintenance mode is ON (users are seeing the maintenance screen)
        </div>
      )}
      <Layout 
        activeTab={activeView} 
        onTabChange={handleTabChange}
        onBack={handleBack}
        canGoBack={activeView !== 'home' || navStack.length > 1}
      >
        <GlobalAdLayer currentView={activeView} onNavigate={handleTabChange} />
        {(() => {
          // Firestore cost control: render only the active view so inactive tabs
          // do not keep onSnapshot listeners open for the whole session.
          const views: { id: ViewType; node: React.ReactNode; keep?: boolean }[] = [
            { id: 'home', node: <Home onNavigate={handleTabChange} />, keep: true },
            { id: 'video', node: <VideoDownloader />, keep: true },
            { id: 'music', node: <MusicDownloader />, keep: true },
            { id: 'movie', node: <MovieDownloader />, keep: true },
            { id: 'cinema', node: <CinemaRoom onNavigate={handleTabChange} />, keep: false },
            { id: 'snacks', node: <CinemaRoom onNavigate={handleTabChange} />, keep: false },
            { id: 'games', node: <Games />, keep: true },
            { id: 'wallet', node: <Wallet />, keep: true },
            { id: 'bulk', node: <BulkDownloader />, keep: true },
            { id: 'referral', node: <Referral />, keep: true },
            { id: 'profile', node: <Profile onNavigate={handleTabChange} />, keep: true },
            { id: 'notifications', node: <Notifications />, keep: true },
            { id: 'history', node: <History />, keep: true },
            { id: 'about', node: <About />, keep: true },
            { id: 'privacy', node: <PrivacyPolicy />, keep: true },
            { id: 'terms', node: <TermsOfUse />, keep: true },
            { id: 'cookies', node: <CookiePolicy />, keep: true },
            { id: 'contact', node: <ContactUs />, keep: true },
            { id: 'admin', node: isAdmin ? <AdminDashboard /> : <VideoDownloader />, keep: false },
            { id: 'vendor', node: (isAdmin || user?.isVendor) ? <VendorDashboard /> : <Home onNavigate={handleTabChange} />, keep: false },
            { id: 'movie-manager', node: (isAdmin || user?.isMovieManager) ? <MovieManager onNavigate={handleTabChange} /> : <Home onNavigate={handleTabChange} />, keep: true },
          ];
          return views.map((v) => {
            const isActive = activeView === v.id;
            if (!isActive) return null;
            return (
              <div
                key={v.id}
                className={isActive ? 'animate-in fade-in slide-in-from-bottom-1 duration-300 ease-out' : undefined}
                style={isActive ? undefined : { display: 'none' }}
                aria-hidden={!isActive}
              >
                {v.node}
              </div>
            );
          });
        })()}
      </Layout>
      <CinemaStoreModal 
        isOpen={activeView === 'snacks'} 
        onClose={() => {
          if (activeView === 'snacks') {
            handleBack();
          }
        }}
        onNavigate={handleTabChange}
      />
      <InstallPWA />
      <CookieBanner onNavigate={handleTabChange} />
      <AppUpdateModal />
    </>
  );
};

