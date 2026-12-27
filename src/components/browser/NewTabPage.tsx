import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { EyeOff, Pencil, Plus, Search, Shield, X } from 'lucide-react';
import {
  BrowserTheme,
  FingerprintMode,
  HistoryEntry,
  PinnedSite,
  SearchEngineId,
} from '../../types/browser';
import { computeMostVisitedSites } from '../../utils/browserState';
import { extractInitials, getDisplayHost, SEARCH_ENGINES } from '../../utils/url';
import { DiynoskLogo } from './DiynoskLogo';

interface NewTabPageProps {
  pinnedSites: PinnedSite[];
  history?: HistoryEntry[];
  searchEngine: SearchEngineId;
  theme: BrowserTheme;
  accentColor: string;
  totalBlocked: number;
  adblockEnabled: boolean;
  fingerprintProtection: FingerprintMode;
  isPrivate: boolean;
  readingListCount: number;
  onNavigate: (input: string) => void;
  onNewPrivateTab: () => void;
  onOpenReadingList: () => void;
  onAddPin: (title: string, url: string, accent: string) => void;
  onUpdatePin?: (id: string, title: string, url: string, accent: string) => void;
  onRemovePin: (id: string) => void;
  onChangeSearchEngine: (engine: SearchEngineId) => void;
}

function ShortcutFavicon({ host, title }: { host: string; title: string }) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [host]);

  if (!host || failed) {
    return (
      <span className="text-xs font-semibold text-[var(--diynosk-text)]">
        {extractInitials(title || host)}
      </span>
    );
  }

  return (
    <img
      src={`https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=64`}
      alt=""
      width={24}
      height={24}
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
      className="h-6 w-6 rounded-sm object-contain"
    />
  );
}

function formatClock(now: Date): { time: string; date: string } {
  return {
    time: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    date: now.toLocaleDateString([], {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
    }),
  };
}

export function NewTabPage({
  pinnedSites,
  history = [],
  searchEngine,
  theme,
  accentColor,
  totalBlocked,
  adblockEnabled,
  fingerprintProtection,
  isPrivate,
  readingListCount,
  onNavigate,
  onNewPrivateTab,
  onOpenReadingList,
  onAddPin,
  onUpdatePin,
  onRemovePin,
  onChangeSearchEngine,
}: NewTabPageProps) {
  const [query, setQuery] = useState('');
  const [addingPin, setAddingPin] = useState(false);
  const [editingPinId, setEditingPinId] = useState<string | null>(null);
  const [pinTitle, setPinTitle] = useState('');
  const [pinUrl, setPinUrl] = useState('');
  const [pinError, setPinError] = useState('');
  const [clock, setClock] = useState(() => formatClock(new Date()));
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Sync clock cleanly to the start of each minute for zero wasted ticks.
  useEffect(() => {
    let timeoutId: number;
    const schedule = () => {
      const now = new Date();
      setClock(formatClock(now));
      const msToNextMinute = (60 - now.getSeconds()) * 1000 - now.getMilliseconds() + 50;
      timeoutId = window.setTimeout(schedule, Math.max(1000, msToNextMinute));
    };
    const now = new Date();
    const initialDelay = (60 - now.getSeconds()) * 1000 - now.getMilliseconds() + 50;
    timeoutId = window.setTimeout(schedule, Math.max(1000, initialDelay));
    return () => window.clearTimeout(timeoutId);
  }, []);

  // Press `/` anywhere on the New Tab Page to jump straight into search.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      event.preventDefault();
      searchInputRef.current?.focus();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const mostVisited = useMemo(
    () => (isPrivate ? [] : computeMostVisitedSites(history, pinnedSites, 6)),
    [history, isPrivate, pinnedSites]
  );

  const engineLabel =
    SEARCH_ENGINES.find((e) => e.id === searchEngine)?.label ?? 'Brave Search';

  const handleSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!query.trim()) return;
    onNavigate(query.trim());
    setQuery('');
  };

  const handleSavePin = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const title = pinTitle.trim();
    const rawUrl = pinUrl.trim();
    if (!title || !rawUrl) {
      setPinError('Enter both a name and website URL.');
      return;
    }
    setPinError('');
    if (editingPinId && onUpdatePin) {
      onUpdatePin(editingPinId, title, rawUrl, accentColor);
    } else {
      onAddPin(title, rawUrl, accentColor);
    }
    setPinTitle('');
    setPinUrl('');
    setEditingPinId(null);
    setAddingPin(false);
  };

  return (
    <div
      className="diynosk-scroll relative flex h-full w-full flex-col items-center overflow-y-auto bg-[var(--diynosk-bg)] px-6 py-6 text-[var(--diynosk-text)]"
      style={
        theme === 'diynosk-crimson' && !isPrivate
          ? {
              backgroundImage:
                'radial-gradient(680px 320px at 50% 30%, rgba(194, 34, 72, 0.13), rgba(75, 13, 30, 0.04) 50%, transparent 78%)',
            }
          : undefined
      }
    >
      {/* Quiet top bar — only real session info */}
      <div className="flex w-full max-w-4xl items-center justify-between gap-4 text-xs text-[var(--diynosk-muted)]">
        <div className="flex items-center gap-2 whitespace-nowrap">
          {totalBlocked > 0 && (
            <>
              <Shield
                className="h-3.5 w-3.5 shrink-0"
                style={{ color: adblockEnabled ? accentColor : undefined }}
                aria-hidden="true"
              />
              <span>
                <strong className="font-mono-tabular font-semibold text-[var(--diynosk-text)]">
                  {totalBlocked}
                </strong>{' '}
                blocked
              </span>
              <span aria-hidden="true">·</span>
            </>
          )}
          <span className="capitalize">
            {fingerprintProtection === 'off'
              ? 'Standard privacy'
              : `${fingerprintProtection} privacy`}
          </span>
          {readingListCount > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={onOpenReadingList}
                className="hover:text-[var(--diynosk-text)] hover:underline"
              >
                {readingListCount} saved
              </button>
            </>
          )}
        </div>

        {!isPrivate && (
          <button
            type="button"
            onClick={onNewPrivateTab}
            className="flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium text-[var(--diynosk-muted)] whitespace-nowrap transition-colors hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
          >
            <EyeOff className="h-3.5 w-3.5 text-[#A78BFA]" aria-hidden="true" />
            Private window
          </button>
        )}
      </div>

      {/* Centered calm Chrome / Brave centerpiece */}
      <div className="my-auto w-full max-w-2xl py-10">
        <div className="flex flex-col items-center text-center">
          {!isPrivate && (
            <>
              <div className="font-mono-tabular text-5xl font-light tracking-tight text-[var(--diynosk-text)] sm:text-6xl">
                {clock.time}
              </div>
              <div className="mt-1.5 text-xs font-medium text-[var(--diynosk-muted)]">
                {clock.date}
              </div>
            </>
          )}

          <div className={`flex items-center gap-2.5 ${isPrivate ? '' : 'mt-6'}`}>
            {isPrivate ? (
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#8B5CF6]/15 text-[#A78BFA]">
                <EyeOff className="h-5 w-5" aria-hidden="true" />
              </div>
            ) : (
              <DiynoskLogo size={26} accentColor={accentColor} />
            )}
            <h1
              className={`font-display font-semibold tracking-tight ${
                isPrivate ? 'text-3xl sm:text-4xl' : 'text-xl text-[var(--diynosk-text)]/90'
              }`}
            >
              {isPrivate ? 'Private Tab' : 'Diynosk'}
            </h1>
          </div>

          {isPrivate && (
            <p className="mt-2.5 max-w-md text-xs leading-relaxed text-[var(--diynosk-muted)]">
              Private tabs stay isolated in memory. Visited pages, searches, and closed tabs are never saved to history.
            </p>
          )}
        </div>

        {/* Clean search bar */}
        <form
          onSubmit={handleSearch}
          className="mx-auto mt-7 flex h-12 w-full max-w-xl items-center rounded-full border border-[var(--diynosk-border)] bg-[var(--diynosk-surface)] pr-2 pl-4 shadow-sm transition-colors focus-within:border-[var(--diynosk-accent)] focus-within:bg-[var(--diynosk-surface-elevated)]"
        >
          <Search className="h-4 w-4 shrink-0 text-[var(--diynosk-muted)]" aria-hidden="true" />
          <label htmlFor="newtab-search" className="sr-only">
            Search the web or enter URL
          </label>
          <input
            ref={searchInputRef}
            id="newtab-search"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Search ${engineLabel} or type a URL`}
            className="mx-2.5 w-full min-w-0 bg-transparent text-sm text-[var(--diynosk-text)] placeholder:text-[var(--diynosk-muted)] focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="mr-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
          <div className="h-5 w-px shrink-0 bg-[var(--diynosk-border)]" aria-hidden="true" />
          <select
            aria-label="New tab search engine"
            value={searchEngine}
            onChange={(e) => onChangeSearchEngine(e.target.value as SearchEngineId)}
            className="shrink-0 cursor-pointer bg-transparent px-2.5 py-1 text-xs font-medium text-[var(--diynosk-muted)] hover:text-[var(--diynosk-text)] focus:outline-none"
          >
            {SEARCH_ENGINES.map((engine) => (
              <option
                key={engine.id}
                value={engine.id}
                className="bg-[var(--diynosk-surface-elevated)] text-[var(--diynosk-text)]"
              >
                {engine.label}
              </option>
            ))}
          </select>
        </form>

        {/* Real shortcuts (user-added + real browsing history) */}
        <section aria-label="Shortcuts" className="mt-9">
          <div className="mx-auto flex max-w-2xl flex-wrap items-start justify-center gap-2">
            {pinnedSites.map((site) => {
              const host = getDisplayHost(site.url);
              return (
                <div
                  key={site.id}
                  className="group relative flex w-[84px] flex-col items-center rounded-xl p-2.5 transition-colors hover:bg-[var(--diynosk-hover)]"
                >
                  <button
                    type="button"
                    onClick={() => onNavigate(site.url)}
                    title={`${site.title} (${host})`}
                    className="flex flex-col items-center gap-2 focus-visible:outline-none"
                  >
                    <div className="flex h-12 w-12 items-center justify-center rounded-full border border-[var(--diynosk-border)] bg-[var(--diynosk-surface)] shadow-sm">
                      <ShortcutFavicon host={host} title={site.title} />
                    </div>
                    <span className="max-w-[76px] truncate text-xs font-medium text-[var(--diynosk-text)]">
                      {site.title}
                    </span>
                  </button>
                  {onUpdatePin && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingPinId(site.id);
                        setPinTitle(site.title);
                        setPinUrl(site.url);
                        setPinError('');
                        setAddingPin(true);
                      }}
                      aria-label={`Edit shortcut ${site.title}`}
                      className="absolute top-1 left-1 flex h-5 w-5 items-center justify-center rounded-full bg-[var(--diynosk-surface-elevated)] text-[var(--diynosk-muted)] opacity-0 shadow transition-opacity hover:text-[var(--diynosk-text)] group-hover:opacity-100 focus:opacity-100"
                    >
                      <Pencil className="h-2.5 w-2.5" aria-hidden="true" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onRemovePin(site.id)}
                    aria-label={`Remove shortcut ${site.title}`}
                    className="absolute top-1 right-1 flex h-5 w-5 items-center justify-center rounded-full bg-[var(--diynosk-surface-elevated)] text-[var(--diynosk-muted)] opacity-0 shadow transition-opacity hover:text-[var(--diynosk-text)] group-hover:opacity-100 focus:opacity-100"
                  >
                    <X className="h-3 w-3" aria-hidden="true" />
                  </button>
                </div>
              );
            })}

            {mostVisited.map((site) => (
              <div
                key={`mv-${site.host}`}
                className="group relative flex w-[84px] flex-col items-center rounded-xl p-2.5 transition-colors hover:bg-[var(--diynosk-hover)]"
              >
                <button
                  type="button"
                  onClick={() => onNavigate(site.url)}
                  title={`${site.title} (${site.host})`}
                  className="flex flex-col items-center gap-2 focus-visible:outline-none"
                >
                  <div className="flex h-12 w-12 items-center justify-center rounded-full border border-[var(--diynosk-border)] bg-[var(--diynosk-surface)]">
                    <ShortcutFavicon host={site.host} title={site.title} />
                  </div>
                  <span className="max-w-[76px] truncate text-xs font-medium text-[var(--diynosk-muted)] group-hover:text-[var(--diynosk-text)]">
                    {site.host.replace(/\.[^.]+$/, '')}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => onAddPin(site.host.replace(/\.[^.]+$/, ''), site.url, accentColor)}
                  aria-label={`Pin ${site.host}`}
                  title="Pin shortcut"
                  className="absolute top-1 right-1 flex h-5 w-5 items-center justify-center rounded-full bg-[var(--diynosk-surface-elevated)] text-[var(--diynosk-muted)] opacity-0 shadow transition-opacity hover:text-[var(--diynosk-text)] group-hover:opacity-100 focus:opacity-100"
                >
                  <Plus className="h-3 w-3" aria-hidden="true" />
                </button>
              </div>
            ))}

            <button
              type="button"
              onClick={() => {
                setEditingPinId(null);
                setPinTitle('');
                setPinUrl('');
                setAddingPin((prev) => !prev);
                setPinError('');
              }}
              aria-label="Add shortcut"
              className="flex w-[84px] flex-col items-center justify-center gap-2 rounded-xl p-2.5 text-[var(--diynosk-muted)] transition-colors hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-full border border-dashed border-[var(--diynosk-border)] bg-[var(--diynosk-surface)]">
                <Plus className="h-5 w-5" aria-hidden="true" />
              </div>
              <span className="text-xs font-medium whitespace-nowrap">Add shortcut</span>
            </button>
          </div>

          {addingPin && (
            <form
              onSubmit={handleSavePin}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  e.stopPropagation();
                  setAddingPin(false);
                  setEditingPinId(null);
                  setPinError('');
                }
              }}
              className="mx-auto mt-4 max-w-md rounded-xl border border-[var(--diynosk-border)] bg-[var(--diynosk-surface)] p-4 shadow-lg"
            >
              <div className="mb-2.5 text-xs font-semibold">
                {editingPinId ? 'Edit shortcut' : 'Add shortcut'}
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div>
                  <label htmlFor="pin-title" className="sr-only">
                    Shortcut name
                  </label>
                  <input
                    id="pin-title"
                    type="text"
                    value={pinTitle}
                    onChange={(e) => setPinTitle(e.target.value)}
                    placeholder="Name"
                    autoFocus
                    className="h-9 w-full rounded-lg border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] px-3 text-xs text-[var(--diynosk-text)] placeholder:text-[var(--diynosk-muted)] focus:border-[var(--diynosk-accent)] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="pin-url" className="sr-only">
                    Shortcut URL
                  </label>
                  <input
                    id="pin-url"
                    type="text"
                    value={pinUrl}
                    onChange={(e) => setPinUrl(e.target.value)}
                    placeholder="https://…"
                    className="h-9 w-full rounded-lg border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] px-3 text-xs text-[var(--diynosk-text)] placeholder:text-[var(--diynosk-muted)] focus:border-[var(--diynosk-accent)] focus:outline-none"
                  />
                </div>
              </div>
              {pinError && (
                <p className="mt-2 text-xs text-[#F87171]">{pinError}</p>
              )}
              <div className="mt-3 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setAddingPin(false);
                    setEditingPinId(null);
                    setPinError('');
                  }}
                  className="rounded-lg px-3 py-1.5 text-xs font-medium text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg px-3.5 py-1.5 text-xs font-medium text-white"
                  style={{ backgroundColor: accentColor }}
                >
                  Done
                </button>
              </div>
            </form>
          )}
        </section>
      </div>
    </div>
  );
}
