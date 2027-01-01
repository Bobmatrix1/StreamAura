import { useEffect, useRef, useState } from 'react';
import { Play, Pause, Volume2, VolumeX, Maximize, Minimize, RotateCcw, RotateCw, Loader2, AlertTriangle } from 'lucide-react';

interface Props {
  src: string;
  poster?: string;
  title?: string;
  autoPlay?: boolean;
  onClose?: () => void;
}

const formatTime = (seconds: number) => {
  if (!seconds || isNaN(seconds)) return '0:00';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  if (h > 0) return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  return `${m}:${s.toString().padStart(2, '0')}`;
};

export function SoloVideoPlayer({ src, poster, title, autoPlay = true, onClose }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const hideTimer = useRef<number | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const [isBuffering, setIsBuffering] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isLandscapeForced, setIsLandscapeForced] = useState(false);

  const showControlsTemporarily = () => {
    setShowControls(true);
    if (hideTimer.current) window.clearTimeout(hideTimer.current);
    hideTimer.current = window.setTimeout(() => {
      if (videoRef.current && !videoRef.current.paused) setShowControls(false);
    }, 2200);
  };

  useEffect(() => {
    showControlsTemporarily();
    return () => { if (hideTimer.current) window.clearTimeout(hideTimer.current); };
  }, []);

  useEffect(() => {
    const onFs = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  useEffect(() => {
    setError(null);
    setCurrentTime(0);
    setDuration(0);
    setIsPlaying(false);
  }, [src]);

  const togglePlay = async () => {
    const v = videoRef.current;
    if (!v) return;
    try {
      if (v.paused) await v.play();
      else v.pause();
    } catch (e: any) {
      setError(e?.message || 'Playback failed.');
    }
    showControlsTemporarily();
  };

  const skip = (delta: number) => {
    const v = videoRef.current;
    if (!v) return;
    const next = Math.min(Math.max(0, v.currentTime + delta), duration || v.duration || 0);
    v.currentTime = next;
    setCurrentTime(next);
    showControlsTemporarily();
  };

  const onSeek = (value: number) => {
    const v = videoRef.current;
    if (!v) return;
    v.currentTime = value;
    setCurrentTime(value);
    showControlsTemporarily();
  };

  const toggleMute = () => {
    const v = videoRef.current;
    if (!v) return;
    const next = !muted;
    v.muted = next;
    setMuted(next);
    showControlsTemporarily();
  };

  const onVolume = (value: number) => {
    const v = videoRef.current;
    if (!v) return;
    v.volume = value;
    setVolume(value);
    const nextMuted = value === 0;
    v.muted = nextMuted;
    setMuted(nextMuted);
    showControlsTemporarily();
  };

  const toggleFullscreen = async () => {
    const el = containerRef.current as any;
    const doc = document as any;
    const isActive = !!document.fullscreenElement || isLandscapeForced;
    try {
      if (!isActive) {
        if (el?.requestFullscreen) await el.requestFullscreen();
        else if (el?.webkitRequestFullscreen) await el.webkitRequestFullscreen();
        try {
          const orientation: any = (screen as any).orientation;
          if (orientation?.lock) await orientation.lock('landscape');
        } catch {
          // iOS/PWA fallback: force landscape presentation
          setIsLandscapeForced(true);
        }
      } else {
        if (document.fullscreenElement && document.exitFullscreen) await document.exitFullscreen();
        else if (doc.webkitExitFullscreen) await doc.webkitExitFullscreen();
        try {
          const orientation: any = (screen as any).orientation;
          if (orientation?.unlock) orientation.unlock();
        } catch {}
        setIsLandscapeForced(false);
      }
    } catch {
      setIsLandscapeForced(v => !v);
    }
    showControlsTemporarily();
  };

  const progress = duration ? (currentTime / duration) * 100 : 0;

  return (
    <div
      ref={containerRef}
      className={`relative bg-black overflow-hidden group ${isLandscapeForced ? 'fixed inset-0 z-[100000]' : 'w-full h-full'}`}
      style={isLandscapeForced ? { width: '100vw', height: '100dvh' } : undefined}
      onMouseMove={showControlsTemporarily}
      onTouchStart={showControlsTemporarily}
      onClick={showControlsTemporarily}
    >
      <video
        ref={videoRef}
        src={src}
        poster={poster}
        autoPlay={autoPlay}
        playsInline
        webkit-playsinline="true"
        preload="metadata"
        className="w-full h-full object-contain bg-black"
        onPlay={() => { setIsPlaying(true); setIsBuffering(false); }}
        onPause={() => setIsPlaying(false)}
        onTimeUpdate={(e) => setCurrentTime((e.target as HTMLVideoElement).currentTime)}
        onLoadedMetadata={(e) => setDuration((e.target as HTMLVideoElement).duration || 0)}
        onDurationChange={(e) => setDuration((e.target as HTMLVideoElement).duration || 0)}
        onWaiting={() => setIsBuffering(true)}
        onCanPlay={() => setIsBuffering(false)}
        onPlaying={() => setIsBuffering(false)}
        onError={() => {
          setIsBuffering(false);
          setIsPlaying(false);
          setError('This video could not be played on this device. If this is an iPhone, the file may need H.264/AAC MP4 (web-compatible) encoding.');
        }}
      />

      {/* Tap/click center area */}
      <button
        type="button"
        aria-label={isPlaying ? 'Pause' : 'Play'}
        onClick={(e) => { e.stopPropagation(); togglePlay(); }}
        className="absolute inset-0 z-10"
      />

      {(isBuffering || !!error) && (
        <div className="absolute inset-0 z-20 flex items-center justify-center pointer-events-none">
          {error ? (
            <div className="max-w-md mx-6 rounded-2xl bg-black/75 border border-rose-500/30 p-4 text-center pointer-events-auto">
              <AlertTriangle className="w-8 h-8 text-rose-400 mx-auto mb-2" />
              <p className="text-sm font-semibold text-white">Playback error</p>
              <p className="text-xs text-white/70 mt-1">{error}</p>
            </div>
          ) : (
            <div className="w-14 h-14 rounded-full bg-black/50 border border-white/10 flex items-center justify-center">
              <Loader2 className="w-7 h-7 text-white animate-spin" />
            </div>
          )}
        </div>
      )}

      {/* Top bar */}
      <div className={`absolute top-0 left-0 right-0 z-30 p-3 sm:p-4 bg-gradient-to-b from-black/80 to-transparent transition-opacity duration-300 ${showControls ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}>
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-white font-bold text-sm sm:text-base truncate">{title || 'Now Playing'}</p>
            <p className="text-white/50 text-[10px] sm:text-xs">Solo Player</p>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); onClose(); }}
              className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold border border-white/10"
            >
              Close
            </button>
          )}
        </div>
      </div>

      {/* Controls */}
      <div className={`absolute bottom-0 left-0 right-0 z-30 p-3 sm:p-4 bg-gradient-to-t from-black/90 via-black/55 to-transparent transition-opacity duration-300 ${showControls ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}>
        <div className="max-w-5xl mx-auto">
          <div className="flex items-center gap-2 sm:gap-3 mb-3">
            <span className="text-[10px] sm:text-xs font-mono text-white/80 min-w-[42px]">{formatTime(currentTime)}</span>
            <div className="relative flex-1 h-5 flex items-center">
              <input
                type="range"
                min={0}
                max={duration || 0}
                step={0.1}
                value={Math.min(currentTime, duration || 0)}
                onChange={(e) => { e.stopPropagation(); onSeek(parseFloat(e.target.value)); }}
                onClick={(e) => e.stopPropagation()}
                className="w-full h-1.5 rounded-full appearance-none cursor-pointer"
                style={{ background: `linear-gradient(to right, #a855f7 ${progress}%, rgba(255,255,255,0.2) ${progress}%)` }}
              />
            </div>
            <span className="text-[10px] sm:text-xs font-mono text-white/60 min-w-[42px] text-right">{formatTime(duration)}</span>
          </div>

          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 sm:gap-3">
              <button type="button" onClick={(e) => { e.stopPropagation(); toggleMute(); }} className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center border border-white/10" title={muted ? 'Unmute' : 'Mute'}>
                {muted || volume === 0 ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
              <input type="range" min={0} max={1} step={0.05} value={muted ? 0 : volume} onChange={(e) => { e.stopPropagation(); onVolume(parseFloat(e.target.value)); }} onClick={(e) => e.stopPropagation()} className="hidden sm:block w-24 h-1 bg-white/20 rounded-full appearance-none cursor-pointer" />
            </div>

            <div className="flex items-center gap-2 sm:gap-3">
              <button type="button" onClick={(e) => { e.stopPropagation(); skip(-10); }} className="relative w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center border border-white/10" title="Rewind 10s">
                <RotateCcw className="w-5 h-5" />
                <span className="absolute text-[8px] font-black leading-none">10</span>
              </button>
              <button type="button" onClick={(e) => { e.stopPropagation(); togglePlay(); }} className="w-14 h-14 rounded-full bg-white text-black hover:scale-105 transition-transform flex items-center justify-center shadow-lg" title={isPlaying ? 'Pause' : 'Play'}>
                {isPlaying ? <Pause className="w-6 h-6 fill-current" /> : <Play className="w-6 h-6 fill-current ml-0.5" />}
              </button>
              <button type="button" onClick={(e) => { e.stopPropagation(); skip(10); }} className="relative w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center border border-white/10" title="Forward 10s">
                <RotateCw className="w-5 h-5" />
                <span className="absolute text-[8px] font-black leading-none">10</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button type="button" onClick={(e) => { e.stopPropagation(); toggleFullscreen(); }} className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center border border-white/10" title={(isFullscreen || isLandscapeForced) ? 'Exit fullscreen' : 'Fullscreen'}>
                {(isFullscreen || isLandscapeForced) ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
