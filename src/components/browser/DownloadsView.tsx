import { FormEvent, useMemo, useState } from 'react';
import {
  Download,
  FolderOpen,
  Link2,
  Pause,
  Play,
  RotateCcw,
  Search,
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
  groupDownloadsByDate,
  isValidDownloadUrl,
} from '../../utils/downloads';
import { DwokLogo } from './DiynoskLogo';
import { DownloadCategoryIcon } from './DownloadsPopover';

interface DownloadsViewProps {
  open: boolean;
  downloads: DownloadItem[];
  accentColor: string;
  onClose: () => void;
  onStartDownloadUrl: (url: string) => void;
  onPauseDownload: (id: string) => void;
  onResumeDownload: (id: string) => void;
  onCancelDownload: (id: string) => void;
  onRetryDownload: (id: string) => void;
  onPauseAllDownloads: () => void;
  onResumeAllDownloads: () => void;
  onClearAllDownloads: () => void;
  onRemoveDownload: (id: string) => void;
  onCopyText: (text: string, label: string) => void;
}

const CATEGORY_TINTS: Record<string, { bg: string; fg: string }> = {
  extension: { bg: 'rgba(200, 30, 69, 0.16)', fg: '#F43F5E' },
  archive: { bg: 'rgba(217, 119, 6, 0.16)', fg: '#F59E0B' },
  document: { bg: 'rgba(59, 130, 246, 0.16)', fg: '#60A5FA' },
  image: { bg: 'rgba(16, 185, 129, 0.16)', fg: '#34D399' },
  video: { bg: 'rgba(139, 92, 246, 0.16)', fg: '#A78BFA' },
  audio: { bg: 'rgba(236, 72, 153, 0.16)', fg: '#F472B6' },
  binary: { bg: 'rgba(14, 165, 233, 0.16)', fg: '#38BDF8' },
  other: { bg: 'rgba(148, 163, 184, 0.14)', fg: '#94A3B8' },
};

/**
 * Clean full-page Brave-style Downloads view: centered search bar, Clear all,
 * date-grouped download cards, inline progress bars, and minimalist icon actions.
 */
export function DownloadsView({
  open,
  downloads,
  accentColor,
  onClose,
  onStartDownloadUrl,
  onPauseDownload,
  onResumeDownload,
  onCancelDownload,
  onRetryDownload,
  onPauseAllDownloads,
  onResumeAllDownloads,
  onClearAllDownloads,
  onRemoveDownload,
  onCopyText,
}: DownloadsViewProps) {
  const [query, setQuery] = useState('');
  const [showAddUrl, setShowAddUrl] = useState(false);
  const [urlInput, setUrlInput] = useState('');
  const [urlError, setUrlError] = useState('');

  const activeItems = useMemo(
    () => downloads.filter((d) => d.status === 'downloading'),
    [downloads]
  );
  const pausedItems = useMemo(
    () => downloads.filter((d) => d.status === 'paused'),
    [downloads]
  );
  const totalSpeed = useMemo(() => computeAggregateSpeed(downloads), [downloads]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return downloads;
    return downloads.filter(
      (item) =>
        item.fileName.toLowerCase().includes(q) ||
        item.url.toLowerCase().includes(q) ||
        (item.sourceLabel ?? '').toLowerCase().includes(q)
    );
  }, [downloads, query]);

  const dateGroups = useMemo(() => groupDownloadsByDate(filtered), [filtered]);

  if (!open) return null;

  const handleQueueUrl = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = urlInput.trim();
    if (!trimmed) return;
    const isExtId = /^[a-p]{32}$/i.test(trimmed);
    if (!isExtId && !isValidDownloadUrl(trimmed)) {
      setUrlError('Enter a valid http(s) URL.');
      return;
    }
    setUrlError('');
    onStartDownloadUrl(trimmed);
    setUrlInput('');
    setShowAddUrl(false);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Downloads"
      className="fixed inset-0 z-50 flex flex-col bg-[var(--diynosk-bg)] text-[var(--diynosk-text)]"
    >
      {/* Top Bar */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-[var(--diynosk-border)] bg-[var(--diynosk-surface)] px-5">
        <div className="flex shrink-0 items-center gap-2.5">
          <DwokLogo size={24} accentColor={accentColor} className="shrink-0" />
          <h1 className="text-base font-semibold tracking-tight whitespace-nowrap">
            Downloads
          </h1>
        </div>

        <div className="relative mx-auto w-full min-w-0 max-w-md">
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--diynosk-muted)]"
            aria-hidden="true"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search download history"
            aria-label="Search download history"
            className="h-9 w-full rounded-full border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] pr-9 pl-10 text-xs placeholder:text-[var(--diynosk-muted)] focus:border-[var(--diynosk-accent)] focus:ring-1 focus:ring-[var(--diynosk-accent)] focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="absolute top-1/2 right-2.5 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full text-[var(--diynosk-muted)] transition-colors hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
            >
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {downloads.length > 0 && (
            <button
              type="button"
              onClick={onClearAllDownloads}
              className="h-8 rounded-full border border-[var(--diynosk-border)] px-3.5 text-xs font-medium whitespace-nowrap text-[var(--diynosk-text)] transition-colors hover:bg-[var(--diynosk-hover)]"
            >
              Clear all
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close downloads"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--diynosk-border)] text-[var(--diynosk-muted)] transition-colors hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Main centered column */}
      <div className="diynosk-scroll flex-1 overflow-y-auto px-5 py-8">
        <div className="mx-auto w-full max-w-[740px] space-y-6 pb-16">
          {/* Active transfer strip — only visible while downloading or paused */}
          {(activeItems.length > 0 || pausedItems.length > 0) && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--diynosk-border)] bg-[var(--diynosk-surface)] px-4 py-3 text-xs">
              <div className="font-mono-tabular text-[var(--diynosk-text)]">
                {activeItems.length > 0
                  ? `${activeItems.length} downloading · ${formatTransferSpeed(totalSpeed)}`
                  : `${pausedItems.length} paused`}
              </div>
              <div className="flex items-center gap-2">
                {activeItems.length > 0 && (
                  <button
                    type="button"
                    onClick={onPauseAllDownloads}
                    className="inline-flex h-7 items-center gap-1 rounded-full border border-[var(--diynosk-border)] px-3 text-[11px] font-medium hover:bg-[var(--diynosk-hover)]"
                  >
                    <Pause className="h-3 w-3" aria-hidden="true" />
                    Pause all
                  </button>
                )}
                {pausedItems.length > 0 && (
                  <button
                    type="button"
                    onClick={onResumeAllDownloads}
                    className="inline-flex h-7 items-center gap-1 rounded-full border border-[var(--diynosk-border)] px-3 text-[11px] font-medium hover:bg-[var(--diynosk-hover)]"
                  >
                    <Play className="h-3 w-3" aria-hidden="true" />
                    Resume all
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Inline Download URL form when triggered from empty state */}
          {showAddUrl && (
            <form
              onSubmit={handleQueueUrl}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  e.stopPropagation();
                  setShowAddUrl(false);
                  setUrlError('');
                }
              }}
              className="rounded-xl border border-[var(--diynosk-border)] bg-[var(--diynosk-surface)] p-4"
            >
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={urlInput}
                  onChange={(e) => {
                    setUrlInput(e.target.value);
                    if (urlError) setUrlError('');
                  }}
                  placeholder="https://example.com/file.zip"
                  aria-label="Download URL"
                  autoFocus
                  className="h-9 min-w-[220px] flex-1 rounded-lg border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] px-3 font-mono text-xs placeholder:font-sans placeholder:text-[var(--diynosk-muted)] focus:border-[var(--diynosk-accent)] focus:outline-none"
                />
                <button
                  type="submit"
                  className="h-9 rounded-lg px-4 text-xs font-medium text-white whitespace-nowrap transition-opacity hover:opacity-90"
                  style={{ backgroundColor: accentColor }}
                >
                  Download
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowAddUrl(false);
                    setUrlError('');
                  }}
                  className="h-9 rounded-lg border border-[var(--diynosk-border)] px-3 text-xs text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)]"
                >
                  Cancel
                </button>
              </div>
              {urlError && (
                <p className="mt-2 text-[11px] text-[#F87171]">{urlError}</p>
              )}
            </form>
          )}

          {/* Date-grouped download cards */}
          {dateGroups.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--diynosk-border)] py-16 text-center">
              <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--diynosk-surface)] text-[var(--diynosk-muted)]">
                <Download className="h-5 w-5" aria-hidden="true" />
              </div>
              <p className="text-sm font-medium text-[var(--diynosk-text)]">
                {query.trim()
                  ? 'No matching downloads'
                  : 'Your downloaded files appear here'}
              </p>
              <p className="mt-1 max-w-sm text-xs text-[var(--diynosk-muted)]">
                {query.trim()
                  ? 'Try searching a different filename or website.'
                  : 'Files and page exports appear here automatically.'}
              </p>
              {!query.trim() && !showAddUrl && (
                <button
                  type="button"
                  onClick={() => setShowAddUrl(true)}
                  className="mt-5 h-8 rounded-full px-4 text-xs font-medium text-white transition-opacity hover:opacity-90"
                  style={{ backgroundColor: accentColor }}
                >
                  Download a URL
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-6">
              {dateGroups.map((group) => (
                <section key={group.key} className="space-y-2.5">
                  <h2 className="px-1 text-xs font-medium text-[var(--diynosk-muted)]">
                    {group.label}
                  </h2>

                  <div className="space-y-2.5">
                    {group.items.map((item) => {
                      const pct = getDownloadProgressPercent(item);
                      const isActive = item.status === 'downloading';
                      const isPaused = item.status === 'paused';
                      const isDone = item.status === 'completed';
                      const isMutedState =
                        item.status === 'canceled' || item.status === 'failed';
                      const category = getFileCategory(item.fileName);
                      const tint = CATEGORY_TINTS[category] ?? CATEGORY_TINTS.other;

                      return (
                        <article
                          key={item.id}
                          className="group flex items-center gap-4 rounded-xl border border-[var(--diynosk-border)] bg-[var(--diynosk-surface)] px-5 py-4 transition-colors hover:bg-[var(--diynosk-surface-elevated)]"
                        >
                          <div
                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg"
                            style={
                              isMutedState
                                ? {
                                    backgroundColor: 'rgba(148,163,184,0.08)',
                                    color: 'var(--diynosk-muted)',
                                  }
                                : { backgroundColor: tint.bg, color: tint.fg }
                            }
                          >
                            <DownloadCategoryIcon
                              fileName={item.fileName}
                              className="h-5 w-5"
                            />
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-baseline gap-2.5">
                              {isDone ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onCopyText(
                                      item.path ?? item.fileName,
                                      `Ready: ${item.fileName} (${item.path ?? 'Downloads'})`
                                    )
                                  }
                                  className="max-w-full truncate text-left text-[13px] font-medium text-[var(--diynosk-text)] underline decoration-[var(--diynosk-muted)]/60 underline-offset-4 transition-colors hover:decoration-[var(--diynosk-text)]"
                                >
                                  {item.fileName}
                                </button>
                              ) : (
                                <span
                                  className={`max-w-full truncate text-[13px] font-medium ${
                                    isMutedState
                                      ? 'text-[var(--diynosk-muted)] line-through'
                                      : 'text-[var(--diynosk-text)]'
                                  }`}
                                >
                                  {item.fileName}
                                </span>
                              )}

                              {isMutedState && (
                                <span
                                  className={`shrink-0 text-xs ${
                                    item.status === 'failed'
                                      ? 'text-[#F87171]'
                                      : 'text-[var(--diynosk-muted)]'
                                  }`}
                                >
                                  {item.status === 'canceled'
                                    ? 'Canceled'
                                    : item.error ?? 'Failed'}
                                </span>
                              )}
                            </div>

                            {isDone && (
                              <div className="font-mono-tabular mt-0.5 truncate text-[11px] text-[var(--diynosk-muted)]">
                                {[
                                  item.sourceLabel,
                                  item.totalBytes ? formatByteSize(item.totalBytes) : null,
                                ]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </div>
                            )}

                            {(isActive || isPaused) && (
                              <div className="mt-2 space-y-1.5">
                                <div className="h-[3px] w-full overflow-hidden rounded-full bg-[var(--diynosk-border)]">
                                  <div
                                    className="h-full rounded-full transition-[width] duration-200"
                                    style={{
                                      width: `${pct}%`,
                                      backgroundColor: isPaused
                                        ? 'var(--diynosk-muted)'
                                        : accentColor,
                                    }}
                                  />
                                </div>
                                <div className="font-mono-tabular flex flex-wrap items-center gap-x-2 text-[11px] text-[var(--diynosk-muted)]">
                                  <span>
                                    {formatByteSize(item.receivedBytes ?? 0)}
                                    {item.totalBytes
                                      ? ` / ${formatByteSize(item.totalBytes)}`
                                      : ''}
                                  </span>
                                  {isActive && (
                                    <>
                                      <span>·</span>
                                      <span>
                                        {formatTransferSpeed(item.speedBytesPerSec)}
                                      </span>
                                      <span>·</span>
                                      <span>
                                        {formatEta(
                                          item.totalBytes,
                                          item.receivedBytes,
                                          item.speedBytesPerSec
                                        )}
                                      </span>
                                    </>
                                  )}
                                  {isPaused && (
                                    <>
                                      <span>·</span>
                                      <span>Paused</span>
                                    </>
                                  )}
                                </div>
                              </div>
                            )}
                          </div>

                          <div className="flex shrink-0 items-center gap-1 text-[var(--diynosk-muted)]">
                            {isActive && (
                              <button
                                type="button"
                                onClick={() => onPauseDownload(item.id)}
                                aria-label={`Pause ${item.fileName}`}
                                title="Pause"
                                className="flex h-8 w-8 items-center justify-center rounded-full transition-colors hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
                              >
                                <Pause className="h-4 w-4" aria-hidden="true" />
                              </button>
                            )}

                            {isPaused && (
                              <button
                                type="button"
                                onClick={() => onResumeDownload(item.id)}
                                aria-label={`Resume ${item.fileName}`}
                                title="Resume"
                                className="flex h-8 w-8 items-center justify-center rounded-full transition-colors hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
                              >
                                <Play className="h-4 w-4" aria-hidden="true" />
                              </button>
                            )}

                            {(isActive || isPaused) && (
                              <button
                                type="button"
                                onClick={() => onCancelDownload(item.id)}
                                aria-label={`Cancel ${item.fileName}`}
                                title="Cancel"
                                className="flex h-8 w-8 items-center justify-center rounded-full transition-colors hover:bg-[var(--diynosk-hover)] hover:text-[#F87171]"
                              >
                                <X className="h-4 w-4" aria-hidden="true" />
                              </button>
                            )}

                            {!isActive && !isPaused && (
                              <button
                                type="button"
                                onClick={() =>
                                  onCopyText(item.url, 'Download link copied')
                                }
                                aria-label={`Copy download link for ${item.fileName}`}
                                title="Copy download link"
                                className="flex h-8 w-8 items-center justify-center rounded-full transition-colors hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
                              >
                                <Link2 className="h-4 w-4" aria-hidden="true" />
                              </button>
                            )}

                            {isDone && (
                              <button
                                type="button"
                                onClick={() =>
                                  onCopyText(
                                    item.path ?? `Downloads/${item.fileName}`,
                                    `Location: ${item.path ?? `Downloads/${item.fileName}`}`
                                  )
                                }
                                aria-label={`Show ${item.fileName} in folder`}
                                title="Show in folder"
                                className="flex h-8 w-8 items-center justify-center rounded-full transition-colors hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
                              >
                                <FolderOpen className="h-4 w-4" aria-hidden="true" />
                              </button>
                            )}

                            {isMutedState && (
                              <button
                                type="button"
                                onClick={() => onRetryDownload(item.id)}
                                aria-label={`Retry ${item.fileName}`}
                                title="Retry download"
                                className="flex h-8 w-8 items-center justify-center rounded-full transition-colors hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
                              >
                                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                              </button>
                            )}

                            {!isActive && !isPaused && (
                              <button
                                type="button"
                                onClick={() => onRemoveDownload(item.id)}
                                aria-label={`Remove ${item.fileName} from history`}
                                title="Remove from list"
                                className="flex h-8 w-8 items-center justify-center rounded-full transition-colors hover:bg-[var(--diynosk-hover)] hover:text-[#F87171]"
                              >
                                <X className="h-4 w-4" aria-hidden="true" />
                              </button>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
