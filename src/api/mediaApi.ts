/**
 * Media API Service
 * 
 * Handles all backend communication for media extraction and download operations.
 * Connected to Python (FastAPI) backend using yt-dlp.
 */

import type { 
  VideoInfo, 
  MusicInfo, 
  MovieInfo,
  ApiResponse,
  Platform 
} from '@/types';

// API Base URL - use env var for Render/Production, or local proxy
export const API_BASE_URL = import.meta.env.VITE_API_URL || '';

/**
 * Detect platform from URL
 */
export const detectPlatform = (url: string): Platform => {
  const lowerUrl = url.toLowerCase().trim();
  
  if (lowerUrl.includes('music.youtube.com')) return 'youtube-music';
  if (lowerUrl.includes('youtube.com') || lowerUrl.includes('youtu.be')) return 'youtube';
  if (lowerUrl.includes('tiktok.com') || lowerUrl.includes('vt.tiktok') || lowerUrl.includes('vm.tiktok') || lowerUrl.includes('tikwm')) return 'tiktok';
  if (lowerUrl.includes('instagram.com') || lowerUrl.includes('instagr.am')) return 'instagram';
  if (lowerUrl.includes('facebook.com') || lowerUrl.includes('fb.watch') || lowerUrl.includes('fb.me') || lowerUrl.includes('fb.com')) return 'facebook';
  if (lowerUrl.includes('twitter.com') || lowerUrl.includes('x.com') || lowerUrl.includes('t.co')) return 'twitter';
  if (lowerUrl.includes('spotify.com')) return 'spotify';
  if (lowerUrl.includes('soundcloud.com')) return 'soundcloud';
  if (lowerUrl.includes('music.apple') || lowerUrl.includes('itunes')) return 'apple-music';
  if (lowerUrl.includes('deezer.com')) return 'deezer';
  if (lowerUrl.includes('moviebox')) return 'moviebox';
  
  return 'unknown';
};

/**
 * Check if platform is supported
 */
export const isPlatformSupported = (platform: Platform): boolean => {
  const supportedPlatforms: Platform[] = [
    'youtube', 'youtube-music', 'tiktok', 'instagram', 'facebook', 'twitter',
    'spotify', 'soundcloud', 'apple-music', 'deezer', 'moviebox'
  ];
  return supportedPlatforms.includes(platform);
};

/**
 * Extract video information
 */
export const extractVideoInfo = async (
  url: string, 
  signal?: AbortSignal,
  mediaType?: 'music' | 'video'
): Promise<ApiResponse<VideoInfo> & { cancelled?: boolean }> => {
  try {
    const response = await fetch(`${API_BASE_URL}/api/extract`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(mediaType ? { url, mediaType } : { url }),
      signal
    });
    
    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.error || error.detail || 'Failed to extract video information');
    }
    
    return await response.json();
  } catch (error: any) {
    if (error?.name === 'AbortError' || signal?.aborted) {
      return {
        success: false,
        cancelled: true,
        error: 'Extraction cancelled.'
      };
    }
    return {
      success: false,
      error: error.message || 'Connection to backend failed. Make sure the server is running.'
    };
  }
};

/**
 * Extract music information
 */
export const extractMusicInfo = async (
  url: string,
  signal?: AbortSignal
): Promise<ApiResponse<MusicInfo> & { cancelled?: boolean }> => {
  const result = await extractVideoInfo(url, signal, 'music');
  if (result.success && result.data) {
    return {
      success: true,
      data: result.data as unknown as MusicInfo
    };
  }
  return result as unknown as ApiResponse<MusicInfo> & { cancelled?: boolean };
};

/**
 * Search movies or series using MovieBox API with 40-item pagination support
 */
export const searchMovies = async (
  query: string, 
  type: 'movie' | 'series' = 'movie',
  page: number = 1,
  perPage: number = 40
): Promise<ApiResponse<MovieInfo[]>> => {
  try {
    const response = await fetch(`${API_BASE_URL}/api/movies/search?query=${encodeURIComponent(query)}&type=${type}&page=${page}&per_page=${perPage}`);
    
    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || 'Failed to search');
    }
    
    return await response.json();
  } catch (error: any) {
    return {
      success: false,
      error: error.message || 'Failed to search'
    };
  }
};

/**
 * Fetch live search suggestions for auto-complete directly from MovieBox
 */
export const getMovieSuggestions = async (query: string): Promise<ApiResponse<string[]>> => {
  try {
    const response = await fetch(`${API_BASE_URL}/api/movies/suggestions?query=${encodeURIComponent(query)}`);
    if (!response.ok) {
      return { success: true, data: [] };
    }
    return await response.json();
  } catch {
    return { success: true, data: [] };
  }
};

/**
 * Fetch movies or series by categorized genre with pagination
 */
export const getMoviesByGenre = async (
  genre: string,
  type: 'movie' | 'series' = 'movie',
  page: number = 1,
  perPage: number = 40
): Promise<ApiResponse<MovieInfo[]>> => {
  try {
    const response = await fetch(`${API_BASE_URL}/api/movies/genre?genre=${encodeURIComponent(genre)}&type=${type}&page=${page}&per_page=${perPage}`);
    
    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || 'Failed to fetch genre');
    }
    
    return await response.json();
  } catch (error: any) {
    return {
      success: false,
      error: error.message || 'Failed to fetch genre'
    };
  }
};

export const getTrendingMovies = async (type: 'movie' | 'series' = 'movie'): Promise<ApiResponse<any> & { isRows?: boolean }> => {
  try {
    const response = await fetch(`${API_BASE_URL}/api/movies/trending?type=${type}`);
    
    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || 'Failed to fetch trending');
    }
    
    return await response.json();
  } catch (error: any) {
    return {
      success: false,
      error: error.message || 'Failed to fetch trending'
    };
  }
};

/**
 * Get detailed movie or series information and download links
 */
export const getMovieDetails = async (
  subjectId: string, 
  type: 'movie' | 'series' = 'movie',
  title?: string,
  season?: number,
  episode?: number,
  detailPath?: string,
  thumbnail?: string,
  year?: string,
  rating?: string,
  description?: string
): Promise<ApiResponse<MovieInfo>> => {
  try {
    let url = `${API_BASE_URL}/api/movies/details?subject_id=${encodeURIComponent(subjectId)}&type=${type}`;
    if (title) url += `&title=${encodeURIComponent(title)}`;
    if (season !== undefined) url += `&season=${season}`;
    if (episode !== undefined) url += `&episode=${episode}`;
    if (detailPath) url += `&detail_path=${encodeURIComponent(detailPath)}`;
    if (thumbnail) url += `&thumbnail=${encodeURIComponent(thumbnail)}`;
    if (year) url += `&year=${encodeURIComponent(year)}`;
    if (rating) url += `&rating=${encodeURIComponent(rating)}`;
    if (description) url += `&description=${encodeURIComponent(description)}`;
    
    const response = await fetch(url);
    
    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || 'Failed to get details');
    }
    
    return await response.json();
  } catch (error: any) {
    return {
      success: false,
      error: error.message || 'Failed to get details'
    };
  }
};

/**
 * Get YouTube trailer key and direct stream URL for a movie or TV series
 */
export const getMovieTrailer = async (
  title: string,
  year?: string,
  type: string = 'movie'
): Promise<ApiResponse<{ 
  key: string; 
  youtubeKey?: string;
  title: string; 
  source: string; 
  streamUrl?: string; 
  directUrl?: string; 
  embedUrl?: string;
  candidates?: string[] 
}>> => {
  try {
    const params = new URLSearchParams({ title, type });
    if (year && year !== 'N/A' && year !== '0') {
      params.append('year', year);
    }
    const response = await fetch(`${API_BASE_URL}/api/movies/trailer?${params.toString()}`);
    if (!response.ok) {
      throw new Error('Failed to fetch trailer');
    }
    return await response.json();
  } catch (error: any) {
    return {
      success: false,
      error: error.message || 'Failed to fetch trailer'
    };
  }
};

/**
 * Get direct video stream URL for age-unrestricted playback
 */
export const getMovieTrailerStreamUrl = (keyOrTitle: string, title?: string): string => {
  const params = new URLSearchParams({ key: keyOrTitle });
  if (title) params.append('title', title);
  return `${API_BASE_URL}/api/movies/trailer/stream?${params.toString()}`;
};

/**
 * Start download (Proxy URL for direct streams)
 */
export const startDownload = async (
  mediaUrl: string,
  quality: string,
  filename?: string,
  referer?: string
): Promise<ApiResponse<{ downloadUrl: string; expiresAt: number }>> => {
  try {
    const safeFilename = filename || 'video.mp4';
    let proxyUrl = `${API_BASE_URL}/api/download?url=${encodeURIComponent(mediaUrl)}&quality=${encodeURIComponent(quality)}&filename=${encodeURIComponent(safeFilename)}`;
    if (referer) proxyUrl += `&referer=${encodeURIComponent(referer)}`;
    
    return {
      success: true,
      data: {
        downloadUrl: proxyUrl,
        expiresAt: Date.now() + 30 * 60 * 1000 // 30 minutes
      }
    };
  } catch (error: any) {
    return {
      success: false,
      error: error.message || 'Failed to start download'
    };
  }
};


/**
 * Start a server-side movie/series download task
 */
export const startMovieDownloadTask = async (
  url: string,
  title: string,
  quality: string,
  subjectId?: string,
  referer?: string,
  mediaType?: 'movie' | 'series',
  season?: number,
  episode?: number
): Promise<ApiResponse<{ task_id: string }>> => {
  try {
    const response = await fetch(`${API_BASE_URL}/api/movies/download/start`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ 
        url, 
        title, 
        quality, 
        subject_id: subjectId, 
        referer,
        mediaType,
        season,
        episode
      })
    });
    return await response.json();
  } catch (error: any) {
    return { success: false, error: error.message };
  }
};

/**
 * Get status of a movie download task
 */
export const getMovieDownloadStatus = async (taskId: string): Promise<ApiResponse<any>> => {
  try {
    const response = await fetch(`${API_BASE_URL}/api/movies/download/status/${taskId}`);
    return await response.json();
  } catch (error: any) {
    return { success: false, error: error.message };
  }
};

/**
 * Cancel a movie download task
 */
export const cancelMovieDownloadTask = async (taskId: string): Promise<ApiResponse<any>> => {
  try {
    const response = await fetch(`${API_BASE_URL}/api/movies/download/${taskId}`, { method: 'DELETE' });
    return await response.json();
  } catch (error: any) {
    return { success: false, error: error.message };
  }
};

/**
 * Pause or resume a movie download task
 */
export const pauseMovieDownloadTask = async (taskId: string): Promise<ApiResponse<{ paused: boolean }>> => {
  try {
    const response = await fetch(`${API_BASE_URL}/api/movies/download/pause/${taskId}`, { method: 'POST' });
    return await response.json();
  } catch (error: any) {
    return { success: false, error: error.message };
  }
};

/**
 * Get the actual download URL for a completed task
 */
export const getMovieDownloadFileUrl = (taskId: string): string => {
  return `${API_BASE_URL}/api/movies/download/file/${taskId}`;
};

/**
 * Get download progress
 */
export const getDownloadProgress = async (
  _downloadId: string
): Promise<ApiResponse<{ progress: number; status: string; speed?: string }>> => {
  return {
    success: true,
    data: {
      progress: 100,
      status: 'streaming',
      speed: 'Fast'
    }
  };
};

/**
 * Cancel download
 */
export const cancelDownload = async (_downloadId: string): Promise<ApiResponse<void>> => {
  return { success: true };
};

/**
 * Bulk extract - process multiple URLs
 */
export const bulkExtract = async (urls: string[]): Promise<ApiResponse<(VideoInfo | MusicInfo | MovieInfo)[]>> => {
  try {
    const results: (VideoInfo | MusicInfo | MovieInfo)[] = [];
    for (const url of urls) {
      const result = await extractVideoInfo(url);
      if (result.success && result.data) {
        results.push(result.data);
      }
    }
    return {
      success: true,
      data: results
    };
  } catch (error: any) {
    return {
      success: false,
      error: error.message || 'Failed to process URLs'
    };
  }
};

/**
 * Health check
 */
export const healthCheck = async (): Promise<boolean> => {
  try {
    const response = await fetch(`${API_BASE_URL}/docs`);
    return response.ok;
  } catch {
    return false;
  }
};

export default {
  extractVideoInfo,
  extractMusicInfo,
  searchMovies,
  getMovieSuggestions,
  getMoviesByGenre,
  getTrendingMovies,
  getMovieDetails,
  getMovieTrailer,
  startDownload,
  startMovieDownloadTask,
  getMovieDownloadStatus,
  cancelMovieDownloadTask,
  pauseMovieDownloadTask,
  getMovieDownloadFileUrl,
  getDownloadProgress,
  cancelDownload,
  bulkExtract,
  healthCheck,
  detectPlatform,
  isPlatformSupported
};
