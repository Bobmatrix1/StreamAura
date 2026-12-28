/**
 * Download Context
 */

import React, { createContext, useContext, useState, useCallback, useRef, type ReactNode, useEffect } from 'react';
import type { 
  DownloadItem, 
  VideoInfo, 
  MusicInfo, 
  VideoQuality, 
  AudioQuality,
  HistoryItem
} from '@/types';
import { useToast } from './ToastContext';
import { useAuth } from './AuthContext';
import { saveDownloadHistory, logMediaInteraction, getUserHistory } from '@/lib/firebase';
import mediaApi, { API_BASE_URL } from '@/api/mediaApi';
import { setDownloadingActive } from '@/lib/appLifecycle';
import { 
  showDownloadStartingNotification, 
  updateDownloadProgressNotification, 
  showDownloadCompleteNotification, 
  showDownloadFailedNotification,
  createInAppDownloadNotification 
} from '@/lib/downloadNotification';

interface DownloadContextType {
  queue: DownloadItem[];
  addToQueue: (urls: string[]) => void;
  removeFromQueue: (id: string) => void;
  clearQueue: () => void;
  startDownload: (id: string, quality?: VideoQuality | AudioQuality) => Promise<void>;
  downloadWithProgress: (
    url: string, 
    quality: string, 
    filename: string, 
    referer?: string,
    metadata?: { id: string; title: string; thumbnail: string; mediaType: string; platform: string }
  ) => Promise<void>;
  downloadAll: () => Promise<void>;
  cancelDownload: () => void;
  pauseDownload: () => void;
  getMediaInfo: (url: string, mediaType?: 'music' | 'video') => Promise<VideoInfo | MusicInfo | null>;
  currentPreview: VideoInfo | MusicInfo | null;
  setCurrentPreview: (info: VideoInfo | MusicInfo | null) => void;
  isLoadingPreview: boolean;
  history: HistoryItem[];
  addToHistory: (item: HistoryItem) => void;
  clearHistory: () => void;
  removeFromHistory: (id: string) => void;
  activeDownloads: number;
  currentDownloadProgress: number;
  maxConcurrent: number;
  isPaused: boolean;
  activeStage?: string;
}

export const DownloadContext = createContext<DownloadContextType | undefined>(undefined);

export const useDownload = (): DownloadContextType => {
  const context = useContext(DownloadContext);
  if (!context) throw new Error('useDownload must be used within a DownloadProvider');
  return context;
};

const HISTORY_KEY = 'media-downloader-history';
const MAX_HISTORY_ITEMS = 50;

export const DownloadProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [queue, setQueue] = useState<DownloadItem[]>([]);
  const [history, setHistory] = useState<HistoryItem[]>(() => {
    if (typeof window === 'undefined') return [];
    const saved = localStorage.getItem(HISTORY_KEY);
    return saved ? JSON.parse(saved) : [];
  });
  const [currentPreview, setCurrentPreview] = useState<VideoInfo | MusicInfo | null>(null);
  const [isLoadingPreview, setIsLoadingPreview] = useState(false);
  const [activeDownloads, setActiveDownloads] = useState(0);
  const [currentDownloadProgress, setCurrentDownloadProgress] = useState(0);
  const [isPaused] = useState(false);
  const [activeStage] = useState<string | undefined>();
  
  const { showSuccess, showError, showInfo } = useToast();
  const { user } = useAuth();
  const abortControllerRef = useRef<AbortController | null>(null);
  const fetchAbortControllerRef = useRef<AbortController | null>(null);

  // 1. Sync local history to localStorage
  useEffect(() => {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
  }, [history]);

  // Sync active downloading state for lifecycle protection & wake lock
  useEffect(() => {
    setDownloadingActive(activeDownloads > 0);
  }, [activeDownloads]);

  // 2. Fetch history from Firestore when user logs in
  useEffect(() => {
    if (user?.uid) {
      const fetchHistory = async () => {
        const firestoreHistory = await getUserHistory(user.uid);
        // Merge with local history, giving precedence to Firestore
        setHistory(prevLocal => {
          const combined = [...firestoreHistory, ...prevLocal];
          const unique = Array.from(new Map(combined.map(item => [item.id, item])).values());
          return unique.sort((a, b) => b.downloadedAt - a.downloadedAt).slice(0, MAX_HISTORY_ITEMS);
        });
      };
      fetchHistory();
    }
  }, [user?.uid]);

  const addToHistory = useCallback((item: HistoryItem) => {
    setHistory(prev => {
      const filtered = prev.filter(h => h.id !== item.id);
      return [item, ...filtered].slice(0, MAX_HISTORY_ITEMS);
    });
  }, []);

  const removeFromHistory = useCallback((id: string) => {
    setHistory(prev => prev.filter(item => item.id !== id));
  }, []);

  const clearHistory = useCallback(() => {
    setHistory([]);
  }, []);

  /**
   * Fetch media info with full abort controller support
   */
  const getMediaInfo = useCallback(async (url: string, mediaType?: 'music' | 'video'): Promise<VideoInfo | MusicInfo | null> => {
    if (fetchAbortControllerRef.current) {
      fetchAbortControllerRef.current.abort();
    }
    const controller = new AbortController();
    fetchAbortControllerRef.current = controller;
    setIsLoadingPreview(true);

    try {
      const result = await mediaApi.extractVideoInfo(url, controller.signal, mediaType);
      if (controller.signal.aborted) return null;
      if (result.success && result.data) return result.data;
      if (!result.cancelled) {
        showError(result.error || 'Mirror not found.');
      }
      return null;
    } catch (error: any) {
      if (error?.name !== 'AbortError' && !controller.signal.aborted) {
        showError('Backend server is busy. Please try again.');
      }
      return null;
    } finally {
      if (fetchAbortControllerRef.current === controller) {
        setIsLoadingPreview(false);
        fetchAbortControllerRef.current = null;
      }
    }
  }, [showError]);

  /**
   * Download with Progress
   */
  const downloadWithProgress = useCallback(async (
    url: string, 
    quality: string,
    filename: string,
    referer?: string,
    metadata?: { id: string; title: string; thumbnail: string; mediaType: string; platform: string }
  ): Promise<void> => {
    setActiveDownloads(prev => prev + 1);
    setCurrentDownloadProgress(0);
    
    abortControllerRef.current = new AbortController();
    const signal = abortControllerRef.current.signal;
    const downloadId = Math.random().toString(36).substring(2, 9);

    const finalTitle = metadata?.title || (currentPreview ? currentPreview.title : filename);
    const finalThumbnail = metadata?.thumbnail || (currentPreview ? currentPreview.thumbnail : undefined);
    const finalMediaType = metadata?.mediaType || (currentPreview ? currentPreview.mediaType : (filename.endsWith('.mp3') ? 'music' : 'video'));

    // 1. In-App notice to check notification tray
    showInfo(`📥 Download started! Check your phone notification tray for live progress.`, 6000);

    // 2. Initial Phone System Notification
    showDownloadStartingNotification(downloadId, finalTitle, finalThumbnail);

    try {
      const baseUrl = API_BASE_URL || window.location.origin;
      if (!url) throw new Error('Download URL is missing.');

      const downloadUrl = `${baseUrl}/api/download?url=${encodeURIComponent(url)}&quality=${encodeURIComponent(quality)}&filename=${encodeURIComponent(filename)}${referer ? `&referer=${encodeURIComponent(referer)}` : ''}`;
      
      let response: Response;
      try {
        response = await fetch(downloadUrl, { signal });
      } catch (fetchErr: any) {
        // Fallback for CORS/redirect cases: trigger browser-native download
        if (fetchErr?.name === 'AbortError') throw fetchErr;
        const a = document.createElement('a');
        a.href = downloadUrl;
        a.target = '_blank';
        a.rel = 'noopener';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        showDownloadCompleteNotification(downloadId, finalTitle, finalThumbnail);
        setActiveDownloads(prev => Math.max(0, prev - 1));
        setCurrentDownloadProgress(0);
        return;
      }
      if (!response.ok) {
        let friendlyMsg = 'The download failed on the source right now. Please try again in a moment.';
        try {
          const errBody = await response.json();
          const rawMsg = String(errBody?.error || errBody?.detail || '').trim();
          // Surface concise backend messages, never raw yt-dlp CLI help or huge URLs
          if (rawMsg && rawMsg.length <= 180 && !rawMsg.includes('--') && !rawMsg.startsWith('ERROR:') && !rawMsg.includes('http')) {
            friendlyMsg = rawMsg;
          }
        } catch {}
        throw new Error(friendlyMsg);
      }

      const headerContentType = (response.headers.get('Content-Type') || '').toLowerCase();
      if (headerContentType.includes('application/json')) {
        const errBody = await response.json().catch(() => ({}));
        throw new Error(errBody?.error || 'Download could not be completed. Please try again.');
      }

      const reader = response.body?.getReader();
      const contentLength = +(response.headers.get('Content-Length') ?? 0);
      if (!reader) throw new Error('Failed to initialize stream');

      let receivedLength = 0;
      const chunks = [];

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        receivedLength += value.length;
        if (contentLength) {
          const progressPercent = Math.round((receivedLength / contentLength) * 100);
          setCurrentDownloadProgress(progressPercent);
          updateDownloadProgressNotification(downloadId, finalTitle, progressPercent, finalThumbnail);
        }
      }

      let saveName = filename;
      let blobMime = headerContentType || (filename.endsWith('.mp3') ? 'audio/mpeg' : 'video/mp4');
      const disposition = response.headers.get('Content-Disposition') || '';
      const cdMatch = disposition.match(/filename\*?=(?:UTF-8'')?"?([^";]+)"?/i);
      if (cdMatch && cdMatch[1]) {
        try {
          saveName = decodeURIComponent(cdMatch[1].trim());
        } catch {
          saveName = cdMatch[1].trim();
        }
      } else if (filename.endsWith('.mp3') && (headerContentType.includes('audio/mp4') || headerContentType.includes('video/mp4'))) {
        saveName = filename.slice(0, -4) + '.m4a';
      } else if (filename.endsWith('.mp3') && headerContentType.includes('webm')) {
        saveName = filename.slice(0, -4) + '.webm';
      }

      const blob = new Blob(chunks, { type: blobMime });
      const blobUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = saveName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(blobUrl);

      // Save to History after success
      const finalMetadata = metadata || (currentPreview ? {
        id: currentPreview.id,
        title: currentPreview.title,
        thumbnail: currentPreview.thumbnail,
        mediaType: currentPreview.mediaType,
        platform: currentPreview.platform,
        url: currentPreview.url
      } : null);

      if (finalMetadata) {
        const historyItem: HistoryItem = {
          id: finalMetadata.id + Date.now(),
          url: (finalMetadata as any).url || url,
          title: finalMetadata.title,
          thumbnail: finalMetadata.thumbnail,
          mediaType: finalMetadata.mediaType as any,
          downloadedAt: Date.now(),
          platform: finalMetadata.platform
        };
        addToHistory(historyItem);
        
        if (user?.uid) {
          await saveDownloadHistory(user.uid, user.email, user.displayName, historyItem);
          await logMediaInteraction(
            { id: finalMetadata.id, title: finalMetadata.title, mediaType: finalMetadata.mediaType, platform: finalMetadata.platform },
            'download',
            user.uid
          );
        }
      }

      // 3. System & In-App Completion Notifications
      showDownloadCompleteNotification(downloadId, finalTitle, finalThumbnail);
      createInAppDownloadNotification(user?.uid, finalTitle, finalThumbnail, finalMediaType);

      showSuccess(`🎉 Download complete: "${finalTitle}"`);
    } catch (error: any) {
      if (error.name !== 'AbortError') {
        showDownloadFailedNotification(downloadId, finalTitle, finalThumbnail);
        showError(error.message);
      }
    } finally {
      setActiveDownloads(prev => Math.max(0, prev - 1));
      setCurrentDownloadProgress(0);
      abortControllerRef.current = null;
    }
  }, [showSuccess, showError, showInfo, currentPreview, user, addToHistory]);

  const addToQueue = useCallback((urls: string[]) => {
    const newItems: DownloadItem[] = urls.map(url => ({
      id: Math.random().toString(36).substring(7),
      url,
      status: 'waiting',
      progress: 0,
      createdAt: Date.now()
    }));
    setQueue(prev => [...prev, ...newItems]);
    showSuccess(`Added ${urls.length} links to queue`);
  }, [showSuccess]);

  const removeFromQueue = useCallback((id: string) => {
    setQueue(prev => prev.filter(item => item.id !== id));
  }, []);

  const clearQueue = useCallback(() => {
    setQueue([]);
  }, []);

  const startDownload = useCallback(async (id: string, quality?: VideoQuality | AudioQuality) => {
    const item = queue.find(q => q.id === id);
    if (!item) return;

    setQueue(prev => prev.map(q => q.id === id ? { ...q, status: 'processing' } : q));

    try {
      const info = await getMediaInfo(item.url);
      if (!info || !info.qualities || info.qualities.length === 0) {
        throw new Error('No working mirrors found');
      }

      const selectedQ = quality || info.qualities[0];
      const safeTitle = info.title.replace(/[^a-z0-9]/gi, '_').toLowerCase();
      const ext = info.mediaType === 'music' ? 'mp3' : 'mp4';
      
      setQueue(prev => prev.map(q => q.id === id ? { 
        ...q, 
        status: 'downloading', 
        mediaInfo: info,
        selectedQuality: selectedQ
      } : q));

      await downloadWithProgress(
        selectedQ.url, 
        selectedQ.quality, 
        `${safeTitle}.${ext}`,
        undefined,
        {
          id: info.id,
          title: info.title,
          thumbnail: info.thumbnail,
          mediaType: info.mediaType,
          platform: info.platform
        }
      );

      setQueue(prev => prev.map(q => q.id === id ? { ...q, status: 'completed', progress: 100 } : q));
    } catch (err: any) {
      setQueue(prev => prev.map(q => q.id === id ? { ...q, status: 'error', error: err.message } : q));
      showError(`Queue Error: ${err.message}`);
    }
  }, [queue, getMediaInfo, downloadWithProgress, showError]);

  const cancelDownload = useCallback(() => {
    let hadActiveOperation = false;
    
    // 1. Abort in-flight metadata fetch
    if (fetchAbortControllerRef.current) {
      fetchAbortControllerRef.current.abort();
      fetchAbortControllerRef.current = null;
      setIsLoadingPreview(false);
      hadActiveOperation = true;
    }

    // 2. Abort in-flight file download stream
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
      setActiveDownloads(0);
      setCurrentDownloadProgress(0);
      hadActiveOperation = true;
    }

    if (hadActiveOperation) {
      showSuccess('Cancelled');
    }
  }, [showSuccess]);

  const value = {
    queue, addToQueue, removeFromQueue, clearQueue,
    startDownload, downloadWithProgress, downloadAll: async () => {},
    cancelDownload, pauseDownload: () => {}, getMediaInfo, currentPreview, 
    setCurrentPreview, isLoadingPreview, history, addToHistory,
    clearHistory, removeFromHistory, activeDownloads,
    currentDownloadProgress, maxConcurrent: 3, isPaused, activeStage
  };

  return <DownloadContext.Provider value={value as any}>{children}</DownloadContext.Provider>;
};
