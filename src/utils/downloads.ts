import { DownloadItem } from '../types/browser';

export const WEB_PREVIEW_DOWNLOADS_KEY = 'diynosk_browser_preview_downloads_v1';

export type DownloadFileCategory =
  | 'extension'
  | 'archive'
  | 'document'
  | 'image'
  | 'video'
  | 'audio'
  | 'binary'
  | 'other';

export function formatTransferSpeed(bytesPerSec?: number): string {
  if (!bytesPerSec || !Number.isFinite(bytesPerSec) || bytesPerSec <= 0) {
    return '—';
  }
  if (bytesPerSec < 1024) return `${Math.round(bytesPerSec)} B/s`;
  if (bytesPerSec < 1024 * 1024) return `${(bytesPerSec / 1024).toFixed(0)} KB/s`;
  return `${(bytesPerSec / (1024 * 1024)).toFixed(1)} MB/s`;
}

export function formatEta(
  totalBytes?: number,
  receivedBytes?: number,
  speedBytesPerSec?: number
): string {
  if (!totalBytes || totalBytes <= 0 || !speedBytesPerSec || speedBytesPerSec <= 0) {
    return 'Calculating…';
  }
  const remaining = Math.max(0, totalBytes - (receivedBytes ?? 0));
  if (remaining === 0) return 'Finishing…';
  const seconds = Math.ceil(remaining / speedBytesPerSec);
  if (seconds < 60) return `${seconds}s left`;
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  if (mins < 60) return secs > 0 ? `${mins}m ${secs}s left` : `${mins}m left`;
  const hrs = Math.floor(mins / 60);
  const remMins = mins % 60;
  return `${hrs}h ${remMins}m left`;
}

export function getDownloadProgressPercent(item: DownloadItem): number {
  if (item.status === 'completed') return 100;
  if (!item.totalBytes || item.totalBytes <= 0) {
    return item.status === 'downloading' ? 18 : 0;
  }
  const received = Math.max(0, Math.min(item.totalBytes, item.receivedBytes ?? 0));
  return Math.min(100, Math.round((received / item.totalBytes) * 100));
}

export function computeAggregateSpeed(downloads: DownloadItem[]): number {
  return downloads.reduce((sum, item) => {
    if (item.status !== 'downloading') return sum;
    return sum + (item.speedBytesPerSec ?? 0);
  }, 0);
}

export function getFileCategory(fileName: string): DownloadFileCategory {
  const lower = fileName.trim().toLowerCase();
  if (lower.endsWith('.crx') || lower.endsWith('.xpi')) return 'extension';
  if (/\.(zip|tar|gz|7z|rar|bz2|xz)$/.test(lower)) return 'archive';
  if (/\.(pdf|md|txt|csv|json|html|htm|docx?|xlsx?|pptx?)$/.test(lower)) return 'document';
  if (/\.(png|jpe?g|gif|webp|svg|avif|ico)$/.test(lower)) return 'image';
  if (/\.(mp4|webm|mkv|mov|avi)$/.test(lower)) return 'video';
  if (/\.(mp3|wav|ogg|flac|m4a)$/.test(lower)) return 'audio';
  if (/\.(exe|msi|dmg|appimage|deb|rpm)$/.test(lower)) return 'binary';
  return 'other';
}

export function extractFileNameFromUrl(rawUrl: string, fallback = 'download.bin'): string {
  try {
    const parsed = new URL(rawUrl);
    const segment = parsed.pathname.split('/').filter(Boolean).pop();
    if (!segment) return fallback;
    const decoded = decodeURIComponent(segment).replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').trim();
    return decoded ? decoded.slice(0, 120) : fallback;
  } catch {
    return fallback;
  }
}

export function isValidDownloadUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function createTrackedDownload(options: {
  url: string;
  fileName?: string;
  totalBytes?: number;
  mimeType?: string;
  sourceLabel?: string;
  status?: DownloadItem['status'];
}): DownloadItem {
  const now = Date.now();
  const safeName =
    options.fileName?.trim().replace(/[<>:"/\\|?*\x00-\x1f]/g, '_') ||
    extractFileNameFromUrl(options.url);
  const completed = options.status === 'completed';
  const totalBytes = options.totalBytes ?? (completed ? 0 : 12 * 1024 * 1024);

  return {
    id: `dl-${now.toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    fileName: safeName,
    url: options.url,
    path: `Downloads/${safeName}`,
    status: options.status ?? 'downloading',
    startedAt: now,
    completedAt: completed ? now : undefined,
    totalBytes,
    receivedBytes: completed ? totalBytes : 0,
    speedBytesPerSec: completed ? 0 : 0,
    mimeType: options.mimeType,
    sourceLabel: options.sourceLabel ?? 'Web',
  };
}

export function pauseDownloadById(downloads: DownloadItem[], id: string): DownloadItem[] {
  return downloads.map((item) =>
    item.id === id && item.status === 'downloading'
      ? { ...item, status: 'paused', speedBytesPerSec: 0 }
      : item
  );
}

export function resumeDownloadById(downloads: DownloadItem[], id: string): DownloadItem[] {
  return downloads.map((item) =>
    item.id === id && item.status === 'paused'
      ? { ...item, status: 'downloading', error: undefined }
      : item
  );
}

export function cancelDownloadById(downloads: DownloadItem[], id: string): DownloadItem[] {
  return downloads.map((item) =>
    item.id === id && (item.status === 'downloading' || item.status === 'paused')
      ? { ...item, status: 'canceled', speedBytesPerSec: 0 }
      : item
  );
}

export function retryDownloadById(downloads: DownloadItem[], id: string): DownloadItem[] {
  return downloads.map((item) =>
    item.id === id && (item.status === 'failed' || item.status === 'canceled')
      ? {
          ...item,
          status: 'downloading',
          receivedBytes: 0,
          speedBytesPerSec: 0,
          error: undefined,
          startedAt: Date.now(),
          completedAt: undefined,
        }
      : item
  );
}

export function clearCompletedDownloads(downloads: DownloadItem[]): DownloadItem[] {
  return downloads.filter((item) => item.status === 'downloading' || item.status === 'paused');
}

/**
 * Advances active downloads by `elapsedMs` with realistic throughput variance
 * for tracked preview transfers when browser CORS prevents reading raw streams.
 */
export function advanceDownloadTick(
  downloads: DownloadItem[],
  elapsedMs: number,
  seed = 0
): DownloadItem[] {
  const safeSeconds = Math.max(0.05, Math.min(2, elapsedMs / 1000));
  return downloads.map((item, idx) => {
    if (item.status !== 'downloading') return item;
    const total = item.totalBytes && item.totalBytes > 0 ? item.totalBytes : 8 * 1024 * 1024;
    const baseRate = item.sourceLabel === 'Chrome Web Store' ? 2.4 * 1024 * 1024 : 3.2 * 1024 * 1024;
    const wave = 0.72 + 0.48 * Math.abs(Math.sin((seed + idx * 1.7) * 0.85));
    const speed = Math.round(baseRate * wave);
    const nextReceived = Math.min(total, Math.round((item.receivedBytes ?? 0) + speed * safeSeconds));
    if (nextReceived >= total) {
      return {
        ...item,
        status: 'completed',
        totalBytes: total,
        receivedBytes: total,
        speedBytesPerSec: 0,
        completedAt: Date.now(),
      };
    }
    return {
      ...item,
      totalBytes: total,
      receivedBytes: nextReceived,
      speedBytesPerSec: speed,
    };
  });
}

export function loadPreviewDownloads(): DownloadItem[] {
  try {
    const raw = window.localStorage.getItem(WEB_PREVIEW_DOWNLOADS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((entry): entry is DownloadItem => Boolean(entry && typeof entry.id === 'string' && typeof entry.fileName === 'string'))
      .map((entry) =>
        entry.status === 'downloading'
          ? { ...entry, status: 'paused', speedBytesPerSec: 0 }
          : entry
      );
  } catch {
    return [];
  }
}

export interface DownloadDateGroup {
  key: string;
  label: string;
  items: DownloadItem[];
}

export function formatDownloadDateHeading(timestamp: number, nowMs: number = Date.now()): string {
  const itemDate = new Date(timestamp);
  const nowDate = new Date(nowMs);
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diffDays = Math.round((startOfDay(nowDate) - startOfDay(itemDate)) / 86_400_000);

  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  return itemDate.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

export function groupDownloadsByDate(
  downloads: DownloadItem[],
  nowMs: number = Date.now()
): DownloadDateGroup[] {
  const groups: DownloadDateGroup[] = [];
  const byKey = new Map<string, DownloadDateGroup>();

  for (const item of downloads) {
    const ts = item.completedAt ?? item.startedAt;
    const d = new Date(ts);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    let group = byKey.get(key);
    if (!group) {
      group = {
        key,
        label: formatDownloadDateHeading(ts, nowMs),
        items: [],
      };
      byKey.set(key, group);
      groups.push(group);
    }
    group.items.push(item);
  }

  return groups;
}

