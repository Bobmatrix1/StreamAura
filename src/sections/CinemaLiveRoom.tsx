import React, { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Send, 
  Mic, 
  MicOff, 
  Users, 
  MessageSquare, 
  Settings, 
  Play,
  Pause,
  Maximize,
  Minimize,
  LogOut,
  Crown,
  Menu,
  ChevronRight,
  Tv,
  Loader2,
  Smile,
  X,
  Trash2,
  RotateCcw,
  RotateCw,
  Volume2,
  VolumeX,
  Share2,
  Radio,
  Copy,
  Lock,
  Unlock
} from 'lucide-react';
import { Button } from '../components/ui/button';
import { Badge } from '../components/ui/badge';
import { useAuth } from '../contexts/AuthContext';
import { useCinemaSync } from '../hooks/useCinemaSync';
import { toast } from 'sonner';
import { API_BASE_URL } from '../api/mediaApi';
import { auth, db } from '../lib/firebase';
import { doc, updateDoc } from 'firebase/firestore';
import { setCinemaActive } from '@/lib/appLifecycle';

const COMMON_EMOJIS = ["❤️", "👍", "😂", "🔥", "😮", "👏", "🍿", "👀"];

const EXTENDED_EMOJI_CATEGORIES = [
  {
    name: "Cinema & Snacks",
    emojis: ["🍿", "🎬", "🎥", "📽️", "🎞️", "🎟️", "🥤", "🍫", "🍕", "🍔", "🍻", "🥂", "🎂", "🍩", "🍪", "🍦"]
  },
  {
    name: "Reactions & Faces",
    emojis: [
      "😂", "🤣", "😭", "😍", "🥰", "😎", "🤩", "🥳", "🔥", "💯", "🤯", "💀", "😮", "😱", "🥹", "😏",
      "🤔", "🤫", "🫡", "🫠", "🫣", "🤤", "😬", "🥶", "🥵", "🥱", "😵", "😇", "🤠", "😈", "🤡", "😴"
    ]
  },
  {
    name: "Hands & Hearts",
    emojis: [
      "👍", "👎", "👏", "🙌", "👌", "✌️", "🤞", "🤙", "👊", "🤝", "🙏", "💪", "🤘", "👋", "👉", "👈",
      "👆", "👇", "👑", "🏆", "💎", "💖", "❤️", "💔", "💕", "💘", "💞", "💓", "💥", "⚡", "💡", "🎯"
    ]
  },
  {
    name: "Fun & Vibes",
    emojis: [
      "🚀", "🎮", "🕹️", "🎲", "🎉", "🎊", "🎈", "🎁", "🪄", "🔮", "🧿", "👻", "🦄", "🦁", "🐶", "🐱",
      "🌹", "🌻", "🌴", "🍀", "🌈", "☀️", "🌙", "⭐", "🪐", "💧", "❄️", "💤", "💬", "👁️", "👀", "🚨"
    ]
  }
];

const formatTime = (secs: number) => {
  if (isNaN(secs) || secs < 0) return '00:00';
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = Math.floor(secs % 60);
  if (h > 0) {
    return `${h}:${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
  }
  return `${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
};

interface CinemaLiveRoomProps {
  roomId: string;
  roomData: any;
  onLeave: () => void;
}

export const CinemaLiveRoom: React.FC<CinemaLiveRoomProps> = ({ roomId, roomData, onLeave }) => {
  const { user, isAdmin } = useAuth();
  const [showChat, setShowChat] = useState(true);
  const [chatInput, setChatInput] = useState('');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [videoError, setVideoError] = useState<string | null>(null);
  const [activeReactionId, setActiveReactionId] = useState<string | null>(null);

  // Reply-to message (swipe right like WhatsApp)
  const [replyToMessage, setReplyToMessage] = useState<any | null>(null);
  const swipeStartXRef = useRef<Record<string, number>>({});
  const swipeDeltaXRef = useRef<Record<string, number>>({});
  const [swipeOffsetById, setSwipeOffsetById] = useState<Record<string, number>>({});
  const [floatingReactions, setFloatingReactions] = useState<{ id: string; emoji: string; left: number; duration: number; drift: number }[]>([]);
  const seenReactionMsgIdsRef = useRef<Set<string>>(new Set());
  const [showSettings, setShowSettings] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [resolvedVideoSrc, setResolvedVideoSrc] = useState<string | null>(null);
  const [isResolvingStream, setIsResolvingStream] = useState<boolean>(false);
  
  // Video Player Controls & Progress State
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isUserScrubbing, setIsUserScrubbing] = useState(false);
  const [scrubTime, setScrubTime] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [controlsLocked, setControlsLocked] = useState(false);
  const [isPlayingLocal, setIsPlayingLocal] = useState(false);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [isLandscapeViewport, setIsLandscapeViewport] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth > window.innerHeight : false
  );

  useEffect(() => {
    const onResize = () => setIsLandscapeViewport(window.innerWidth > window.innerHeight);
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, []);
  const [volume, setVolume] = useState(1);
  const [isAudioMuted, setIsAudioMuted] = useState(false);
  const [areControlsVisible, setAreControlsVisible] = useState(true);

  const videoContainerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const chatContainerRef = useRef<HTMLDivElement>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const emojiPickerRef = useRef<HTMLDivElement>(null);
  const controlsTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isProgrammaticUpdateRef = useRef(false);

  const {
    roomState,
    viewers,
    messages,
    isVoiceActive,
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
    reactToMessage,
    moderateUser,
    activeUserUids
  } = useCinemaSync(roomId, user);

  const isCoHost = Boolean(roomData?.coHosts?.[user?.uid || '']);
  const isHost = user?.uid === roomData?.host_uid;
  const canControl = isHost || isAdmin || isCoHost;
  const isSeries = roomData?.content_type === 'series';
  const currentEpIndex = roomState?.currentEpisodeIndex ?? 0;
  const episodes = roomData?.episodes || [];
  const isFreeRoom = roomData?.room_type === 'free';
  const isPaidRoom = roomData?.room_type === 'paid';
  const isPrivateRoom = roomData?.room_type === 'private';
  const isVoiceEligible = isPaidRoom || isPrivateRoom;
  const isMutedAll = Boolean(roomState?.mutedAll ?? roomData?.mutedAll);
  const syncDrift = Math.abs(currentTime - (roomState?.movieTime ?? currentTime));
  const isOutOfSync = !canControl && !!roomState && syncDrift > 2.5;

  // Auto-connect to voice for paid/private room attendees in muted Push-to-Talk mode
  useEffect(() => {
    if (isVoiceEligible && !isVoiceActive && user) {
      joinVoice();
    }
  }, [isVoiceEligible, isVoiceActive, user]);

  // Enforcement Logic: Check for Ban
  useEffect(() => {
    if (!user || !roomData) return;
    if (roomData.bannedUsers?.[user.uid]) {
      toast.error("You are banned from this room.");
      onLeave();
    }
  }, [roomData, user, onLeave]);

  // Fullscreen State Listener
  useEffect(() => {
    const handleFullscreenChange = () => {
      const fs = Boolean(
        document.fullscreenElement ||
        (document as any).webkitFullscreenElement ||
        (document as any).mozFullScreenElement ||
        (document as any).msFullscreenElement
      );
      setIsFullscreen(fs);
      if (fs) {
        setAreControlsVisible(false);
        if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
      } else {
        setIsFullscreen(false);
        setIsLandscapeForced(false);
        setControlsLocked(false);
        setAreControlsVisible(true);
        try {
          const orientation = window.screen?.orientation as any;
          if (orientation?.unlock) orientation.unlock();
        } catch {}
      }
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', handleFullscreenChange);
    };
  }, []);

  const rawVideoSrc = isSeries
    ? episodes[currentEpIndex]?.url
    : roomData?.movie_file;

  // Resilient Cloudflare R2 / Stream URL Resolver
  useEffect(() => {
    let active = true;

    const resolveStream = async () => {
      if (!rawVideoSrc) {
        setResolvedVideoSrc(null);
        return;
      }

      if (rawVideoSrc.includes('X-Amz-Signature') || rawVideoSrc.startsWith('data:') || rawVideoSrc.startsWith('blob:')) {
        setResolvedVideoSrc(rawVideoSrc);
        return;
      }

      const isR2 = rawVideoSrc.includes('cdn.streamaura.site') || 
                   rawVideoSrc.includes('r2.cloudflarestorage.com') || 
                   !rawVideoSrc.startsWith('http');

      if (isR2) {
        setIsResolvingStream(true);
        try {
          const token = await auth.currentUser?.getIdToken();
          const headers: Record<string, string> = {};
          if (token) headers['Authorization'] = `Bearer ${token}`;

          const res = await fetch(
            `${API_BASE_URL}/api/cinema/stream-url?url=${encodeURIComponent(rawVideoSrc)}&room_id=${roomId}&episode_index=${currentEpIndex}`,
            { headers }
          );
          if (res.ok) {
            const data = await res.json();
            if (active && data.stream_url) {
              setResolvedVideoSrc(data.stream_url);
              setVideoError(null);
              return;
            }
          }
        } catch (err) {
          console.warn('Cinema stream resolution error:', err);
        } finally {
          if (active) setIsResolvingStream(false);
        }
      }

      if (active) {
        setResolvedVideoSrc(rawVideoSrc);
        setVideoError(null);
      }
    };

    resolveStream();

    return () => {
      active = false;
    };
  }, [rawVideoSrc, roomId, currentEpIndex]);

  const currentVideoSrc = resolvedVideoSrc || rawVideoSrc;

  const currentEpTitle = isSeries
    ? `S1 E${episodes[currentEpIndex]?.number || (currentEpIndex + 1)}: ${episodes[currentEpIndex]?.title || 'Episode'}`
    : (roomData?.movie_title || 'Feature Film');

  // Handle Next Episode
  const handleNextEpisode = () => {
    if (!canControl || !isSeries) return;
    if (currentEpIndex < episodes.length - 1) {
      syncEpisode(currentEpIndex + 1);
      toast.success(`Playing Episode ${episodes[currentEpIndex + 1]?.number || (currentEpIndex + 2)}`);
    } else {
      toast.info('This is the last episode of the season.');
    }
  };

  // Scroll Chat to Bottom on New Messages and when Chat is Reopened
  const scrollToLatestChat = useCallback((behavior: ScrollBehavior = 'smooth') => {
    if (chatContainerRef.current) {
      chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
    }
    chatEndRef.current?.scrollIntoView({ behavior });
  }, []);

  useEffect(() => {
    if (showChat) {
      // Reopening chat: immediate jump to bottom
      requestAnimationFrame(() => {
        scrollToLatestChat('auto');
      });
    }
  }, [showChat, scrollToLatestChat]);

  useEffect(() => {
    if (showChat && messages.length > 0) {
      scrollToLatestChat('smooth');
    }
  }, [messages, showChat, scrollToLatestChat]);

  // Handle outside emoji click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (emojiPickerRef.current && !emojiPickerRef.current.contains(e.target as Node)) {
        setShowEmojiPicker(false);
      }
      const target = e.target as HTMLElement;
      if (activeReactionId && !target.closest('.reaction-picker')) {
        setActiveReactionId(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [activeReactionId]);

  // Room Lifecycle and Active State Registration
  useEffect(() => {
    setCinemaActive(roomId);
    return () => {
      setCinemaActive(null);
    };
  }, [roomId]);

  // MediaSession API Integration for background playback continuity
  useEffect(() => {
    if ('mediaSession' in navigator) {
      try {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: currentEpTitle,
          artist: roomData?.room_name || 'StreamAura Cinema',
          album: roomData?.movie_title || 'Virtual Theater',
          artwork: [
            { src: roomData?.movie_cover_image || '/icons/icon-512x512.png', sizes: '512x512', type: 'image/png' },
            { src: roomData?.movie_cover_image || '/icons/icon-192x192.png', sizes: '192x192', type: 'image/png' }
          ]
        });

        navigator.mediaSession.playbackState = roomState?.status === 'playing' ? 'playing' : 'paused';

        if (canControl) {
          navigator.mediaSession.setActionHandler('play', () => handleHostPlayPause(true));
          navigator.mediaSession.setActionHandler('pause', () => handleHostPlayPause(false));
          navigator.mediaSession.setActionHandler('seekto', (details) => {
            if (details.seekTime !== undefined) {
              handleSeekCommit(details.seekTime);
            }
          });
        }
      } catch (err) {
        console.debug('MediaSession setup:', err);
      }
    }
  }, [currentEpTitle, roomData, roomState?.status, canControl]);

  // Synchronize Video Playback accurately with Room State from Server
  useEffect(() => {
    if (!videoRef.current || !roomState) return;

    const video = videoRef.current;
    isProgrammaticUpdateRef.current = true;

    // 1. Sync Status (Play / Pause)
    if (roomState.status === 'playing') {
      setIsPlayingLocal(true);
      if (video.paused) {
        video.play().then(() => setAutoplayBlocked(false)).catch(() => setAutoplayBlocked(true));
      }
    } else if (roomState.status === 'paused') {
      setIsPlayingLocal(false);
      setAutoplayBlocked(false);
      if (!video.paused) video.pause();
    }

    // 2. Anti-drift synchronization (Seek if drift exceeds 1.5 seconds)
    if (typeof roomState.movieTime === 'number') {
      const timeDiff = Math.abs(video.currentTime - roomState.movieTime);
      if (timeDiff > 1.5) {
        video.currentTime = roomState.movieTime;
      }
    }

    const timer = setTimeout(() => {
      isProgrammaticUpdateRef.current = false;
    }, 350);

    return () => clearTimeout(timer);
  }, [roomState]);

  // Tab Visibility Re-Sync: Resynchronize playback instantly when user switches back
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && videoRef.current && roomState) {
        const video = videoRef.current;
        isProgrammaticUpdateRef.current = true;

        if (roomState.status === 'playing' && video.paused) {
          video.play().then(() => setAutoplayBlocked(false)).catch(() => setAutoplayBlocked(true));
        }
        if (typeof roomState.movieTime === 'number' && Math.abs(video.currentTime - roomState.movieTime) > 1.5) {
          video.currentTime = roomState.movieTime;
        }

        setTimeout(() => {
          isProgrammaticUpdateRef.current = false;
        }, 350);
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [roomState]);

  // Host Playback Heartbeat Sync: Authoritatively broadcasts time to all viewers every 5s while playing
  useEffect(() => {
    if (!canControl) return;

    const interval = setInterval(() => {
      if (videoRef.current && !videoRef.current.paused) {
        syncPlayback('play', videoRef.current.currentTime);
      }
    }, 2000);

    return () => clearInterval(interval);
  }, [canControl, syncPlayback]);

  // Host/Admin Controls: Explicit Play / Pause
  const handleHostPlayPause = (forcePlay?: boolean) => {
    if (!canControl || !videoRef.current) return;
    const video = videoRef.current;
    const shouldPlay = forcePlay !== undefined ? forcePlay : video.paused;

    isProgrammaticUpdateRef.current = true;
    if (shouldPlay) {
      video.play().catch(() => {});
      setIsPlayingLocal(true);
      syncPlayback('play', video.currentTime);
    } else {
      video.pause();
      setIsPlayingLocal(false);
      syncPlayback('pause', video.currentTime);
    }
    setTimeout(() => { isProgrammaticUpdateRef.current = false; }, 350);
  };

  // Host/Admin Controls: Interactive Scrubber / Seek
  const handleSeekChange = (val: number) => {
    if (!canControl) return;
    setIsUserScrubbing(true);
    setScrubTime(val);
  };

  const handleSeekCommit = (val: number) => {
    if (!canControl || !videoRef.current) return;
    setIsUserScrubbing(false);
    isProgrammaticUpdateRef.current = true;
    
    videoRef.current.currentTime = val;
    setCurrentTime(val);

    const currentStatus = (roomState?.status === 'playing' || !videoRef.current.paused) ? 'play' : 'pause';
    syncPlayback(currentStatus, val);

    setTimeout(() => { isProgrammaticUpdateRef.current = false; }, 350);
  };

  // Host/Admin Controls: Skip 10s Backward / Forward
  const handleSkipTime = (seconds: number) => {
    if (!canControl || !videoRef.current) return;
    const newTime = Math.max(0, Math.min(duration || 999999, videoRef.current.currentTime + seconds));
    handleSeekCommit(newTime);
  };

  // Native Video Event Handlers (With anti-loop and host authority protection)
  const handleNativeTimeUpdate = () => {
    if (videoRef.current && !isUserScrubbing) {
      setCurrentTime(videoRef.current.currentTime);
    }
  };

  const handleNativeLoadedMetadata = () => {
    if (videoRef.current) {
      setDuration(videoRef.current.duration || 0);
      isProgrammaticUpdateRef.current = true;
      if (roomState && typeof roomState.movieTime === 'number' && roomState.movieTime > 0) {
        videoRef.current.currentTime = roomState.movieTime;
      }
      if (roomState?.status === 'playing') {
        videoRef.current.play().catch(() => {});
      } else {
        videoRef.current.pause();
      }
      setTimeout(() => {
        isProgrammaticUpdateRef.current = false;
      }, 400);
    }
  };

  const handleNativePlay = () => {
    setAutoplayBlocked(false);
    if (isProgrammaticUpdateRef.current) return;
    if (canControl && videoRef.current) {
      setIsPlayingLocal(true);
      syncPlayback('play', videoRef.current.currentTime);
    } else if (!canControl && videoRef.current) {
      // Non-hosts cannot start playback if host is paused
      if (roomState?.status !== 'playing') {
        videoRef.current.pause();
        setIsPlayingLocal(false);
        toast.info("Screening is controlled by the host. Waiting for host to play.");
      } else {
        setIsPlayingLocal(true);
      }
    }
  };

  const handleNativePause = () => {
    if (isProgrammaticUpdateRef.current) return;
    if (canControl && videoRef.current) {
      setIsPlayingLocal(false);
      syncPlayback('pause', videoRef.current.currentTime);
    } else if (!canControl && videoRef.current) {
      // Non-hosts cannot pause playback if host is actively playing
      if (roomState?.status === 'playing') {
        videoRef.current.play().catch(() => {});
      }
    }
  };

  const handleNativeSeeked = () => {
    if (isProgrammaticUpdateRef.current) return;
    if (canControl && videoRef.current) {
      const status = videoRef.current.paused ? 'pause' : 'play';
      syncPlayback(status, videoRef.current.currentTime);
    } else if (!canControl && videoRef.current && roomState) {
      // Non-hosts cannot seek: snap back to host position
      if (typeof roomState.movieTime === 'number') {
        isProgrammaticUpdateRef.current = true;
        videoRef.current.currentTime = roomState.movieTime;
        setTimeout(() => { isProgrammaticUpdateRef.current = false; }, 350);
      }
    }
  };

  // Mobile Landscape Rotation State & Handlers
  const [isLandscapeForced, setIsLandscapeForced] = useState(false);
  const [keyboardInset, setKeyboardInset] = useState(0);
  const [isChatInputFocused, setIsChatInputFocused] = useState(false);

  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const update = () => {
      const inset = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
      setKeyboardInset(inset > 80 ? inset : 0);
    };
    vv.addEventListener('resize', update);
    vv.addEventListener('scroll', update);
    window.addEventListener('resize', update);
    update();
    return () => {
      vv.removeEventListener('resize', update);
      vv.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, []);


  const isCinemaFullscreenActive = isFullscreen || isLandscapeForced;

  // Fullscreen Toggle (with landscape lock on supported devices / PWA fallback)
  const handleToggleFullscreen = async () => {
    try {
      const isActive = isCinemaFullscreenActive || !!document.fullscreenElement || isLandscapeForced;
      if (!isActive) {
        let enteredFullscreen = false;
        try {
          if (videoContainerRef.current?.requestFullscreen) {
            await videoContainerRef.current.requestFullscreen();
            enteredFullscreen = true;
          } else if ((videoContainerRef.current as any)?.webkitRequestFullscreen) {
            await (videoContainerRef.current as any).webkitRequestFullscreen();
            enteredFullscreen = true;
          } else if ((videoRef.current as any)?.requestFullscreen) {
            await (videoRef.current as any).requestFullscreen();
            enteredFullscreen = true;
          }
        } catch {
          // Some mobile browsers (notably iOS Safari) reject container fullscreen.
        }

        let locked = false;
        try {
          const orientation = window.screen?.orientation as any;
          if (orientation?.lock) {
            await orientation.lock('landscape');
            locked = true;
          }
        } catch {
          // Orientation lock may be unsupported.
        }

        // iOS/PWA fallback: use StreamAura's own landscape fullscreen mode when native lock is unavailable.
        if (!locked) {
          setIsLandscapeForced(true);
        } else {
          setIsLandscapeForced(false);
        }

        setIsFullscreen(enteredFullscreen || !!document.fullscreenElement);
        setAreControlsVisible(false);
        if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
      } else {
        try {
          const orientation = window.screen?.orientation as any;
          if (orientation?.unlock) {
            orientation.unlock();
          }
        } catch {
          // ignore
        }
        try {
          if (document.fullscreenElement && document.exitFullscreen) {
            await document.exitFullscreen();
          } else if ((document as any).webkitFullscreenElement && (document as any).webkitExitFullscreen) {
            await (document as any).webkitExitFullscreen();
          }
        } catch {
          // ignore
        }
        setIsLandscapeForced(false);
        setIsFullscreen(false);
        setAreControlsVisible(true);
      }
    } catch (err) {
      console.warn('Fullscreen error:', err);
      // Last-resort fallback: toggle pseudo fullscreen so the button still works.
      setIsLandscapeForced((prev) => !prev);
    }
  };

  // Master Volume Reference & Audio Ducking Animation
  const masterVolumeRef = useRef<number>(volume);
  masterVolumeRef.current = volume;
  const duckAnimationRef = useRef<number | null>(null);

  // Volume & Audio Controls
  const handleVolumeChange = (newVol: number) => {
    setVolume(newVol);
    masterVolumeRef.current = newVol;
    if (videoRef.current) {
      videoRef.current.volume = newVol;
      videoRef.current.muted = newVol === 0;
      setIsAudioMuted(newVol === 0);
    }
  };

  const handleToggleAudioMute = () => {
    if (videoRef.current) {
      const nextMute = !isAudioMuted;
      videoRef.current.muted = nextMute;
      setIsAudioMuted(nextMute);
      if (!nextMute && volume === 0) {
        setVolume(0.5);
        masterVolumeRef.current = 0.5;
        videoRef.current.volume = 0.5;
      }
    }
  };

  // Smooth Audio Ducking Animation (Fast Fade Down 250ms, Smooth Graceful Slide Up 450ms)
  useEffect(() => {
    if (!videoRef.current || isAudioMuted) return;

    const shouldDuck = Boolean(isSpeaking || isLocalTalking);
    const video = videoRef.current;
    const masterVol = masterVolumeRef.current;
    if (masterVol <= 0) return;

    const targetDuckVol = shouldDuck ? masterVol * 0.25 : masterVol;

    if (duckAnimationRef.current) cancelAnimationFrame(duckAnimationRef.current);

    const startVol = video.volume;
    const startTime = performance.now();
    const duration = shouldDuck ? 250 : 450;

    const animateVolume = (currentTime: number) => {
      const elapsed = currentTime - startTime;
      const progress = Math.min(1, elapsed / duration);
      // Smooth cosine easing
      const easedProgress = 0.5 * (1 - Math.cos(Math.PI * progress));
      const currentVol = startVol + (targetDuckVol - startVol) * easedProgress;

      if (video) {
        video.volume = Math.max(0, Math.min(1, currentVol));
      }

      if (progress < 1) {
        duckAnimationRef.current = requestAnimationFrame(animateVolume);
      } else {
        duckAnimationRef.current = null;
      }
    };

    duckAnimationRef.current = requestAnimationFrame(animateVolume);

    return () => {
      if (duckAnimationRef.current) cancelAnimationFrame(duckAnimationRef.current);
    };
  }, [isSpeaking, isLocalTalking, isAudioMuted]);

  // Spacebar Push-to-Talk Listener (Active when not typing in chat/input)
  useEffect(() => {
    if (!isVoiceActive || isFreeRoom) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable) {
        return;
      }
      if (e.code === 'Space' && !e.repeat) {
        if (isMutedAll && !canControl) {
          toast.error("Host has muted audience microphones.");
          return;
        }
        e.preventDefault();
        startPushToTalk();
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        stopPushToTalk();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [isVoiceActive, isFreeRoom, isMutedAll, canControl, startPushToTalk, stopPushToTalk]);

  // Autohide Controls on Inactivity
  const handleMouseMoveControls = () => {
    if (controlsLocked) {
      setAreControlsVisible(true);
      if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
      controlsTimeoutRef.current = setTimeout(() => setAreControlsVisible(false), 2000);
      return;
    }
    setAreControlsVisible(true);
    if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
    controlsTimeoutRef.current = setTimeout(() => {
      if (!isUserScrubbing) {
        setAreControlsVisible(false);
      }
    }, 2000);
  };

  const handlePlayerSurfaceClick = () => {
    if (controlsLocked) {
      setAreControlsVisible((prev) => {
        const next = !prev;
        if (next) {
          if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
          controlsTimeoutRef.current = setTimeout(() => setAreControlsVisible(false), 2000);
        }
        return next;
      });
      return;
    }
    setAreControlsVisible((prev) => {
      const next = !prev;
      if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
      if (next) {
        controlsTimeoutRef.current = setTimeout(() => {
          if (!isUserScrubbing) setAreControlsVisible(false);
        }, 2000);
      }
      return next;
    });
  };

  const spawnFloatingEmoji = (emoji: string, broadcast = false) => {
    const item = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      emoji,
      left: 10 + Math.random() * 80,
      duration: 2.2 + Math.random() * 1.2,
      drift: (Math.random() - 0.5) * 80,
    };
    setFloatingReactions((prev) => [...prev.slice(-24), item]);
    window.setTimeout(() => {
      setFloatingReactions((prev) => prev.filter((r) => r.id !== item.id));
    }, item.duration * 1000 + 200);
    if (broadcast) {
      try {
        sendChatMessage(`__emo__:${emoji}`);
      } catch (e) {
        console.warn('Failed to broadcast reaction', e);
      }
    }
  };

  useEffect(() => {
    for (const msg of messages) {
      const content = String((msg as any).content || '');
      const id = String((msg as any).id || (msg as any)._id || `${(msg as any).uid}-${(msg as any).createdAt}-${content}`);
      if (!id || seenReactionMsgIdsRef.current.has(id)) continue;
      if (content.startsWith('__emo__:')) {
        seenReactionMsgIdsRef.current.add(id);
        const emoji = content.replace('__emo__:', '').trim() || '👍';
        spawnFloatingEmoji(emoji, false);
      }
    }
  }, [messages]);

  const visibleMessages = messages.filter((m: any) => !String(m?.content || '').startsWith('__emo__:'));

  // Chat Sending
  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;

    const isUserMuted = Boolean(roomData?.mutedUsers?.[user?.uid || '']);
    if (isMutedAll && !canControl) {
      toast.error("Chat is currently muted by admin.");
      return;
    }
    if (isUserMuted) {
      toast.error("You are muted in this room.");
      return;
    }

    sendChatMessage(chatInput, replyToMessage ? { id: replyToMessage.id, text: replyToMessage.text, userName: replyToMessage.userName, uid: replyToMessage.uid } : null);
    setChatInput('');
    setReplyToMessage(null);
    setShowEmojiPicker(false);
  };

  const addEmoji = (emoji: string) => {
    setChatInput(prev => prev + emoji);
  };

  const handleMsgReaction = (messageId: string, emoji: string) => {
    if (roomData?.mutedUsers?.[user?.uid || '']) return;
    reactToMessage(messageId, emoji);
    setActiveReactionId(null);
  };

  // Stream Error Handling with Fallback
  const handleVideoError = async () => {
    if (rawVideoSrc && currentVideoSrc === rawVideoSrc) {
      try {
        const token = await auth.currentUser?.getIdToken();
        const headers: Record<string, string> = {};
        if (token) headers['Authorization'] = `Bearer ${token}`;

        const res = await fetch(
          `${API_BASE_URL}/api/cinema/stream-url?url=${encodeURIComponent(rawVideoSrc)}&room_id=${roomId}&episode_index=${currentEpIndex}`,
          { headers }
        );
        if (res.ok) {
          const data = await res.json();
          if (data.stream_url && data.stream_url !== currentVideoSrc) {
            setResolvedVideoSrc(data.stream_url);
            setVideoError(null);
            return;
          }
        }
      } catch (e) {
        console.warn('Fallback stream resolution error:', e);
      }
    }
    setVideoError("Video stream unreachable or format unsupported.");
  };

  const toggleChatVisibility = () => {
    setShowChat(prev => !prev);
  };

  const handleUpdateRoom = async (updates: any) => {
    if (!canControl) return;
    try {
      const roomRef = doc(db, 'cinema_rooms', roomId);
      await updateDoc(roomRef, updates);
    } catch (err) {
      toast.error("Failed to update room settings");
    }
  };

  // Dynamic Mute Everyone Toggle
  const handleToggleMuteEveryone = async () => {
    if (!canControl) return;
    const nextMute = !isMutedAll;
    toggleMuteAll(nextMute);
    await handleUpdateRoom({ mutedAll: nextMute });
    toast.success(nextMute ? "Muted chat for everyone" : "Unmuted chat for everyone");
  };

  const handleDeleteRoom = () => {
    if (!canControl) return;
    setShowSettings(false);
    setShowDeleteConfirm(true);
  };

  const confirmDeleteRoom = async () => {
    setIsDeleting(true);
    try {
      const idToken = await auth.currentUser?.getIdToken();
      await fetch(`${API_BASE_URL}/api/cinema/rooms/${roomId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${idToken}` }
      });
      onLeave();
    } catch (err) {
      toast.error("Failed to delete room");
    } finally {
      setIsDeleting(false);
    }
  };

  const handleCopyInviteLink = () => {
    const origin = typeof window !== 'undefined' && window.location.origin.includes('streamaura')
      ? window.location.origin.replace('api.streamaura.site', 'streamaura.site')
      : 'https://streamaura.site';
    const inviteUrl = `${origin}/?tab=cinema&room=${roomId}`;
    if (navigator.share) {
      navigator.share({
        title: `Join StreamAura Cinema - ${roomData?.room_name || 'Theater'}`,
        text: `🍿 I'm watching ${roomData?.movie_title || 'a movie'} on StreamAura! Come join the cinema room:`,
        url: inviteUrl
      }).catch(() => {
        navigator.clipboard.writeText(inviteUrl);
        toast.success("Invite link copied to clipboard!");
      });
    } else {
      navigator.clipboard.writeText(inviteUrl);
      toast.success("Invite link copied to clipboard!");
    }
  };

  // Active Users for Moderation
  const roomUsers = Array.from(new Set([
    ...activeUserUids,
    ...messages.map(m => m.uid)
  ])).map(uid => {
    const msg = messages.find(m => m.uid === uid);
    return {
      uid,
      name: msg?.userName || `User ${uid.substring(0, 4)}`,
      photo: msg?.userPhoto || null
    };
  }).filter(u => u.uid !== user?.uid);

  const displayCurrentTime = isUserScrubbing ? scrubTime : currentTime;
  const progressPercent = duration > 0 ? (displayCurrentTime / duration) * 100 : 0;

  const chatPanel = (
      <AnimatePresence>
        {showChat && (
          <motion.div
            initial={{ x: '100%', opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: '100%', opacity: 0 }}
            transition={{ type: 'spring', damping: 25, stiffness: 250 }}
            className={(isCinemaFullscreenActive || (isLandscapeViewport && window.innerWidth < 1024))
              ? `fixed bg-zinc-950/96 backdrop-blur-xl border-white/10 flex flex-col z-[1300] min-h-0 shadow-2xl ${(keyboardInset > 0 || isChatInputFocused) ? 'left-0 right-0 border-t rounded-t-2xl' : 'top-0 right-0 bottom-0 w-[min(360px,42vw)] max-w-[88vw] border-l'}`
              : "w-full md:w-80 lg:w-96 bg-zinc-950 border-l border-white/10 flex flex-col z-[100] h-[45%] md:h-full min-h-0 fixed md:relative bottom-0 left-0 md:bottom-auto md:left-auto shadow-2xl"}
            style={(isCinemaFullscreenActive || (isLandscapeViewport && window.innerWidth < 1024)) && (keyboardInset > 0 || isChatInputFocused)
              ? { top: 'auto', bottom: keyboardInset, height: 'min(42dvh, 260px)', maxHeight: 'min(42dvh, 260px)' }
              : (isCinemaFullscreenActive || (isLandscapeViewport && window.innerWidth < 1024)) ? undefined : (keyboardInset > 0 ? { bottom: keyboardInset, maxHeight: `calc(45% - ${keyboardInset}px)` } : undefined)}
          >
            {/* Sidebar Header */}
            <div className="p-4 border-b border-white/5 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-primary animate-ping" />
                <h3 className="text-xs font-black uppercase tracking-widest text-white">Live Discussion</h3>
              </div>
              <div className="flex items-center gap-1.5">
                 {isVoiceEligible && (
                   isMutedAll && !canControl ? (
                     <div 
                       className="px-2.5 py-1.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-[9px] font-black uppercase flex items-center gap-1.5"
                       title="Microphones muted by host"
                     >
                       <MicOff className="w-3 h-3" />
                       <span className="hidden sm:inline">Muted</span>
                     </div>
                   ) : (
                     <button 
                       onPointerDown={(e) => {
                         e.preventDefault();
                         startPushToTalk();
                       }}
                       onPointerUp={(e) => {
                         e.preventDefault();
                         stopPushToTalk();
                       }}
                       onPointerCancel={(e) => {
                         e.preventDefault();
                         stopPushToTalk();
                       }}
                       onContextMenu={(e) => e.preventDefault()}
                       className={`px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all select-none flex items-center gap-1.5 ${
                         isLocalTalking 
                           ? 'bg-rose-500 text-white shadow-lg shadow-rose-500/20 scale-105' 
                           : 'bg-primary/20 hover:bg-primary/30 text-primary border border-primary/30'
                       }`}
                       title="Hold to Speak (or hold Spacebar)"
                     >        
                        <Mic className={`w-3.5 h-3.5 ${isLocalTalking ? 'animate-pulse' : ''}`} />      
                        <span>{isLocalTalking ? 'Speaking' : 'Hold Talk'}</span>
                     </button>
                   )
                 )}
                 {canControl && (
                   <button 
                     onClick={() => setShowSettings(true)}
                     className="p-2 rounded-xl bg-white/5 text-white/40 hover:text-white border border-white/10"
                     title="Room Settings"
                   >      
                      <Settings className="w-3.5 h-3.5" />
                   </button>
                 )}
                 <button 
                   onClick={toggleChatVisibility}
                   className="p-2 rounded-xl bg-white/5 text-white/40 hover:text-white border border-white/10"
                   title="Close Chat"
                 >
                   <X className="w-3.5 h-3.5" />
                 </button>
              </div>
            </div>

            {/* Chat Messages Area */}
            <div ref={chatContainerRef} className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar min-h-0 relative">
               <div className="p-3 rounded-2xl bg-primary/10 border border-primary/20">
                  <p className="text-[10px] text-primary font-bold uppercase tracking-wider text-center leading-relaxed">
                    Welcome to {roomData?.host_name}'s Theater! Keep discussions respectful.
                  </p>
               </div>

               {visibleMessages.map((msg, i) => {
                 const msgId = msg.id || String(i);
                 const swipeX = Math.max(0, Math.min(72, swipeOffsetById[msgId] || 0));
                 return (
                 <div
                   key={msgId}
                   className={`flex gap-2.5 ${msg.uid === user?.uid ? 'flex-row-reverse' : 'flex-row'} relative`}
                   onTouchStart={(e) => {
                     swipeStartXRef.current[msgId] = e.touches[0]?.clientX || 0;
                     swipeDeltaXRef.current[msgId] = 0;
                   }}
                   onTouchMove={(e) => {
                     const start = swipeStartXRef.current[msgId];
                     if (start == null) return;
                     const dx = (e.touches[0]?.clientX || 0) - start;
                     const clamped = dx > 0 ? Math.min(72, dx) : 0;
                     swipeDeltaXRef.current[msgId] = clamped;
                     setSwipeOffsetById(prev => ({ ...prev, [msgId]: clamped }));
                   }}
                   onTouchEnd={() => {
                     const dx = swipeDeltaXRef.current[msgId] || 0;
                     if (dx > 48) {
                       setReplyToMessage({ id: msgId, text: msg.text, userName: msg.userName, uid: msg.uid });
                     }
                     setSwipeOffsetById(prev => ({ ...prev, [msgId]: 0 }));
                     delete swipeStartXRef.current[msgId];
                     delete swipeDeltaXRef.current[msgId];
                   }}
                 >
                    {swipeX > 8 && (
                      <div className={`absolute top-1/2 -translate-y-1/2 ${msg.uid === user?.uid ? 'right-[calc(100%+8px)]' : 'left-0'} text-primary/80 text-[10px] font-bold`}>
                        Reply
                      </div>
                    )}
                    <div className="w-8 h-8 rounded-full bg-white/10 border border-white/10 overflow-hidden shrink-0" style={{ transform: `translateX(${msg.uid === user?.uid ? 0 : swipeX}px)` }}>
                       {msg.userPhoto ? (
                         <img src={msg.userPhoto} className="w-full h-full object-cover" alt="" />
                       ) : (
                         <div className="w-full h-full flex items-center justify-center text-[10px] font-black text-white/40 uppercase bg-gradient-to-br from-white/10 to-transparent">
                            {msg.userName?.[0]}
                         </div>
                       )}
                    </div>

                    <div className={`flex flex-col gap-1 max-w-[75%] ${msg.uid === user?.uid ? 'items-end' : 'items-start'}`} style={{ transform: `translateX(${msg.uid === user?.uid ? 0 : swipeX}px)`, transition: swipeX === 0 ? 'transform 150ms ease' : undefined }}>
                       <span className="text-[8px] font-black text-white/40 uppercase tracking-widest px-1">
                          {msg.userName} {msg.uid === roomData?.host_uid && '• HOST'}
                       </span>

                       <div className="relative group">
                          <div 
                            onDoubleClick={() => setActiveReactionId(activeReactionId === msg.id ? null : msg.id)}
                            className={`px-3 py-2 rounded-2xl text-xs font-medium leading-relaxed cursor-pointer transition-all active:scale-95 select-none ${msg.uid === user?.uid ? 'bg-primary text-white rounded-tr-none' : 'bg-white/5 text-white/90 border border-white/10 rounded-tl-none hover:bg-white/10'}`}
                          >
                             {msg.replyTo && (
                               <div className={`mb-1.5 px-2 py-1 rounded-lg border-l-2 ${msg.uid === user?.uid ? 'bg-white/10 border-white/50' : 'bg-black/20 border-primary/60'} text-[10px]`}>
                                 <p className="font-bold opacity-80 truncate">{msg.replyTo.userName || 'User'}</p>
                                 <p className="opacity-70 truncate">{msg.replyTo.text}</p>
                               </div>
                             )}
                             {msg.text}
                          </div>

                          {/* Reaction Picker Overlay */}
                          <AnimatePresence>
                             {activeReactionId === msg.id && (
                               <motion.div 
                                initial={{ opacity: 0, scale: 0.8, y: 10 }}
                                animate={{ opacity: 1, scale: 1, y: 0 }}
                                exit={{ opacity: 0, scale: 0.8, y: 10 }}
                                className={`reaction-picker absolute bottom-full mb-2 z-[200] flex gap-1 bg-black/90 backdrop-blur-xl p-1.5 rounded-xl border border-white/10 shadow-2xl ${msg.uid === user?.uid ? 'right-0' : 'left-0'}`}
                               >
                                  {COMMON_EMOJIS.slice(0, 5).map(e => (
                                    <button 
                                      key={e} 
                                      onClick={() => handleMsgReaction(msg.id, e)}
                                      className="w-8 h-8 flex items-center justify-center hover:bg-white/10 rounded-lg transition-colors text-lg active:scale-125"
                                    >
                                       {e}
                                    </button>
                                  ))}
                               </motion.div>
                             )}
                          </AnimatePresence>
                       </div>

                       {/* Reaction Counts */}
                       {msg.reactions && Object.entries(msg.reactions).length > 0 && (
                         <div className="flex flex-wrap gap-1 mt-1">
                            {Object.entries(msg.reactions).map(([emoji, uids]) => (
                               Array.isArray(uids) && uids.length > 0 && (
                                 <button 
                                  key={emoji}
                                  onClick={() => handleMsgReaction(msg.id, emoji)}
                                  className={`flex items-center gap-1 px-1.5 py-0.5 rounded-full border text-[10px] transition-all ${user?.uid && uids.includes(user.uid) ? 'bg-primary/20 border-primary text-primary' : 'bg-white/5 border-white/10 text-white/60'}`}
                                 >
                                    <span>{emoji}</span>
                                    <span className="font-black text-[8px]">{uids.length}</span>
                                 </button>
                               )
                            ))}
                         </div>
                       )}

                       <span className="text-[7px] font-bold text-white/20 uppercase px-1">
                          {msg.timestamp?.toDate ? new Date(msg.timestamp.toDate()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Recently'}
                       </span>
                    </div>
                 </div>
                 );
               })}
               <div ref={chatEndRef} />
            </div>

            {/* Chat Input */}
            <div className="p-3 md:p-4 bg-zinc-900 border-t border-white/10 relative">
               {replyToMessage && (
                 <div className="mb-2 px-3 py-2 rounded-xl bg-white/5 border border-white/10 border-l-2 border-l-primary flex items-start justify-between gap-2">
                   <div className="min-w-0">
                     <p className="text-[10px] font-bold text-primary truncate">Replying to {replyToMessage.userName || 'User'}</p>
                     <p className="text-[11px] text-white/60 truncate">{replyToMessage.text}</p>
                   </div>
                   <button type="button" onClick={() => setReplyToMessage(null)} className="text-white/40 hover:text-white p-1">
                     <X className="w-3.5 h-3.5" />
                   </button>
                 </div>
               )}
               <AnimatePresence>
                 {showEmojiPicker && (
                   <motion.div 
                    ref={emojiPickerRef}
                    initial={{ opacity: 0, y: 10, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 10, scale: 0.95 }}
                    className="absolute bottom-full left-2 right-2 sm:left-4 sm:right-4 mb-2 bg-zinc-900/95 backdrop-blur-xl border border-white/10 rounded-2xl shadow-2xl z-50 overflow-hidden flex flex-col"
                   >
                     <div className="flex items-center justify-between px-3 py-2 border-b border-white/5 bg-white/[0.02]">
                       <span className="text-[10px] font-black uppercase tracking-wider text-white/50">Emojis</span>
                       <button
                         type="button"
                         onClick={() => setShowEmojiPicker(false)}
                         className="text-white/40 hover:text-white text-xs p-1 rounded-md transition-colors"
                       >
                         ✕
                       </button>
                     </div>
                     <div 
                       className="p-2.5 space-y-3 max-h-56 md:max-h-64 overflow-y-auto select-none [&::-webkit-scrollbar]:hidden"
                       style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
                     >
                       {EXTENDED_EMOJI_CATEGORIES.map(cat => (
                         <div key={cat.name} className="space-y-1.5">
                           <p className="text-[9px] font-black uppercase tracking-widest text-white/30 px-1">{cat.name}</p>
                           <div className="grid grid-cols-7 sm:grid-cols-8 gap-1">
                             {cat.emojis.map(e => (
                               <button 
                                 key={e} 
                                 type="button"
                                 onClick={() => addEmoji(e)}
                                 className="w-full aspect-square flex items-center justify-center text-lg md:text-xl hover:bg-white/10 rounded-xl transition-all active:scale-125 select-none"
                               >
                                 {e}
                               </button>
                             ))}
                           </div>
                         </div>
                       ))}
                     </div>
                   </motion.div>
                 )}
               </AnimatePresence>

               {((isMutedAll || Boolean((roomData as any)?.chatLocked) || Boolean((roomData as any)?.isChatLocked)) && !canControl) ? (
                 <div className="space-y-2">
                   <div className="flex items-center justify-between gap-2">
                     <p className="text-[10px] font-semibold uppercase tracking-wide text-white/50">Chat is locked by host</p>
                     <p className="text-[10px] text-white/40">Tap an emoji to react</p>
                   </div>
                   <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
                     {['❤️','😂','🔥','👏','😮','😢','🎉','💯'].map((emoji) => (
                       <button
                         key={emoji}
                         type="button"
                         onClick={() => spawnFloatingEmoji(emoji, true)}
                         className="shrink-0 w-10 h-10 rounded-2xl bg-white/5 border border-white/10 hover:bg-white/10 hover:scale-105 active:scale-95 transition-all text-xl"
                         title={`React with ${emoji}`}
                       >
                         {emoji}
                       </button>
                     ))}
                   </div>
                 </div>
               ) : (
                 <form onSubmit={handleSendMessage} className="flex items-center gap-2">      
                    <button 
                      type="button"
                      onClick={() => setShowEmojiPicker(!showEmojiPicker)}
                      className="p-2 rounded-xl bg-white/5 text-white/40 hover:text-white transition-colors"
                    >
                      <Smile className="w-5 h-5" />
                    </button>
                    <div className="relative flex-1">
                      <input
                        value={chatInput}
                        onChange={e => setChatInput(e.target.value)}
                        onFocus={() => setIsChatInputFocused(true)}
                        onBlur={() => setIsChatInputFocused(false)}
                        placeholder="Type a message..."
                        disabled={isMutedAll && !canControl}
                        className="w-full bg-white/5 border border-white/10 rounded-2xl py-2.5 pl-4 pr-10 text-xs md:text-sm text-white placeholder:text-white/20 outline-none focus:border-primary/50 transition-colors disabled:opacity-50"
                      />
                      <button 
                        type="submit" 
                        disabled={isMutedAll && !canControl}
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 p-2 bg-primary text-white rounded-xl shadow-lg shadow-primary/20 hover:scale-105 active:scale-95 transition-all disabled:opacity-50"
                      >
                         <Send className="w-3.5 h-3.5" />
                      </button>
                    </div>
                 </form>
               )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

  );

  return (
    <div className="fixed inset-0 z-[500] bg-black flex flex-col md:flex-row overflow-hidden font-sans select-none">  
      {/* Settings & Moderation Modal */}
      <AnimatePresence>
        {showSettings && (
          <div className={`fixed inset-0 z-[1400] flex p-4 ${(isCinemaFullscreenActive || (isLandscapeViewport && window.innerWidth < 1024)) ? 'items-stretch justify-end' : 'items-center justify-center'}`}>
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowSettings(false)}
              className="absolute inset-0 bg-black/80 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="relative w-full max-w-lg bg-zinc-900 border border-white/10 rounded-3xl p-6 shadow-2xl flex flex-col max-h-[85vh] z-10"
            >
              <div className="flex items-center justify-between mb-6 shrink-0">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
                    <Settings className="w-4 h-4" />
                  </div>
                  <h3 className="text-lg font-black uppercase tracking-wider text-white">Room Settings</h3>
                </div>
                <Button variant="ghost" size="icon" onClick={() => setShowSettings(false)} className="text-white/40 hover:text-white rounded-xl">
                  <X className="w-5 h-5" />
                </Button>
              </div>

              <div className="flex-1 overflow-y-auto space-y-6 pr-2 custom-scrollbar">
                {/* Global Moderation Controls */}
                <div className="space-y-3">
                  <label className="text-[10px] font-black uppercase tracking-widest text-white/40 ml-1">Audience Voice & Chat Moderation</label>
                  <Button 
                    variant="outline"
                    onClick={handleToggleMuteEveryone}
                    className={`w-full rounded-2xl h-12 font-black uppercase tracking-wider text-xs border transition-all ${
                      isMutedAll 
                        ? 'text-red-400 border-red-500/40 bg-red-500/10 hover:bg-red-500/20' 
                        : 'text-white border-white/20 bg-white/5 hover:bg-white/10'
                    }`}
                  >
                    {isMutedAll ? 'Unmute Everyone (Mic & Chat)' : 'Mute Everyone (Mic & Chat)'}
                  </Button>
                  <p className="text-[9px] text-white/40 font-medium px-1">
                    When muted, audience members cannot type in chat or use Push-to-Talk. Hosts & Co-hosts can always speak.
                  </p>
                </div>

                {/* Invite & Share */}
                <div className="space-y-3">
                  <label className="text-[10px] font-black uppercase tracking-widest text-white/40 ml-1">Invite Audience</label>
                  <Button 
                    variant="outline"
                    onClick={handleCopyInviteLink}
                    className="w-full rounded-2xl h-11 font-bold border-white/10 bg-white/5 text-white hover:bg-white/10 gap-2 text-xs"
                  >
                    <Copy className="w-4 h-4 text-primary" />
                    Copy Theater Room Link
                  </Button>
                </div>

                {/* User List / Individual Moderation */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between ml-1">
                    <label className="text-[10px] font-black uppercase tracking-widest text-white/40">Users in Theater ({roomUsers.length})</label>
                  </div>
                  
                  <div className="space-y-2">
                    {roomUsers.length === 0 ? (
                      <div className="p-8 text-center bg-white/5 border border-dashed border-white/10 rounded-2xl">
                        <p className="text-[10px] font-bold text-white/30 uppercase tracking-widest">No other viewers currently in theater</p>
                      </div>
                    ) : (
                      roomUsers.map((u: any) => {
                        const isUserMuted = Boolean(roomData?.mutedUsers?.[u.uid]);
                        const isUserCoHost = Boolean(roomData?.coHosts?.[u.uid]);
                        
                        return (
                          <div key={u.uid} className="flex items-center gap-3 p-3 bg-white/5 border border-white/10 rounded-2xl group">
                            <div className="w-9 h-9 rounded-full bg-white/10 overflow-hidden shrink-0 border border-white/10">
                              {u.photo ? <img src={u.photo} className="w-full h-full object-cover" alt="" /> : <div className="w-full h-full flex items-center justify-center font-black text-white/40">{u.name[0]}</div>}
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-xs font-bold text-white truncate">{u.name}</p>
                              <div className="flex gap-2 mt-0.5">
                                {isUserCoHost && <span className="text-[8px] font-black text-primary uppercase">Co-Host</span>}
                                {isUserMuted && <span className="text-[8px] font-black text-rose-500 uppercase">Muted</span>}
                              </div>
                            </div>
                            
                            <div className="flex gap-1">
                              <Button 
                                size="sm" 
                                variant="ghost" 
                                className={`h-8 w-8 p-0 rounded-lg ${isUserMuted ? 'text-rose-500 bg-rose-500/10' : 'text-white/40 hover:text-white'}`}
                                onClick={() => moderateUser(u.uid, isUserMuted ? 'unmute' : 'mute')}
                                title={isUserMuted ? "Unmute" : "Mute"}
                              >
                                {isUserMuted ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                              </Button>
                              <Button 
                                size="sm" 
                                variant="ghost" 
                                className="h-8 w-8 p-0 text-white/40 hover:text-orange-400 rounded-lg"
                                onClick={() => moderateUser(u.uid, 'kick')}
                                title="Kick"
                              >
                                <LogOut className="w-3.5 h-3.5" />
                              </Button>
                              <Button 
                                size="sm" 
                                variant="ghost" 
                                className="h-8 w-8 p-0 text-white/40 hover:text-rose-500 rounded-lg"
                                onClick={() => moderateUser(u.uid, 'ban')}
                                title="Ban"
                              >
                                <X className="w-3.5 h-3.5" />
                              </Button>
                              {!isUserCoHost && isHost && (
                                <Button 
                                  size="sm" 
                                  variant="ghost" 
                                  className="h-8 w-8 p-0 text-white/40 hover:text-amber-400 rounded-lg"
                                  onClick={() => moderateUser(u.uid, 'cohost')}
                                  title="Appoint as Co-Host"
                                >
                                  <Crown className="w-3.5 h-3.5" />
                                </Button>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>

                {isHost && (
                  <div className="pt-6 border-t border-white/5 space-y-4 shrink-0">
                    <p className="text-[10px] text-rose-500 font-black uppercase tracking-widest text-center">Danger Zone</p>
                    <Button 
                      onClick={handleDeleteRoom}
                      className="w-full rounded-2xl h-12 font-black uppercase tracking-widest bg-rose-600 hover:bg-rose-500 text-white shadow-xl shadow-rose-600/20 text-xs"
                    >
                      Close & Delete Theater
                    </Button>
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Mobile Hamburger Navigation Drawer */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <div className="fixed inset-0 z-[1100] md:hidden flex flex-col justify-end">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsMobileMenuOpen(false)}
              className="absolute inset-0 bg-black/80 backdrop-blur-sm"
            />
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 250 }}
              className="relative bg-zinc-950 border-t border-white/10 rounded-t-3xl p-6 space-y-6 max-h-[85vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between pb-4 border-b border-white/10">
                <div className="space-y-1">
                  <h3 className="text-base font-black text-white uppercase tracking-tight line-clamp-1">{roomData?.room_name}</h3>
                  <p className="text-[10px] text-white/50 font-bold uppercase tracking-widest flex items-center gap-1.5">
                    <Crown className="w-3 h-3 text-amber-500" />
                    Host: {roomData?.host_name}
                  </p>
                </div>
                <Button variant="ghost" size="icon" onClick={() => setIsMobileMenuOpen(false)} className="text-white/60 hover:text-white rounded-full">
                  <X className="w-5 h-5" />
                </Button>
              </div>

              {/* Theater Info & Stats */}
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 bg-white/5 border border-white/10 rounded-2xl flex items-center gap-2.5">
                  <Users className="w-4 h-4 text-rose-500" />
                  <div>
                    <p className="text-[9px] font-black uppercase tracking-widest text-white/40">Audience</p>
                    <p className="text-xs font-black text-white">{viewers} Viewers</p>
                  </div>
                </div>
                <div className="p-3 bg-white/5 border border-white/10 rounded-2xl flex items-center gap-2.5">
                  <Tv className="w-4 h-4 text-purple-400" />
                  <div>
                    <p className="text-[9px] font-black uppercase tracking-widest text-white/40">Type</p>
                    <p className="text-xs font-black text-white">{isSeries ? 'Series Season' : 'Movie'}</p>
                  </div>
                </div>
              </div>

              {/* Quick Actions List */}
              <div className="space-y-2">
                <Button
                  variant="outline"
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    setShowChat(true);
                  }}
                  className="w-full h-12 rounded-2xl justify-start px-4 gap-3 bg-white/5 border-white/10 text-white font-bold text-xs"
                >
                  <MessageSquare className="w-4 h-4 text-primary" />
                  Open Live Chat & Reactions
                </Button>

                <Button
                  variant="outline"
                  onClick={handleCopyInviteLink}
                  className="w-full h-12 rounded-2xl justify-start px-4 gap-3 bg-white/5 border-white/10 text-white font-bold text-xs"
                >
                  <Share2 className="w-4 h-4 text-blue-400" />
                  Share Theater Invite Link
                </Button>

                {isSeries && canControl && currentEpIndex < episodes.length - 1 && (
                  <Button
                    onClick={() => {
                      setIsMobileMenuOpen(false);
                      handleNextEpisode();
                    }}
                    className="w-full h-12 rounded-2xl justify-start px-4 gap-3 bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs shadow-lg shadow-purple-600/20"
                  >
                    <ChevronRight className="w-4 h-4" />
                    Play Next Episode (Ep {episodes[currentEpIndex + 1]?.number || currentEpIndex + 2})
                  </Button>
                )}

                {canControl && (
                  <Button
                    variant="outline"
                    onClick={() => {
                      setIsMobileMenuOpen(false);
                      setShowSettings(true);
                    }}
                    className="w-full h-12 rounded-2xl justify-start px-4 gap-3 bg-white/5 border-white/10 text-white font-bold text-xs"
                  >
                    <Settings className="w-4 h-4 text-amber-400" />
                    Room Settings & Moderation
                  </Button>
                )}

                <Button
                  variant="ghost"
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    onLeave();
                  }}
                  className="w-full h-12 rounded-2xl justify-start px-4 gap-3 text-rose-500 hover:bg-rose-500/10 font-bold text-xs"
                >
                  <LogOut className="w-4 h-4 rotate-180" />
                  Leave Theater
                </Button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Main Video Screen Area */}
      <div 
        ref={videoContainerRef}
        onMouseMove={handleMouseMoveControls}
        className="flex-1 flex flex-col relative h-full min-h-0 bg-black overflow-hidden"
        style={(keyboardInset > 0 || isChatInputFocused) ? {
          height: (showChat && (isCinemaFullscreenActive || (isLandscapeViewport && window.innerWidth < 1024)))
            ? `calc(100dvh - ${keyboardInset}px - min(42dvh, 260px))`
            : `calc(100dvh - ${keyboardInset}px)`,
          maxHeight: (showChat && (isCinemaFullscreenActive || (isLandscapeViewport && window.innerWidth < 1024)))
            ? `calc(100dvh - ${keyboardInset}px - min(42dvh, 260px))`
            : `calc(100dvh - ${keyboardInset}px)`,
          flex: '0 0 auto'
        } : undefined}
      >
        {/* Persistent Exit Button (always visible) */}
        <div className="absolute top-3 left-3 z-[60] pointer-events-auto">
          <Button
            variant="ghost"
            size="icon"
            onClick={onLeave}
            className="text-white/90 hover:text-white hover:bg-white/10 rounded-full h-9 w-9 border border-white/10 bg-black/35 backdrop-blur-md shadow-lg"
            title="Leave room"
          >
            <LogOut className="w-4 h-4 rotate-180" />
          </Button>
        </div>

        {/* Top Header Overlay */}
        <div className={`absolute top-0 left-0 right-0 z-50 p-3 md:p-4 pl-14 md:pl-16 bg-gradient-to-b from-black/90 via-black/45 to-transparent transition-opacity duration-300 pointer-events-none ${(areControlsVisible && !controlsLocked) ? 'opacity-100' : 'opacity-0'}`}>
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 pointer-events-auto min-w-0">
              <div className="min-w-0">
                <div className="flex items-center gap-2 min-w-0">
                  <h2 className="text-white font-semibold text-sm md:text-base tracking-tight truncate">{roomData?.room_name}</h2>
                  {isSeries && (
                    <Badge className="bg-purple-600/90 text-[9px] font-semibold h-5 px-2 border-none shrink-0">Series</Badge>
                  )}
                  {isFreeRoom && (
                    <Badge variant="outline" className="text-[9px] font-semibold h-5 px-2 border-white/20 text-white/70 bg-black/20 shrink-0">Free Room</Badge>
                  )}
                </div>
                <p className="text-white/65 text-[10px] md:text-[11px] font-medium tracking-wide flex items-center gap-1.5 truncate">
                  <Crown className={`w-3 h-3 shrink-0 ${isHost ? 'text-amber-400' : 'text-sky-400'}`} />
                  <span className="truncate">{roomData?.host_name}'s theater</span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 md:gap-2.5 pointer-events-auto shrink-0">
               {isSeries && (
                  <div className="hidden lg:flex items-center gap-2 px-3 py-1.5 rounded-full bg-black/35 border border-white/10 backdrop-blur-md max-w-[260px]">
                     <Tv className="w-3.5 h-3.5 text-purple-300 shrink-0" />
                     <span className="text-[10px] font-medium text-white/90 truncate">{currentEpTitle}</span>
                  </div>
               )}
               <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-black/35 border border-white/10 backdrop-blur-md">
                  <Users className="w-3.5 h-3.5 text-rose-400" />
                  <span className="text-[10px] font-semibold text-white/90">{Math.max(viewers, 1)} {Math.max(viewers, 1) === 1 ? 'viewer' : 'viewers'}</span>
               </div>
               <Button 
                 variant="ghost" 
                 size="icon" 
                 onClick={handleToggleFullscreen} 
                 className="text-white/90 hover:text-white hover:bg-white/10 rounded-full h-9 w-9 border border-white/10 bg-black/20 backdrop-blur-md"
                 title={isCinemaFullscreenActive ? "Exit Fullscreen" : "Fullscreen"}
               >
                  {isCinemaFullscreenActive ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
               </Button>
               {canControl && (
                  <Button variant="ghost" size="icon" onClick={() => setShowSettings(true)} className="text-white/90 hover:text-white hover:bg-white/10 rounded-full flex h-9 w-9 border border-white/10 bg-black/20 backdrop-blur-md" title="Room Settings">
                     <Settings className="w-4 h-4" />
                  </Button>
               )}
               <Button variant="ghost" size="icon" onClick={() => setIsMobileMenuOpen(true)} className="md:hidden text-white/90 hover:text-white hover:bg-white/10 rounded-full h-9 w-9 border border-white/10 bg-black/20 backdrop-blur-md">
                  <Menu className="w-5 h-5" />
               </Button>
            </div>
          </div>
        </div>

        {/* Video Player Display */}
        <div 
          ref={videoContainerRef}
          className={`flex-1 bg-black flex items-center justify-center relative overflow-hidden group transition-all duration-300 ${
            isLandscapeForced ? 'fixed z-[1200] bg-black' : ''
          }`}
          style={isLandscapeForced ? {
            top: '50%',
            left: '50%',
            width: '100dvh',
            height: '100dvw',
            transform: 'translate(-50%, -50%) rotate(90deg)',
            transformOrigin: 'center center',
          } : undefined}
          onClick={(e) => {
            const target = e.target as HTMLElement;
            if (target.closest('button, input, [role="button"], a, .no-surface-toggle')) return;
            if (!areControlsVisible) {
              setAreControlsVisible(true);
              if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
              controlsTimeoutRef.current = setTimeout(() => {
                if (!isUserScrubbing && !controlsLocked) setAreControlsVisible(false);
              }, 2000);
            }
          }}
        >
           {isResolvingStream ? (
             <div className="flex flex-col items-center gap-4">
                <Loader2 className="w-10 h-10 text-primary animate-spin" />
                <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Securing High-Speed Stream...</p>
             </div>
           ) : currentVideoSrc ? (
             <>
               <video
                 key={currentVideoSrc}
                 ref={videoRef}
                 className="w-full h-full object-contain cursor-pointer"
                 playsInline
                 onTimeUpdate={handleNativeTimeUpdate}
                 onLoadedMetadata={handleNativeLoadedMetadata}
                 onPlay={handleNativePlay}
                 onPause={handleNativePause}
                 onSeeked={handleNativeSeeked}
                 onError={handleVideoError}
                 onClick={(e) => {
                   if (!areControlsVisible) {
                     e.stopPropagation();
                     setAreControlsVisible(true);
                     if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
                     controlsTimeoutRef.current = setTimeout(() => {
                       if (!isUserScrubbing && !controlsLocked) setAreControlsVisible(false);
                     }, 2000);
                     return;
                   }
                   if (controlsLocked) {
                     handlePlayerSurfaceClick();
                     return;
                   }
                   if (document.fullscreenElement || isCinemaFullscreenActive) {
                     handlePlayerSurfaceClick();
                     return;
                   }
                   if (canControl) handleHostPlayPause();
                   else handlePlayerSurfaceClick();
                 }}
               >
                 <source src={currentVideoSrc} type="video/mp4" />
                 <source src={currentVideoSrc} type="video/webm" />
                 <source src={currentVideoSrc} type="video/ogg" />
                 Your browser does not support the video tag.
               </video>

               {/* Netflix-style Center Transport (Landscape/Fullscreen) */}
               {(isCinemaFullscreenActive || (isLandscapeViewport && typeof window !== 'undefined' && window.innerWidth < 1024)) && !controlsLocked && (
                 <div className={`absolute inset-0 z-30 flex items-center justify-center pointer-events-none transition-opacity duration-300 ${areControlsVisible ? 'opacity-100' : 'opacity-0'}`}>
                   <div className="flex items-center justify-center gap-10 sm:gap-16 pointer-events-auto">
                     <button
                       onClick={() => canControl && handleSkipTime(-10)}
                       className={`relative h-14 w-14 sm:h-16 sm:w-16 rounded-full text-white/90 hover:bg-white/10 transition-colors inline-flex items-center justify-center ${!canControl ? 'opacity-40 cursor-default' : ''}`}
                       title="Rewind 10 seconds"
                     >
                       <RotateCcw className="w-8 h-8 sm:w-9 sm:h-9" />
                       <span className="absolute text-[10px] sm:text-[11px] font-bold leading-none">10</span>
                     </button>

                     <button
                       onClick={() => canControl ? handleHostPlayPause() : undefined}
                       className={`w-16 h-16 sm:w-20 sm:h-20 shrink-0 aspect-square rounded-full bg-white/95 text-black hover:scale-105 inline-flex items-center justify-center shadow-2xl transition-transform active:scale-95 ${!canControl ? 'opacity-80' : ''}`}
                       title={isPlayingLocal ? 'Pause' : 'Play'}
                     >
                       {isPlayingLocal ? <Pause className="w-7 h-7 sm:w-8 sm:h-8 fill-current" /> : <Play className="w-7 h-7 sm:w-8 sm:h-8 fill-current ml-1" />}
                     </button>

                     <button
                       onClick={() => canControl && handleSkipTime(10)}
                       className={`relative h-14 w-14 sm:h-16 sm:w-16 rounded-full text-white/90 hover:bg-white/10 transition-colors inline-flex items-center justify-center ${!canControl ? 'opacity-40 cursor-default' : ''}`}
                       title="Forward 10 seconds"
                     >
                       <RotateCw className="w-8 h-8 sm:w-9 sm:h-9" />
                       <span className="absolute text-[10px] sm:text-[11px] font-bold leading-none">10</span>
                     </button>
                   </div>
                 </div>
               )}

               {/* Autoplay blocked (mobile/browser policy) */}
               {!videoError && autoplayBlocked && roomState?.status === 'playing' && (
                 <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/45 p-6">
                   <button
                     type="button"
                     onClick={() => {
                       const v = videoRef.current;
                       if (!v) return;
                       v.play().then(() => setAutoplayBlocked(false)).catch(() => setAutoplayBlocked(true));
                     }}
                     className="px-5 py-3 rounded-2xl bg-white text-black font-black text-sm shadow-xl hover:scale-[1.02] transition-transform"
                   >
                     Tap to Play
                   </button>
                 </div>
               )}

               {/* Video Error Screen */}
               {videoError && (
                 <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-black/90 p-8 text-center gap-4 backdrop-blur-md">
                    <div className="w-14 h-14 rounded-2xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-500 shadow-xl shadow-rose-500/10">
                      <Tv className="w-7 h-7" />
                    </div>
                    <div className="space-y-1 max-w-md">
                      <p className="text-white font-black uppercase tracking-wider text-xs">{videoError}</p>
                      <p className="text-white/50 text-[10px] font-medium">The uploaded media source is taking longer to respond or is temporarily unreachable.</p>
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-2 mt-2">
                      <Button 
                        variant="outline" 
                        onClick={() => {
                          setVideoError(null);
                          if (rawVideoSrc) {
                            setResolvedVideoSrc(null);
                          }
                          if (videoRef.current) {
                            videoRef.current.load();
                            videoRef.current.play().catch(() => {});
                          }
                        }} 
                        className="border-white/10 text-white hover:bg-white/10 rounded-xl text-[10px] font-black uppercase tracking-wider h-9 px-4"
                      >
                        Retry Stream
                      </Button>
                      {roomData?.trailer_url && roomData.trailer_url !== currentVideoSrc && (
                        <Button
                          variant="secondary"
                          onClick={() => {
                            setVideoError(null);
                            setResolvedVideoSrc(roomData.trailer_url);
                          }}
                          className="bg-purple-600 hover:bg-purple-500 text-white rounded-xl text-[10px] font-black uppercase tracking-wider h-9 px-4"
                        >
                          Play Trailer Preview
                        </Button>
                      )}
                      {canControl && (
                        <Button
                          variant="ghost"
                          onClick={() => setShowSettings(true)}
                          className="text-white/70 hover:text-white hover:bg-white/10 rounded-xl text-[10px] font-black uppercase tracking-wider h-9 px-4"
                        >
                          Room Settings
                        </Button>
                      )}
                    </div>
                 </div>
               )}
             </>
           ) : (
             <div className="flex flex-col items-center gap-4">
                <Loader2 className="w-10 h-10 text-primary animate-spin" />
                <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Initializing Stream Cores...</p>
             </div>
           )}

           {/* Controls Lock Overlay */}
           {controlsLocked && (
             <div className="absolute inset-0 z-50 pointer-events-none">
               <div className={`absolute top-4 right-4 pointer-events-auto transition-opacity duration-300 ${areControlsVisible ? 'opacity-100' : 'opacity-0'}`}>
                 <button
                   onClick={() => setControlsLocked(false)}
                   className="flex items-center gap-2 px-3 py-2 rounded-full bg-black/55 border border-white/15 text-white backdrop-blur-md shadow-lg hover:bg-black/70 transition-colors"
                   title="Unlock controls"
                 >
                   <Lock className="w-4 h-4 text-amber-300" />
                   <span className="text-[11px] font-semibold">Tap to unlock</span>
                 </button>
               </div>
             </div>
           )}

           {/* Professional Custom Control Bar */}
           <div className={`absolute bottom-0 left-0 right-0 p-2 sm:p-3 md:p-4 bg-gradient-to-t from-black/95 via-black/60 to-transparent transition-opacity duration-300 z-40 ${(areControlsVisible && !controlsLocked) ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}>
              <div className={`flex flex-col ${ (isCinemaFullscreenActive || (isLandscapeViewport && typeof window !== 'undefined' && window.innerWidth < 1024)) ? 'gap-1.5 max-w-6xl px-1 sm:px-2' : 'gap-3 max-w-5xl rounded-2xl border border-white/10 bg-black/30 backdrop-blur-md p-2.5 sm:p-3 md:p-4 shadow-[0_8px_30px_rgba(0,0,0,0.35)] overflow-hidden'} mx-auto w-full`}>
                 {/* Next Episode Button for Series */}
                 {isSeries && canControl && (
                    <div className={`flex ${(isCinemaFullscreenActive || (isLandscapeViewport && typeof window !== 'undefined' && window.innerWidth < 1024)) ? 'justify-end' : 'justify-center'}`}>
                       <Button
                         onClick={handleNextEpisode}
                         disabled={currentEpIndex >= episodes.length - 1}
                         className={`${(isCinemaFullscreenActive || (isLandscapeViewport && typeof window !== 'undefined' && window.innerWidth < 1024)) ? 'h-8 px-3 text-[10px] bg-white/10 hover:bg-white/20 border border-white/10 shadow-none' : 'bg-purple-600 hover:bg-purple-500 shadow-lg shadow-purple-600/20 h-8 md:h-9 px-4 text-[9px] md:text-[10px]'} text-white font-semibold tracking-wide gap-2 rounded-xl`}
                       >
                         Next Episode <ChevronRight className="w-4 h-4" />
                       </Button>
                    </div>
                 )}

                 {/* Interactive Scrubber Bar */}
                 <div className="flex items-center gap-2 sm:gap-3">
                    <span className="text-[10px] sm:text-[11px] font-mono text-white/80 min-w-[38px] text-right">
                       {formatTime(displayCurrentTime)}
                    </span>

                    <div className="relative flex-1 group/bar py-1.5 flex items-center">
                       <input
                         type="range"
                         min={0}
                         max={duration || 100}
                         step={0.5}
                         disabled={!canControl}
                         value={displayCurrentTime}
                         onChange={(e) => handleSeekChange(parseFloat(e.target.value))}
                         onMouseUp={(e) => handleSeekCommit(parseFloat((e.target as HTMLInputElement).value))}
                         onTouchEnd={(e) => handleSeekCommit(parseFloat((e.target as HTMLInputElement).value))}
                         className={`w-full h-1.5 bg-white/20 rounded-full appearance-none outline-none accent-primary cursor-pointer ${!canControl && 'cursor-default opacity-80'}`}
                         style={{
                           background: `linear-gradient(to right, #22c55e ${progressPercent}%, rgba(255,255,255,0.2) ${progressPercent}%)`
                         }}
                       />
                    </div>

                    <span className="text-[10px] sm:text-[11px] font-mono text-white/70 min-w-[38px]">
                       {formatTime(duration)}
                    </span>
                 </div>

                 {/* Control Action Buttons */}
                 <div className="flex flex-col gap-2">
                    {(isCinemaFullscreenActive || (isLandscapeViewport && typeof window !== 'undefined' && window.innerWidth < 1024)) ? (
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <button
                            onClick={handleToggleAudioMute}
                            className={`h-9 flex items-center gap-1.5 px-2.5 rounded-xl border transition-all shrink-0 ${
                              isAudioMuted || volume === 0
                                ? 'bg-rose-500/10 border-rose-500/30 text-rose-400'
                                : 'bg-white/5 border-white/10 text-white/80 hover:text-white hover:bg-white/10'
                            }`}
                            title={isAudioMuted || volume === 0 ? 'Unmute' : 'Mute'}
                          >
                             {isAudioMuted || volume === 0 ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                             <span className={`hidden sm:inline text-[10px] font-semibold tracking-wide ${isAudioMuted || volume === 0 ? 'text-rose-400' : ''}`}>
                               {isAudioMuted || volume === 0 ? 'Muted' : 'Mute'}
                             </span>
                          </button>
                          <input
                            type="range"
                            min={0}
                            max={1}
                            step={0.05}
                            value={isAudioMuted ? 0 : volume}
                            onChange={(e) => handleVolumeChange(parseFloat(e.target.value))}
                            className="w-16 sm:w-24 h-1 bg-white/20 rounded-full appearance-none accent-primary cursor-pointer"
                          />
                        </div>

                        <div className="flex items-center gap-2 shrink-0 ml-auto">
                          <button
                            onClick={() => {
                              requestSync();
                              if (videoRef.current && roomState) {
                                isProgrammaticUpdateRef.current = true;
                                const v = videoRef.current;
                                if (typeof roomState.movieTime === 'number') v.currentTime = roomState.movieTime;
                                if (roomState.status === 'playing') v.play().catch(() => {});
                                else v.pause();
                                setTimeout(() => { isProgrammaticUpdateRef.current = false; }, 350);
                              }
                              toast.success(isOutOfSync ? 'Syncing to host playback...' : 'Already in sync');
                            }}
                            className={`h-8 px-3 rounded-full border transition-colors text-[10px] font-semibold tracking-wide shrink-0 ${
                              isOutOfSync
                                ? 'bg-amber-500/15 border-amber-500/35 text-amber-300 hover:bg-amber-500/25'
                                : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/20'
                            }`}
                            title={isOutOfSync ? 'Sync now' : 'In sync'}
                          >
                            {isOutOfSync ? 'Not in sync' : 'In sync'}
                          </button>

                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={toggleChatVisibility}
                            className="text-white/75 hover:text-white hover:bg-white/10 rounded-xl h-9 w-9 inline-flex border border-white/10 bg-white/5 shrink-0"
                            title={showChat ? "Hide Chat" : "Show Chat"}
                          >
                             <MessageSquare className="w-4 h-4" />
                          </Button>

                          {Math.max(viewers, 1) <= 1 && (
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => {
                                setControlsLocked((v) => {
                                  const next = !v;
                                  if (next) {
                                    setAreControlsVisible(true);
                                    if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
                                    controlsTimeoutRef.current = setTimeout(() => setAreControlsVisible(false), 2000);
                                  } else {
                                    setAreControlsVisible(true);
                                  }
                                  return next;
                                });
                              }}
                              className={`rounded-xl h-9 w-9 shrink-0 border ${controlsLocked ? 'bg-amber-500/20 text-amber-300 hover:bg-amber-500/30 border-amber-500/30' : 'text-white/75 hover:text-white hover:bg-white/10 border-white/10 bg-white/5'}`}
                              title={controlsLocked ? "Unlock Controls" : "Lock Controls"}
                            >
                               {controlsLocked ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
                            </Button>
                          )}

                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={handleToggleFullscreen}
                            className={`text-white/85 hover:text-white hover:bg-white/10 rounded-xl h-9 w-9 shrink-0 border border-white/10 bg-white/5 ${isCinemaFullscreenActive ? 'bg-white/10' : ''}`}
                            title={isCinemaFullscreenActive ? "Exit Fullscreen" : "Fullscreen"}
                          >
                             {isCinemaFullscreenActive ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="grid grid-cols-[auto_1fr_auto] items-center gap-2">
                         <div className="flex items-center justify-start min-w-[44px]">
                           {canControl ? (
                             <button
                               onClick={() => handleHostPlayPause()}
                               className="w-11 h-11 shrink-0 aspect-square rounded-full bg-primary hover:bg-primary/90 text-white inline-flex items-center justify-center shadow-lg shadow-primary/30 transition-transform active:scale-95"
                               title={isPlayingLocal ? 'Pause Theater' : 'Play Theater'}
                             >
                                {isPlayingLocal ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
                             </button>
                           ) : (
                             <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white/5 border border-white/10 shrink-0">
                                <Radio className="w-3.5 h-3.5 text-rose-500 animate-pulse" />
                                <span className="text-[10px] font-semibold tracking-wide text-white/75">Synced</span>
                             </div>
                           )}
                         </div>

                         <div className="flex items-center justify-center gap-2 sm:gap-3 min-w-0">
                           {canControl && (
                             <button
                               onClick={() => handleSkipTime(-10)}
                               className="relative h-11 w-10 shrink-0 rounded-xl text-white/75 hover:text-white hover:bg-white/10 transition-colors inline-flex items-center justify-center border border-white/10 bg-white/5"
                               title="Rewind 10 seconds"
                             >
                                <RotateCcw className="w-5 h-5" />
                                <span className="absolute text-[8px] font-bold leading-none">10</span>
                             </button>
                           )}

                           {canControl && (
                             <button
                               onClick={() => handleSkipTime(10)}
                               className="relative h-11 w-10 shrink-0 rounded-xl text-white/75 hover:text-white hover:bg-white/10 transition-colors inline-flex items-center justify-center border border-white/10 bg-white/5"
                               title="Forward 10 seconds"
                             >
                                <RotateCw className="w-5 h-5" />
                                <span className="absolute text-[8px] font-bold leading-none">10</span>
                             </button>
                           )}
                         </div>

                         <div className="flex items-center justify-end min-w-[44px]">
                           <button
                             onClick={() => {
                               requestSync();
                               if (videoRef.current && roomState) {
                                 isProgrammaticUpdateRef.current = true;
                                 const v = videoRef.current;
                                 if (typeof roomState.movieTime === 'number') v.currentTime = roomState.movieTime;
                                 if (roomState.status === 'playing') v.play().catch(() => {});
                                 else v.pause();
                                 setTimeout(() => { isProgrammaticUpdateRef.current = false; }, 350);
                               }
                               toast.success(isOutOfSync ? 'Syncing to host playback...' : 'Already in sync');
                             }}
                             className={`h-9 px-2.5 rounded-xl border transition-colors text-[10px] font-semibold tracking-wide shrink-0 ${
                               isOutOfSync
                                 ? 'bg-amber-500/15 border-amber-500/35 text-amber-300 hover:bg-amber-500/25'
                                 : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/20'
                             }`}
                             title={isOutOfSync ? 'Sync now' : 'In sync'}
                           >
                             {isOutOfSync ? 'Not in sync' : 'In sync'}
                           </button>
                         </div>
                      </div>
                    )}

                    {!(isCinemaFullscreenActive || (isLandscapeViewport && typeof window !== 'undefined' && window.innerWidth < 1024)) && (
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                           <button
                             onClick={handleToggleAudioMute}
                             className={`h-9 flex items-center gap-1.5 px-2.5 rounded-xl border transition-all shrink-0 ${
                               isAudioMuted || volume === 0
                                 ? 'bg-rose-500/10 border-rose-500/30 text-rose-400'
                                 : 'bg-white/5 border-white/10 text-white/80 hover:text-white hover:bg-white/10'
                             }`}
                             title={isAudioMuted || volume === 0 ? 'Unmute' : 'Mute'}
                           >
                              {isAudioMuted || volume === 0 ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                              <span className={`hidden sm:inline text-[10px] font-semibold tracking-wide ${isAudioMuted || volume === 0 ? 'text-rose-400' : ''}`}>
                                {isAudioMuted || volume === 0 ? 'Muted' : 'Mute'}
                              </span>
                           </button>
                           <input
                             type="range"
                             min={0}
                             max={1}
                             step={0.05}
                             value={isAudioMuted ? 0 : volume}
                             onChange={(e) => handleVolumeChange(parseFloat(e.target.value))}
                             className="w-16 sm:w-20 md:w-24 h-1 bg-white/20 rounded-full appearance-none accent-primary cursor-pointer"
                           />
                        </div>

                        <div className="flex items-center gap-2 shrink-0 ml-auto">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={toggleChatVisibility}
                            className="text-white/75 hover:text-white hover:bg-white/10 rounded-xl h-9 w-9 inline-flex border border-white/10 bg-white/5 shrink-0"
                            title={showChat ? "Hide Chat" : "Show Chat"}
                          >
                             <MessageSquare className="w-4 h-4" />
                          </Button>

                          {Math.max(viewers, 1) <= 1 && (
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => {
                                setControlsLocked((v) => {
                                  const next = !v;
                                  if (next) {
                                    setAreControlsVisible(true);
                                    if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
                                    controlsTimeoutRef.current = setTimeout(() => setAreControlsVisible(false), 2000);
                                  } else {
                                    setAreControlsVisible(true);
                                  }
                                  return next;
                                });
                              }}
                              className={`rounded-xl h-9 w-9 shrink-0 border ${controlsLocked ? 'bg-amber-500/20 text-amber-300 hover:bg-amber-500/30 border-amber-500/30' : 'text-white/75 hover:text-white hover:bg-white/10 border-white/10 bg-white/5'}`}
                              title={controlsLocked ? "Unlock Controls" : "Lock Controls"}
                            >
                               {controlsLocked ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
                            </Button>
                          )}

                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={handleToggleFullscreen}
                            className={`text-white/85 hover:text-white hover:bg-white/10 rounded-xl h-9 w-9 shrink-0 border border-white/10 bg-white/5 ${isCinemaFullscreenActive ? 'bg-white/10' : ''}`}
                            title={isCinemaFullscreenActive ? "Exit Fullscreen" : "Fullscreen"}
                          >
                             {isCinemaFullscreenActive ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
                          </Button>
                        </div>
                      </div>
                    )}
                 </div>
              </div>
           </div>

               {isCinemaFullscreenActive && chatPanel}

           {/* Floating Emoji Reactions */}
           <div className="absolute inset-0 pointer-events-none z-[45] overflow-hidden">
             {floatingReactions.map((r) => (
               <div
                 key={r.id}
                 className="absolute bottom-10 text-3xl md:text-4xl"
                 style={{
                   left: `${r.left}%`,
                   animation: `cinemaFloatUp ${r.duration}s ease-out forwards`,
                   transform: `translateX(${r.drift}px)`,
                   filter: 'drop-shadow(0 6px 10px rgba(0,0,0,0.45))',
                 }}
               >
                 {r.emoji}
               </div>
             ))}
           </div>

           <style>{`
             @keyframes cinemaFloatUp {
               0% { opacity: 0; transform: translateY(20px) scale(0.85); }
               10% { opacity: 1; }
               100% { opacity: 0; transform: translateY(-65vh) scale(1.25); }
             }
           `}</style>

           {/* Watermark Logo */}
           <div className="absolute bottom-6 right-6 opacity-20 pointer-events-none select-none hidden md:block">
              <img src="/logo.png" className="w-10 h-10" alt="StreamAura" />
           </div>
        </div>

        {/* Mobile Bottom Voice / Chat Bar */}
        <div className="md:hidden p-3 bg-zinc-950 border-t border-white/10 flex items-center justify-between gap-3">
           <div className="flex items-center gap-2">
              {isVoiceEligible ? (
                isMutedAll && !canControl ? (
                  <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-rose-500/10 border border-rose-500/20 text-rose-400 text-[9px] font-black uppercase">
                    <MicOff className="w-3.5 h-3.5" />
                    <span>🔒 Muted by Host</span>
                  </div>
                ) : (
                  <button 
                    onPointerDown={(e) => {
                      e.preventDefault();
                      startPushToTalk();
                    }}
                    onPointerUp={(e) => {
                      e.preventDefault();
                      stopPushToTalk();
                    }}
                    onPointerCancel={(e) => {
                      e.preventDefault();
                      stopPushToTalk();
                    }}
                    onContextMenu={(e) => e.preventDefault()}
                    className={`flex items-center gap-2 px-3.5 py-2 rounded-xl font-black text-[10px] uppercase tracking-wider transition-all select-none ${
                      isLocalTalking 
                        ? 'bg-rose-500 text-white shadow-lg shadow-rose-500/30 ring-2 ring-rose-400/50 scale-105' 
                        : 'bg-primary/20 text-primary border border-primary/30 active:bg-primary active:text-white'
                    }`}
                  >
                     <Mic className={`w-3.5 h-3.5 ${isLocalTalking ? 'animate-pulse' : ''}`} />
                     <span>{isLocalTalking ? 'Speaking...' : 'Hold to Talk'}</span>
                  </button>
                )
              ) : (
                <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/5 text-white/40 text-[9px] font-black uppercase">
                  <MicOff className="w-3.5 h-3.5" />
                  <span>Voice Off (Free)</span>
                </div>
              )}
           </div>
           <button onClick={() => setShowChat(!showChat)} className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/5 border border-white/10 text-white font-black text-[10px] uppercase">
              <MessageSquare className="w-3.5 h-3.5 text-primary" />
              <span>{showChat ? 'Hide Chat' : 'Open Chat'}</span>
           </button>
        </div>
      </div>

      {!isCinemaFullscreenActive && chatPanel}

      {/* Custom Delete Confirmation Modal */}
      {showDeleteConfirm && createPortal(
        <div 
          onClick={() => !isDeleting && setShowDeleteConfirm(false)}
          className="fixed inset-0 z-[5000] flex items-center justify-center p-4 bg-black/90 backdrop-blur-md font-sans cursor-pointer"
        >
           <motion.div 
            onClick={(e) => e.stopPropagation()}
            initial={{ scale: 0.9, opacity: 0, y: 20 }} 
            animate={{ scale: 1, opacity: 1, y: 0 }} 
            className="w-full max-w-sm bg-zinc-900 border border-white/10 rounded-[2rem] p-8 text-center space-y-6 shadow-2xl cursor-default"
           >
              <div className="w-16 h-16 rounded-full bg-rose-500/10 flex items-center justify-center mx-auto border border-rose-500/20">
                 <Trash2 className="text-rose-500 w-8 h-8" />
              </div>
              <div className="space-y-2">
                 <h3 className="text-xl font-black uppercase text-white tracking-tighter">Close Theater?</h3>
                 <p className="text-xs text-white/40 font-medium uppercase leading-relaxed tracking-wider">
                   This will end the screening for all viewers and remove the room from the active theaters list.
                 </p>
              </div>
              <div className="flex flex-col gap-3">
                 <Button 
                   onClick={confirmDeleteRoom} 
                   disabled={isDeleting}
                   className="w-full bg-rose-600 hover:bg-rose-500 text-white h-12 font-black uppercase text-[10px] shadow-lg shadow-rose-600/20 rounded-2xl"
                 >
                   {isDeleting ? (
                     <>
                       <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                       Ending Session...
                     </>
                   ) : (
                     'End & Delete Theater'
                   )}
                 </Button>
                 <Button 
                   variant="ghost" 
                   disabled={isDeleting}
                   onClick={() => setShowDeleteConfirm(false)} 
                   className="w-full h-11 text-[10px] font-black uppercase border border-white/5 hover:bg-white/5 text-white/60 rounded-2xl"
                 >
                   Keep Streaming
                 </Button>
              </div>
           </motion.div>
        </div>, 
        document.body
      )}
    </div>
  );
};

