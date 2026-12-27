import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { EyeOff, Pencil, Plus, Search, Shield, X } from 'lucide-react';
import {
  AppearanceConfig,
  BrowserTheme,
  FingerprintMode,
  HistoryEntry,
  PinnedSite,
  SearchEngineId,
} from '../../types/browser';
import { computeMostVisitedSites } from '../../utils/browserState';
import { getNtpAppearance, sanitizeImageUrl } from '../../utils/themes';
import { extractInitials, getDisplayHost, SEARCH_ENGINES } from '../../utils/url';
import { DwokLogo } from './DiynoskLogo';
import { SelectMenu } from './SelectMenu';

function SearchEngineGlyph({ id }: { id: SearchEngineId }) {
  switch (id) {
    case 'brave':
      return (
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path
            d="M8 1.5L13 3.4L12.1 9.6L8 14.5L3.9 9.6L3 3.4L8 1.5Z"
            fill="#FB542B"
          />
          <path
            d="M8 4.1L10.6 5.2L9.9 8.7L8 11.2L6.1 8.7L5.4 5.2L8 4.1Z"
            fill="#FFFFFF"
            fillOpacity="0.92"
          />
          <circle cx="8" cy="7.2" r="1.1" fill="#FB542B" />
        </svg>
      );
    case 'duckduckgo':
      return (
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <circle cx="8" cy="8" r="6.5" fill="#DE5833" />
          <path
            d="M6.4 10.6C6.4 8.2 6.8 5.2 8.7 5.2C10.1 5.2 10.4 6.1 10.4 6.8C10.4 7.3 10.2 7.7 9.8 7.9L11.3 8.4C11.4 8.9 10.9 9.4 10.1 9.4H9.1L9.5 11.1L6.4 10.6Z"
            fill="#FFFFFF"
          />
          <circle cx="8.9" cy="6.8" r="0.65" fill="#2A2A2A" />
        </svg>
      );
    case 'google':
      return (
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path
            d="M14.2 8.15C14.2 7.68 14.16 7.22 14.08 6.78H8V9.36H11.48C11.33 10.16 10.87 10.84 10.19 11.29V12.95H12.27C13.49 11.83 14.2 10.15 14.2 8.15Z"
            fill="#4285F4"
          />
          <path
            d="M8 14.5C9.74 14.5 11.21 13.92 12.27 12.95L10.19 11.29C9.61 11.68 8.87 11.92 8 11.92C6.31 11.92 4.88 10.78 4.37 9.25H2.22V10.96C3.28 13.06 5.47 14.5 8 14.5Z"
            fill="#34A853"
          />
          <path
            d="M4.37 9.25C4.24 8.86 4.17 8.44 4.17 8C4.17 7.56 4.24 7.14 4.37 6.75V5.04H2.22C1.78 5.93 1.53 6.93 1.53 8C1.53 9.07 1.78 10.07 2.22 10.96L4.37 9.25Z"
            fill="#FBBC05"
          />
          <path
            d="M8 4.08C8.95 4.08 9.8 4.41 10.47 5.05L12.32 3.2C11.2 2.15 9.74 1.5 8 1.5C5.47 1.5 3.28 2.94 2.22 5.04L4.37 6.75C4.88 5.22 6.31 4.08 8 4.08Z"
            fill="#EA4335"
          />
        </svg>
      );
    case 'kagi':
    default:
      return (
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <circle cx="8" cy="8" r="6.5" fill="#FFB319" />
          <circle cx="6.7" cy="7.5" r="2.3" stroke="#1A1611" strokeWidth="1.5" />
          <path d="M8.5 9.3L11 11.4" stroke="#1A1611" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
  }
}

const SEARCH_ENGINE_DESCRIPTIONS: Record<SearchEngineId, string> = {
  brave: 'Private & independent index',
  duckduckgo: 'Tracker-free web search',
  google: 'Classic web results',
  kagi: 'Ad-free paid search',
};

interface NewTabPageProps {
  pinnedSites: PinnedSite[];
  history?: HistoryEntry[];
  searchEngine: SearchEngineId;
  theme: BrowserTheme;
  accentColor: string;
  appearance?: AppearanceConfig;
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

function formatClock(now: Date, clock24h = false): { time: string; date: string } {
  return {
    time: now.toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      hour12: !clock24h,
    }),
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
  appearance,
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
  const ntp = useMemo(() => getNtpAppearance(appearance), [appearance]);
  const safeWallpaperUrl = sanitizeImageUrl(ntp.imageUrl);
  const [query, setQuery] = useState('');
  const [addingPin, setAddingPin] = useState(false);
  const [editingPinId, setEditingPinId] = useState<string | null>(null);
  const [pinTitle, setPinTitle] = useState('');
  const [pinUrl, setPinUrl] = useState('');
  const [pinError, setPinError] = useState('');
  const [clock, setClock] = useState(() => formatClock(new Date(), ntp.clock24h));
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Sync clock cleanly to the start of each minute for zero wasted ticks.
  useEffect(() => {
    setClock(formatClock(new Date(), ntp.clock24h));
    let timeoutId: number;
    const schedule = () => {
      const now = new Date();
      setClock(formatClock(now, ntp.clock24h));
      const msToNextMinute = (60 - now.getSeconds()) * 1000 - now.getMilliseconds() + 50;
      timeoutId = window.setTimeout(schedule, Math.max(1000, msToNextMinute));
    };
    const now = new Date();
    const initialDelay = (60 - now.getSeconds()) * 1000 - now.getMilliseconds() + 50;
    timeoutId = window.setTimeout(schedule, Math.max(1000, initialDelay));
    return () => window.clearTimeout(timeoutId);
  }, [ntp.clock24h]);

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

  const searchEngineOptions = useMemo(
    () =>
      SEARCH_ENGINES.map((engine) => ({
        value: engine.id,
        label: engine.label,
        description: SEARCH_ENGINE_DESCRIPTIONS[engine.id],
        icon: <SearchEngineGlyph id={engine.id} />,
      })),
    []
  );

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

  const showImageBg = !isPrivate && ntp.backgroundMode === 'image' && Boolean(safeWallpaperUrl);

  const bgStyle = (() => {
    if (isPrivate) return undefined;
    if (ntp.backgroundMode === 'solid' && ntp.backgroundColor) {
      return { backgroundColor: ntp.backgroundColor };
    }
    if (ntp.backgroundMode === 'gradient') {
      const angle = ntp.gradientAngle ?? 145;
      const from = ntp.gradientFrom ?? accentColor;
      const to = ntp.gradientTo ?? '#09090d';
      return {
        backgroundImage: `linear-gradient(${angle}deg, ${from} 0%, ${to} 100%)`,
      };
    }
    if (ntp.backgroundMode === 'glow' || (ntp.backgroundMode === undefined && theme === 'diynosk-crimson')) {
      return {
        backgroundImage: `radial-gradient(680px 320px at 50% 30%, color-mix(in srgb, ${accentColor} 18%, transparent), transparent 72%)`,
      };
    }
    return undefined;
  })();

  return (
    <div
      className="diynosk-scroll relative flex h-full w-full flex-col items-center overflow-y-auto bg-[var(--diynosk-bg)] px-6 py-6 text-[var(--diynosk-text)]"
      style={bgStyle}
    >
      {showImageBg && (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-cover bg-center bg-no-repeat"
            style={{
              backgroundImage: `url("${safeWallpaperUrl}")`,
              filter: (ntp.imageBlur ?? 0) > 0 ? `blur(${ntp.imageBlur}px)` : undefined,
              transform: (ntp.imageBlur ?? 0) > 0 ? 'scale(1.04)' : undefined,
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-black"
            style={{ opacity: Math.max(0, Math.min(0.9, (ntp.imageDim ?? 45) / 100)) }}
          />
        </>
      )}

      {/* Quiet top bar — only real session info */}
      {ntp.showTopStats && (
        <div className="relative z-10 flex w-full max-w-4xl items-center justify-between gap-4 text-xs text-[var(--diynosk-muted)]">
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
      )}

      {/* Centered calm Chrome / Brave centerpiece */}
      <div className="relative z-10 my-auto w-full max-w-2xl py-10">
        <div className="flex flex-col items-center text-center">
          {!isPrivate && ntp.greeting?.trim() && (
            <p className="mb-2 text-xs font-medium tracking-wide text-[var(--diynosk-muted)]">
              {ntp.greeting.trim()}
            </p>
          )}
          {!isPrivate && ntp.showClock && (
            <div
              className={`font-medium tracking-tight tabular-nums text-[var(--diynosk-text)] ${
                ntp.clockFont === 'mono'
                  ? 'font-mono'
                  : ntp.clockFont === 'serif'
                    ? 'font-serif'
                    : ntp.clockFont === 'sans'
                      ? 'font-sans'
                      : 'font-display'
              } ${
                ntp.clockSize === 'small'
                  ? 'text-3xl sm:text-4xl'
                  : ntp.clockSize === 'large'
                    ? 'text-6xl sm:text-7xl'
                    : 'text-5xl sm:text-6xl'
              }`}
            >
              {clock.time}
            </div>
          )}
          {!isPrivate && ntp.showDate && (
            <div className="mt-1.5 text-xs font-medium text-[var(--diynosk-muted)]">
              {clock.date}
            </div>
          )}

          {(isPrivate || ntp.showBranding) && (
            <div className={`flex items-center gap-2.5 ${isPrivate || (!ntp.showClock && !ntp.showDate) ? '' : 'mt-6'}`}>
              {isPrivate ? (
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#8B5CF6]/15 text-[#A78BFA]">
                  <EyeOff className="h-5 w-5" aria-hidden="true" />
                </div>
              ) : (
                <DwokLogo size={32} accentColor={accentColor} className="shrink-0" />
              )}
              <h1
                className={`font-display font-semibold tracking-tight ${
                  isPrivate ? 'text-3xl sm:text-4xl' : 'text-[22px] text-[var(--diynosk-text)]/95'
                }`}
              >
                {isPrivate ? 'Private Tab' : 'Dwok'}
              </h1>
            </div>
          )}

          {isPrivate && (
            <p className="mt-2.5 max-w-md text-xs leading-relaxed text-[var(--diynosk-muted)]">
              Private tabs stay isolated in memory. Visited pages, searches, and closed tabs are never saved to history.
            </p>
          )}
        </div>

        {/* Clean search bar */}
        <form
          onSubmit={handleSearch}
          className={`mx-auto mt-7 flex h-12 w-full items-center rounded-full border border-[var(--diynosk-border)] bg-[var(--diynosk-surface)] pr-2 pl-4 shadow-sm transition-colors focus-within:border-[var(--diynosk-accent)] focus-within:bg-[var(--diynosk-surface-elevated)] ${
            ntp.searchBarWidth === 'compact'
              ? 'max-w-md'
              : ntp.searchBarWidth === 'wide'
                ? 'max-w-2xl'
                : 'max-w-xl'
          }`}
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
          <div className="mx-1 h-5 w-px shrink-0 bg-[var(--diynosk-border)]" aria-hidden="true" />
          <SelectMenu
            variant="ghost"
            ariaLabel="New tab search engine"
            value={searchEngine}
            options={searchEngineOptions}
            onChange={(next) => onChangeSearchEngine(next)}
            menuWidthClass="min-w-[216px]"
            className="shrink-0"
          />
        </form>

        {/* Real shortcuts (user-added + real browsing history) */}
        {ntp.showShortcuts && (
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
        )}
      </div>
    </div>
  );
}
