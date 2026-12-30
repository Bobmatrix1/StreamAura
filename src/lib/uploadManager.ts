export type ManagedUploadStatus = 'queued' | 'uploading' | 'paused' | 'completed' | 'error' | 'cancelled';

export interface ManagedUpload {
  id: string;
  title: string;
  kind: 'poster' | 'video' | 'generic';
  fileName: string;
  progress: number;
  status: ManagedUploadStatus;
  message?: string;
  createdAt: number;
}

type Listener = (items: ManagedUpload[]) => void;

class UploadManager {
  private items: ManagedUpload[] = [];
  private listeners = new Set<Listener>();
  private xhrs = new Map<string, XMLHttpRequest>();
  private pendingRetries = new Map<string, () => void>();

  constructor() {
    if (typeof window !== 'undefined') {
      window.addEventListener('online', () => this.resumePaused());
    }
  }

  subscribe(fn: Listener) {
    this.listeners.add(fn);
    fn(this.snapshot());
    return () => { this.listeners.delete(fn); };
  }

  private snapshot() { return this.items.map(i => ({ ...i })); }
  private emit() { const s = this.snapshot(); this.listeners.forEach(fn => fn(s)); }
  private update(id: string, patch: Partial<ManagedUpload>) {
    this.items = this.items.map(i => i.id === id ? { ...i, ...patch } : i);
    this.emit();
  }

  getAll() { return this.snapshot(); }

  cancel(id: string) {
    const xhr = this.xhrs.get(id);
    if (xhr) { try { xhr.abort(); } catch {} this.xhrs.delete(id); }
    this.pendingRetries.delete(id);
    this.update(id, { status: 'cancelled', message: 'Cancelled by you' });
  }

  remove(id: string) {
    this.cancel(id);
    this.items = this.items.filter(i => i.id !== id);
    this.emit();
  }

  private resumePaused() {
    for (const [id, retry] of Array.from(this.pendingRetries.entries())) {
      const item = this.items.find(i => i.id === id);
      if (item && item.status === 'paused') {
        this.pendingRetries.delete(id);
        retry();
      }
    }
  }

  async uploadFile(opts: {
    id?: string;
    title: string;
    kind?: 'poster' | 'video' | 'generic';
    file: File;
    folder: string;
    bucketType?: 'assets' | 'movies';
    onProgress?: (percent: number) => void;
  }): Promise<string> {
    const id = opts.id || `up_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const item: ManagedUpload = {
      id, title: opts.title, kind: opts.kind || 'generic', fileName: opts.file.name,
      progress: 0, status: 'queued', createdAt: Date.now(), message: 'Waiting to start...'
    };
    this.items = [item, ...this.items].slice(0, 30);
    this.emit();

    const run = async (): Promise<string> => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        this.update(id, { status: 'paused', message: 'Waiting for internet connection...' });
        return await new Promise<string>((resolve, reject) => {
          this.pendingRetries.set(id, () => { run().then(resolve).catch(reject); });
        });
      }

      this.update(id, { status: 'uploading', message: 'Requesting upload URL...' });
      const { auth } = await import('./firebase');
      const API_URL = (import.meta as any).env?.VITE_API_URL || 'http://localhost:8000';
      const token = await auth.currentUser?.getIdToken?.();
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;
      const presignRes = await fetch(`${API_URL}/api/cinema/presigned-url`, {
        method: 'POST', headers,
        body: JSON.stringify({ folder: opts.folder, file_name: opts.file.name, content_type: opts.file.type || 'application/octet-stream', bucket_type: opts.bucketType || 'movies' })
      });
      const presignData = await presignRes.json().catch(() => ({} as any));
      if (!presignRes.ok || !presignData?.upload_url) throw new Error(presignData?.error || presignData?.detail || 'Could not start upload');

      this.update(id, { message: 'Uploading...' });
      const finalUrl: string = await new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        this.xhrs.set(id, xhr);
        xhr.open('PUT', presignData.upload_url);
        xhr.setRequestHeader('Content-Type', opts.file.type || 'application/octet-stream');
        xhr.upload.onprogress = (evt) => {
          if (!evt.lengthComputable) return;
          const pct = Math.max(0, Math.min(100, Math.round((evt.loaded / evt.total) * 100)));
          this.update(id, { progress: pct, status: 'uploading', message: `Uploading... ${pct}%` });
          opts.onProgress?.(pct);
        };
        xhr.onload = () => {
          this.xhrs.delete(id);
          if (xhr.status >= 200 && xhr.status < 300) resolve(presignData.public_url);
          else reject(new Error(`Upload failed (${xhr.status})`));
        };
        xhr.onerror = () => {
          this.xhrs.delete(id);
          if (typeof navigator !== 'undefined' && !navigator.onLine) {
            this.update(id, { status: 'paused', message: 'Network lost. Waiting to auto-continue...' });
            this.pendingRetries.set(id, () => { run().then(resolve).catch(reject); });
            return;
          }
          reject(new Error('Network error during upload'));
        };
        xhr.onabort = () => {
          this.xhrs.delete(id);
          reject(new Error('Upload cancelled'));
        };
        xhr.send(opts.file);
      });

      this.update(id, { status: 'completed', progress: 100, message: 'Upload complete' });
      this.pendingRetries.delete(id);
      return finalUrl;
    };

    try {
      return await run();
    } catch (e: any) {
      if (String(e?.message || '').toLowerCase().includes('cancel')) {
        this.update(id, { status: 'cancelled', message: 'Cancelled by you' });
      } else if (typeof navigator !== 'undefined' && !navigator.onLine) {
        this.update(id, { status: 'paused', message: 'Network lost. Will auto-continue when back online.' });
      } else {
        this.update(id, { status: 'error', message: e?.message || 'Upload failed' });
      }
      throw e;
    }
  }
}

export const uploadManager = new UploadManager();
