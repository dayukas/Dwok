import { CSSProperties } from 'react';
import {
  CheckCircle2,
  Download,
  FileArchive,
  FileCode2,
  FileImage,
  FileText,
  Film,
  Music,
  Pause,
  Play,
  Puzzle,
  RotateCcw,
  X,
} from 'lucide-react';
import { DownloadItem } from '../../types/browser';
import { formatByteSize } from '../../utils/browserState';
import {
  computeAggregateSpeed,
  formatEta,
  formatTransferSpeed,
  getDownloadProgressPercent,
  getFileCategory,
} from '../../utils/downloads';

interface DownloadsPopoverProps {
  style: CSSProperties;
  downloads: DownloadItem[];
  accentColor: string;
  onPauseDownload: (id: string) => void;
  onResumeDownload: (id: string) => void;
  onCancelDownload: (id: string) => void;
  onRetryDownload: (id: string) => void;
  onOpenAllDownloads: () => void;
  onClose: () => void;
}

export function DownloadCategoryIcon({
  fileName,
  className = 'h-4 w-4',
}: {
  fileName: string;
  className?: string;
}) {
  const category = getFileCategory(fileName);
  switch (category) {
    case 'extension':
      return <Puzzle className={className} aria-hidden="true" />;
    case 'archive':
      return <FileArchive className={className} aria-hidden="true" />;
    case 'document':
      return <FileText className={className} aria-hidden="true" />;
    case 'image':
      return <FileImage className={className} aria-hidden="true" />;
    case 'video':
      return <Film className={className} aria-hidden="true" />;
    case 'audio':
      return <Music className={className} aria-hidden="true" />;
    case 'binary':
      return <FileCode2 className={className} aria-hidden="true" />;
    default:
      return <Download className={className} aria-hidden="true" />;
  }
}

/**
 * Chrome / Brave-style anchored toolbar popover displaying live download progress,
 * transfer speeds, pause/resume/cancel controls, and recent downloaded files.
 */
export function DownloadsPopover({
  style,
  downloads,
  accentColor,
  onPauseDownload,
  onResumeDownload,
  onCancelDownload,
  onRetryDownload,
  onOpenAllDownloads,
  onClose,
}: DownloadsPopoverProps) {
  const activeCount = downloads.filter((d) => d.status === 'downloading').length;
  const totalSpeed = computeAggregateSpeed(downloads);
  const recent = downloads.slice(0, 6);

  return (
    <div
      role="dialog"
      aria-label="Recent downloads"
      onClick={(e) => e.stopPropagation()}
      style={style}
      className="fixed w-[340px] overflow-hidden rounded-xl border border-[var(--diynosk-border)] bg-[var(--diynosk-surface-elevated)] text-[var(--diynosk-text)] shadow-2xl"
    >
      <div className="flex items-center justify-between border-b border-[var(--diynosk-border)] px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <Download className="h-4 w-4 shrink-0" style={{ color: accentColor }} aria-hidden="true" />
          <span className="text-xs font-semibold">Downloads</span>
        </div>
        <span className="font-mono-tabular text-[11px] text-[var(--diynosk-muted)]">
          {activeCount > 0 ? `${activeCount} active · ${formatTransferSpeed(totalSpeed)}` : `${downloads.length} total`}
        </span>
      </div>

      <div className="diynosk-scroll max-h-80 divide-y divide-[var(--diynosk-border)]/70 overflow-y-auto px-2 py-1">
        {recent.length === 0 ? (
          <div className="px-3 py-8 text-center text-xs text-[var(--diynosk-muted)]">
            No downloads yet. Files, exports, and Chrome Web Store extensions appear here.
          </div>
        ) : (
          recent.map((dl) => {
            const pct = getDownloadProgressPercent(dl);
            const isActive = dl.status === 'downloading';
            const isPaused = dl.status === 'paused';
            const isDone = dl.status === 'completed';
            const isRetryable = dl.status === 'failed' || dl.status === 'canceled';

            return (
              <div key={dl.id} className="px-2 py-2.5">
                <div className="flex items-start gap-2.5">
                  <div
                    className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--diynosk-omnibox)] text-[var(--diynosk-muted)]"
                    style={isActive ? { color: accentColor } : undefined}
                  >
                    <DownloadCategoryIcon fileName={dl.fileName} className="h-4 w-4" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-medium text-[var(--diynosk-text)]">
                      {dl.fileName}
                    </div>
                    <div className="font-mono-tabular mt-0.5 text-[10px] text-[var(--diynosk-muted)]">
                      {isActive && (
                        <>
                          {formatByteSize(dl.receivedBytes ?? 0)}
                          {dl.totalBytes ? ` / ${formatByteSize(dl.totalBytes)}` : ''}
                          {' · '}
                          {formatTransferSpeed(dl.speedBytesPerSec)}
                          {' · '}
                          {formatEta(dl.totalBytes, dl.receivedBytes, dl.speedBytesPerSec)}
                        </>
                      )}
                      {isPaused && (
                        <>
                          Paused · {formatByteSize(dl.receivedBytes ?? 0)}
                          {dl.totalBytes ? ` / ${formatByteSize(dl.totalBytes)}` : ''}
                        </>
                      )}
                      {isDone && (
                        <span className="inline-flex items-center gap-1 text-[#10B981]">
                          <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                          Done{dl.totalBytes ? ` · ${formatByteSize(dl.totalBytes)}` : ''}
                        </span>
                      )}
                      {dl.status === 'canceled' && 'Canceled'}
                      {dl.status === 'failed' && (
                        <span className="text-[#F87171]">{dl.error ?? 'Failed'}</span>
                      )}
                    </div>

                    {(isActive || isPaused) && (
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--diynosk-border)]">
                        <div
                          className="h-full rounded-full transition-[width] duration-200"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: isPaused ? '#9893A3' : accentColor,
                          }}
                        />
                      </div>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-0.5">
                    {isActive && (
                      <button
                        type="button"
                        onClick={() => onPauseDownload(dl.id)}
                        aria-label={`Pause ${dl.fileName}`}
                        title="Pause"
                        className="flex h-6 w-6 items-center justify-center rounded-md text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
                      >
                        <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}
                    {isPaused && (
                      <button
                        type="button"
                        onClick={() => onResumeDownload(dl.id)}
                        aria-label={`Resume ${dl.fileName}`}
                        title="Resume"
                        className="flex h-6 w-6 items-center justify-center rounded-md text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
                      >
                        <Play className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}
                    {(isActive || isPaused) && (
                      <button
                        type="button"
                        onClick={() => onCancelDownload(dl.id)}
                        aria-label={`Cancel ${dl.fileName}`}
                        title="Cancel"
                        className="flex h-6 w-6 items-center justify-center rounded-md text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)] hover:text-[#F87171]"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}
                    {isRetryable && (
                      <button
                        type="button"
                        onClick={() => onRetryDownload(dl.id)}
                        aria-label={`Retry ${dl.fileName}`}
                        title="Retry"
                        className="flex h-6 w-6 items-center justify-center rounded-md text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
                      >
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      <div className="border-t border-[var(--diynosk-border)] p-1.5">
        <button
          type="button"
          onClick={() => {
            onClose();
            onOpenAllDownloads();
          }}
          className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-xs font-medium text-[var(--diynosk-text)] hover:bg-[var(--diynosk-hover)]"
        >
          <span>Show full download history</span>
          <kbd className="font-mono text-[10px] text-[var(--diynosk-muted)]">Ctrl+J</kbd>
        </button>
      </div>
    </div>
  );
}
