import { FormEvent, RefObject, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calculator,
  Columns2,
  Download,
  ExternalLink,
  EyeOff,
  Folder,
  Home,
  KeyRound,
  Lock,
  MoreVertical,
  PanelLeft,
  Plus,
  Puzzle,
  RotateCw,
  Search,
  Shield,
  ShieldAlert,
  ShieldOff,
  Star,
  User,
} from 'lucide-react';
import { ExtensionGlyph } from './ExtensionsPopover';
import {
  Bookmark as BookmarkItem,
  BrowserExtensionItem,
  DownloadItem,
  HistoryEntry,
  SearchEngineId,
  SearchShortcut,
  TabMeta,
} from '../../types/browser';
import { getDownloadProgressPercent } from '../../utils/downloads';
import { buildOmniboxSuggestions } from '../../utils/browserState';
import { getDisplayHost, isSecureUrl } from '../../utils/url';
import { SiteFavicon } from './SiteFavicon';

export type ActivePopover =
  | 'shields'
  | 'extensions'
  | 'downloads'
  | 'passwords'
  | 'site-info'
  | 'zoom'
  | 'profile'
  | 'bookmark'
  | 'menu'
  | null;

export interface PopoverAnchor {
  top: number;
  left: number;
  right: number;
  bottom: number;
}

interface OmniboxBarProps {
  activeTab: TabMeta | null;
  tabs: TabMeta[];
  addressValue: string;
  searchEngine: SearchEngineId;
  adblockEnabled: boolean;
  siteShieldsPaused: boolean;
  isBookmarked: boolean;
  canGoBack: boolean;
  canGoForward: boolean;
  bookmarksBarVisible: boolean;
  showHomeButton?: boolean;
  showDownloadsButton?: boolean;
  showSplitButton?: boolean;
  showPasswordsButton?: boolean;
  showProfileButton?: boolean;
  bookmarks: BookmarkItem[];
  history: HistoryEntry[];
  customSearchShortcuts?: SearchShortcut[];
  splitActive: boolean;
  sidebarActive?: boolean;
  readerMode: boolean;
  activeProfile: string;
  extensions?: BrowserExtensionItem[];
  downloads?: DownloadItem[];
  vaultUnlocked?: boolean;
  vaultMatchCount?: number;
  activePopover: ActivePopover;
  accentColor: string;
  inputRef: RefObject<HTMLInputElement | null>;
  onAddressChange: (value: string) => void;
  onSubmitAddress: (raw: string, openInNewTab?: boolean) => void;
  onSelectTab: (tabId: string) => void;
  onGoBack: () => void;
  onGoForward: () => void;
  onReload: () => void;
  onGoHome: () => void;
  onToggleBookmark: (anchor?: PopoverAnchor) => void;
  onToggleSplit: () => void;
  onToggleSidebar?: () => void;
  onToggleReaderMode: () => void;
  onTogglePopover: (popover: Exclude<ActivePopover, null>, anchor?: PopoverAnchor) => void;
  onNavigateBookmark: (url: string, newTab?: boolean) => void;
  onReorderBookmark?: (sourceId: string, targetId: string) => void;
  onBookmarkContextMenu?: (bookmark: BookmarkItem, x: number, y: number) => void;
  onAddBookmarkFromBar?: (anchor?: PopoverAnchor) => void;
  navHistoryEntries?: string[];
  navHistoryIndex?: number;
  onJumpToHistoryIndex?: (index: number) => void;
  onCopyCalcResult?: (formatted: string) => void;
  onOpenAllBookmarks?: (urls: string[]) => void;
}

export function OmniboxBar({
  activeTab,
  tabs,
  addressValue,
  searchEngine,
  adblockEnabled,
  siteShieldsPaused,
  isBookmarked,
  canGoBack,
  canGoForward,
  bookmarksBarVisible,
  showHomeButton = true,
  showDownloadsButton = false,
  showSplitButton = false,
  showPasswordsButton = false,
  showProfileButton = false,
  bookmarks,
  history,
  customSearchShortcuts = [],
  splitActive,
  sidebarActive = false,
  readerMode,
  activeProfile,
  extensions = [],
  downloads = [],
  vaultUnlocked = false,
  vaultMatchCount = 0,
  activePopover,
  accentColor,
  inputRef,
  onAddressChange,
  onSubmitAddress,
  onSelectTab,
  onGoBack,
  onGoForward,
  onReload,
  onGoHome,
  onToggleBookmark,
  onToggleSplit,
  onToggleSidebar,
  onToggleReaderMode,
  onTogglePopover,
  onNavigateBookmark,
  onReorderBookmark,
  onBookmarkContextMenu,
  onAddBookmarkFromBar,
  navHistoryEntries = [],
  navHistoryIndex = -1,
  onJumpToHistoryIndex,
  onCopyCalcResult,
  onOpenAllBookmarks,
}: OmniboxBarProps) {
  const [focused, setFocused] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const [draggingBookmarkId, setDraggingBookmarkId] = useState<string | null>(null);
  const [openFolder, setOpenFolder] = useState<{ name: string; left: number; top: number } | null>(
    null
  );
  const [navMenu, setNavMenu] = useState<{
    direction: 'back' | 'forward';
    left: number;
    top: number;
  } | null>(null);

  useEffect(() => {
    if (!navMenu && !openFolder) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        setNavMenu(null);
        setOpenFolder(null);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [navMenu, openFolder]);

  const suggestions = useMemo(
    () =>
      focused
        ? buildOmniboxSuggestions(
            addressValue,
            tabs,
            bookmarks,
            history,
            searchEngine,
            customSearchShortcuts
          )
        : [],
    [focused, addressValue, tabs, bookmarks, history, searchEngine, customSearchShortcuts]
  );

  const handleTriggerPopover = (
    popover: Exclude<ActivePopover, null>,
    target: HTMLElement
  ) => {
    const r = target.getBoundingClientRect();
    onTogglePopover(popover, {
      top: r.top,
      left: r.left,
      right: r.right,
      bottom: r.bottom,
    });
  };

  const commitSuggestion = (index: number, openInNewTab = false) => {
    const sug = suggestions[index];
    if (!sug) return;
    if (sug.kind === 'bang' && sug.url.endsWith(' ')) {
      onAddressChange(sug.url);
      setHighlightedIndex(-1);
      inputRef.current?.focus();
      return;
    }
    setFocused(false);
    setHighlightedIndex(-1);
    inputRef.current?.blur();
    if (sug.kind === 'calc') {
      if (onCopyCalcResult) {
        onCopyCalcResult(sug.url);
      } else {
        navigator.clipboard?.writeText(sug.url).catch(() => {});
      }
      return;
    }
    if (sug.kind === 'tab' && sug.tabId && !openInNewTab) {
      onSelectTab(sug.tabId);
      return;
    }
    onSubmitAddress(sug.url, openInNewTab);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (highlightedIndex >= 0 && suggestions[highlightedIndex]) {
      commitSuggestion(highlightedIndex);
      return;
    }
    setFocused(false);
    setHighlightedIndex(-1);
    onSubmitAddress(addressValue);
    inputRef.current?.blur();
  };

  const isInternal = !activeTab || activeTab.isInternal;
  const secure = activeTab ? isSecureUrl(activeTab.url) : false;
  const zoomPercent = Math.round((activeTab?.zoomLevel ?? 1) * 100);
  const shieldsActive = adblockEnabled && !siteShieldsPaused;
  const tabBlocked = activeTab?.blockedCount ?? 0;

  return (
    <div className="relative z-20 shrink-0 border-b border-[var(--diynosk-border)] bg-[var(--diynosk-toolbar)]">
      {/* Main Brave/Chrome Navigation Toolbar */}
      <div className="diynosk-toolbar-row relative flex items-center gap-1.5 px-2.5">
        <div className="flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            onClick={onGoBack}
            onContextMenu={(e) => {
              if (!onJumpToHistoryIndex || navHistoryIndex <= 0) return;
              e.preventDefault();
              const r = e.currentTarget.getBoundingClientRect();
              setNavMenu({ direction: 'back', left: r.left, top: r.bottom + 4 });
            }}
            disabled={!canGoBack}
            aria-label="Back"
            title="Back (Alt+Left · Right-click for history)"
            className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--diynosk-muted)] transition-colors hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)] disabled:opacity-30 disabled:hover:bg-transparent"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.65} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onGoForward}
            onContextMenu={(e) => {
              if (!onJumpToHistoryIndex || navHistoryIndex >= navHistoryEntries.length - 1) return;
              e.preventDefault();
              const r = e.currentTarget.getBoundingClientRect();
              setNavMenu({ direction: 'forward', left: r.left, top: r.bottom + 4 });
            }}
            disabled={!canGoForward}
            aria-label="Forward"
            title="Forward (Alt+Right · Right-click for history)"
            className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--diynosk-muted)] transition-colors hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)] disabled:opacity-30 disabled:hover:bg-transparent"
          >
            <ArrowRight className="h-4 w-4" strokeWidth={1.65} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onReload}
            aria-label="Reload page"
            title="Reload (Ctrl+R / F5)"
            className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--diynosk-muted)] transition-colors hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
          >
            <RotateCw
              className={`h-[15px] w-[15px] ${activeTab?.isLoading ? 'animate-spin' : ''}`}
              strokeWidth={1.65}
              aria-hidden="true"
            />
          </button>
          {showHomeButton && (
            <button
              type="button"
              onClick={onGoHome}
              aria-label="Home"
              title="Home"
              className="hidden sm:flex h-8 w-8 items-center justify-center rounded-full text-[var(--diynosk-muted)] transition-colors hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
            >
              <Home className="h-[15px] w-[15px]" strokeWidth={1.65} aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Chrome/Brave Pill-Shaped Omnibox with Live Autocomplete */}
        <div className="relative min-w-0 flex-1">
          <form
            id="diynosk-omnibox-form"
            onSubmit={handleSubmit}
            className={`flex h-8 w-full items-center gap-1.5 rounded-full border bg-[var(--diynosk-omnibox)] px-2 transition-colors ${
              activeTab?.isPrivate
                ? 'border-[#8B5CF6]/45 focus-within:border-[#8B5CF6]'
                : focused
                  ? 'border-[var(--diynosk-accent)] bg-[var(--diynosk-surface-elevated)]'
                  : 'border-transparent'
            }`}
          >
            <button
              type="button"
              onClick={(e) => handleTriggerPopover('site-info', e.currentTarget)}
              aria-label="Site information and permissions"
              aria-expanded={activePopover === 'site-info'}
              title="View site information & permissions"
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[var(--diynosk-muted)] transition-colors hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
            >
              {activeTab?.isPrivate ? (
                <EyeOff className="h-3.5 w-3.5 text-[#A78BFA]" aria-hidden="true" />
              ) : isInternal ? (
                <Search className="h-3.5 w-3.5" aria-hidden="true" />
              ) : secure ? (
                <Lock className="h-3.5 w-3.5 text-[#10B981]" aria-hidden="true" />
              ) : (
                <ShieldAlert className="h-3.5 w-3.5 text-[#F59E0B]" aria-hidden="true" />
              )}
            </button>

            <label htmlFor="diynosk-omnibox" className="sr-only">
              Search or enter web address
            </label>
            <input
              ref={inputRef}
              id="diynosk-omnibox"
              type="text"
              role="combobox"
              aria-expanded={focused && suggestions.length > 0}
              aria-autocomplete="list"
              value={addressValue}
              onChange={(e) => {
                onAddressChange(e.target.value);
                setHighlightedIndex(-1);
              }}
              onFocus={(e) => {
                setFocused(true);
                e.currentTarget.select();
              }}
              onBlur={() => {
                // Delay close so mouse click on a suggestion registers cleanly
                window.setTimeout(() => {
                  setFocused(false);
                  setHighlightedIndex(-1);
                }, 140);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && e.altKey) {
                  e.preventDefault();
                  if (highlightedIndex >= 0 && suggestions[highlightedIndex]) {
                    commitSuggestion(highlightedIndex, true);
                    return;
                  }
                  setFocused(false);
                  setHighlightedIndex(-1);
                  onSubmitAddress(addressValue, true);
                  inputRef.current?.blur();
                } else if (e.key === 'ArrowDown' && suggestions.length > 0) {
                  e.preventDefault();
                  setHighlightedIndex((prev) =>
                    prev + 1 >= suggestions.length ? 0 : prev + 1
                  );
                } else if (e.key === 'ArrowUp' && suggestions.length > 0) {
                  e.preventDefault();
                  setHighlightedIndex((prev) =>
                    prev <= 0 ? suggestions.length - 1 : prev - 1
                  );
                } else if (e.key === 'Escape') {
                  setFocused(false);
                  setHighlightedIndex(-1);
                  inputRef.current?.blur();
                }
              }}
              placeholder={
                activeTab?.isPrivate
                  ? 'Private tab · search or type a URL'
                  : 'Search web or type a URL'
              }
              spellCheck={false}
              autoComplete="off"
              className="w-full min-w-0 bg-transparent text-[13px] text-[var(--diynosk-text)] placeholder:text-[var(--diynosk-muted)] focus:outline-none"
            />

            <div className="flex shrink-0 items-center gap-0.5 pr-0.5">
              {zoomPercent !== 100 && (
                <button
                  type="button"
                  onClick={(e) => handleTriggerPopover('zoom', e.currentTarget)}
                  aria-label={`Page zoom ${zoomPercent}%`}
                  title="Adjust page zoom (Ctrl+0 to reset)"
                  className="font-mono-tabular rounded px-1.5 py-0.5 text-[11px] font-medium text-[var(--diynosk-text)] hover:bg-[var(--diynosk-hover)]"
                >
                  {zoomPercent}%
                </button>
              )}

              {!isInternal && (
                <button
                  type="button"
                  onClick={onToggleReaderMode}
                  aria-label={readerMode ? 'Exit reader mode' : 'Enter reader mode'}
                  aria-pressed={readerMode}
                  title="Toggle Reader Mode"
                  className={`flex h-6 w-6 items-center justify-center rounded-full transition-colors ${
                    readerMode
                      ? 'bg-[var(--diynosk-hover)] text-[var(--diynosk-text)]'
                      : 'text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]'
                  }`}
                >
                  <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}

              {!isInternal && (
                <button
                  type="button"
                  onClick={(e) => {
                    const r = e.currentTarget.getBoundingClientRect();
                    onToggleBookmark({
                      top: r.top,
                      left: r.left,
                      right: r.right,
                      bottom: r.bottom,
                    });
                  }}
                  aria-label={isBookmarked ? 'Edit bookmark' : 'Bookmark this page'}
                  aria-pressed={isBookmarked}
                  title="Bookmark (Ctrl+D)"
                  className="flex h-6 w-6 items-center justify-center rounded-full text-[var(--diynosk-muted)] transition-colors hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
                >
                  <Star
                    className="h-3.5 w-3.5"
                    style={isBookmarked ? { color: accentColor, fill: accentColor } : undefined}
                    aria-hidden="true"
                  />
                </button>
              )}
            </div>
          </form>

          {/* Chrome/Brave Autocomplete Suggestions Dropdown */}
          {focused && suggestions.length > 0 && (
            <div
              role="listbox"
              aria-label="Address bar suggestions"
              className="absolute inset-x-0 top-[calc(100%+4px)] z-50 overflow-hidden rounded-xl border border-[var(--diynosk-border)] bg-[var(--diynosk-surface-elevated)] p-1.5 shadow-2xl"
            >
              {suggestions.map((sug, index) => {
                const selected = index === highlightedIndex;
                return (
                  <button
                    key={sug.id}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      commitSuggestion(index);
                    }}
                    className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs transition-colors ${
                      selected
                        ? 'bg-[var(--diynosk-hover)] text-[var(--diynosk-text)]'
                        : 'text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]'
                    }`}
                  >
                    {(sug.kind === 'search' || sug.kind === 'bang') && (
                      <Search
                        className="h-3.5 w-3.5 shrink-0"
                        style={sug.kind === 'bang' ? { color: accentColor } : undefined}
                      />
                    )}
                    {sug.kind === 'calc' && (
                      <Calculator
                        className="h-3.5 w-3.5 shrink-0"
                        style={{ color: accentColor }}
                      />
                    )}
                    {sug.kind === 'url' && (
                      <SiteFavicon url={sug.url} title={sug.title} size={14} />
                    )}
                    {sug.kind === 'tab' && (
                      <ArrowRight
                        className="h-3.5 w-3.5 shrink-0"
                        style={{ color: accentColor }}
                      />
                    )}
                    {sug.kind === 'bookmark' && (
                      <SiteFavicon url={sug.url} title={sug.title} size={14} />
                    )}
                    {sug.kind === 'history' && (
                      <SiteFavicon url={sug.url} title={sug.title} size={14} />
                    )}
                    <span className="min-w-0 truncate font-medium text-[var(--diynosk-text)]">
                      {sug.title}
                    </span>
                    <span className="ml-auto shrink-0 truncate pl-3 text-[11px] text-[var(--diynosk-muted)]">
                      {sug.subtitle}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right toolbar: Pinned extensions + Puzzle | Sidebar + Shield + Menu (with contextual auto-show controls) */}
        <div className="flex shrink-0 items-center gap-0.5">
          {extensions
            .filter((ext) => ext.pinned && ext.enabled)
            .slice(0, 4)
            .map((ext) => (
              <button
                key={ext.id}
                type="button"
                onClick={(e) => handleTriggerPopover('extensions', e.currentTarget)}
                aria-label={ext.name}
                title={ext.name}
                className="hidden lg:flex h-7 w-7 shrink-0 items-center justify-center rounded-md transition-colors hover:bg-[var(--diynosk-hover)]"
              >
                <ExtensionGlyph ext={ext} size={15} />
              </button>
            ))}

          <button
            type="button"
            onClick={(e) => handleTriggerPopover('extensions', e.currentTarget)}
            aria-label="Extensions"
            aria-expanded={activePopover === 'extensions'}
            title="Extensions"
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors ${
              activePopover === 'extensions'
                ? 'bg-[var(--diynosk-hover)] text-[var(--diynosk-text)]'
                : 'text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]'
            }`}
          >
            <Puzzle className="h-4 w-4" strokeWidth={1.65} aria-hidden="true" />
          </button>

          <span
            className="mx-1 hidden h-3.5 w-px bg-[var(--diynosk-border)] sm:inline-block"
            aria-hidden="true"
          />

          {onToggleSidebar && (
            <button
              type="button"
              onClick={onToggleSidebar}
              aria-label={sidebarActive ? 'Switch to top tabs' : 'Show vertical tabs'}
              aria-pressed={sidebarActive}
              title={sidebarActive ? 'Switch to top tabs' : 'Vertical tabs'}
              className={`hidden sm:flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors ${
                sidebarActive
                  ? 'bg-[var(--diynosk-hover)]/75 text-[var(--diynosk-text)]'
                  : 'text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]'
              }`}
            >
              <PanelLeft className="h-4 w-4" strokeWidth={1.65} aria-hidden="true" />
            </button>
          )}

          {(showSplitButton || splitActive) && (
            <button
              type="button"
              onClick={onToggleSplit}
              aria-label={splitActive ? 'Close split view' : 'Open split view'}
              aria-pressed={splitActive}
              title="Split View (Ctrl+\)"
              className={`hidden md:flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors ${
                splitActive
                  ? 'bg-[var(--diynosk-hover)]/75 text-[var(--diynosk-text)]'
                  : 'text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]'
              }`}
            >
              <Columns2 className="h-4 w-4" strokeWidth={1.65} aria-hidden="true" />
            </button>
          )}

          {(() => {
            const activeDownloads = downloads.filter((d) => d.status === 'downloading');
            if (!showDownloadsButton && activeDownloads.length === 0) {
              return null;
            }
            const avgPct =
              activeDownloads.length > 0
                ? Math.round(
                    activeDownloads.reduce((s, d) => s + getDownloadProgressPercent(d), 0) /
                      activeDownloads.length
                  )
                : 0;
            const ringCirc = 2 * Math.PI * 11;
            const dashOffset = ringCirc * (1 - avgPct / 100);
            return (
              <button
                type="button"
                onClick={(e) => handleTriggerPopover('downloads', e.currentTarget)}
                aria-label={
                  activeDownloads.length > 0
                    ? `Downloads (${activeDownloads.length} active, ${avgPct}%)`
                    : 'Downloads'
                }
                aria-expanded={activePopover === 'downloads'}
                title="Downloads (Ctrl+J)"
                className={`relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors ${
                  activePopover === 'downloads'
                    ? 'bg-[var(--diynosk-hover)] text-[var(--diynosk-text)]'
                    : 'text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]'
                }`}
              >
                {activeDownloads.length > 0 && (
                  <svg
                    className="pointer-events-none absolute inset-0 h-8 w-8 -rotate-90"
                    viewBox="0 0 28 28"
                    aria-hidden="true"
                  >
                    <circle
                      cx="14"
                      cy="14"
                      r="11"
                      fill="none"
                      stroke="currentColor"
                      strokeOpacity="0.2"
                      strokeWidth="2"
                    />
                    <circle
                      cx="14"
                      cy="14"
                      r="11"
                      fill="none"
                      stroke={accentColor}
                      strokeWidth="2"
                      strokeDasharray={ringCirc}
                      strokeDashoffset={dashOffset}
                      strokeLinecap="round"
                    />
                  </svg>
                )}
                <Download
                  className="h-4 w-4"
                  strokeWidth={1.65}
                  style={activeDownloads.length > 0 ? { color: accentColor } : undefined}
                  aria-hidden="true"
                />
              </button>
            );
          })()}

          {(showPasswordsButton || vaultMatchCount > 0 || activePopover === 'passwords') && (
            <button
              type="button"
              onClick={(e) => handleTriggerPopover('passwords', e.currentTarget)}
              aria-label={
                vaultMatchCount > 0
                  ? `Passwords (${vaultMatchCount} matching logins)`
                  : vaultUnlocked
                    ? 'Passwords (unlocked)'
                    : 'Passwords'
              }
              aria-expanded={activePopover === 'passwords'}
              title="Passwords (Ctrl+Shift+P)"
              className={`relative flex h-8 shrink-0 items-center justify-center gap-1 rounded-full transition-colors ${
                vaultMatchCount > 0 ? 'px-2' : 'w-8'
              } ${
                activePopover === 'passwords'
                  ? 'bg-[var(--diynosk-hover)] text-[var(--diynosk-text)]'
                  : 'text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]'
              }`}
            >
              <KeyRound
                className="h-4 w-4"
                strokeWidth={1.65}
                style={vaultMatchCount > 0 || vaultUnlocked ? { color: accentColor } : undefined}
                aria-hidden="true"
              />
              {vaultMatchCount > 0 && (
                <span className="font-mono-tabular text-[11px] font-medium text-[var(--diynosk-text)]">
                  {vaultMatchCount}
                </span>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={(e) => handleTriggerPopover('shields', e.currentTarget)}
            aria-expanded={activePopover === 'shields'}
            aria-label={
              shieldsActive
                ? `Dwok Shields active, ${tabBlocked} blocked on this page`
                : siteShieldsPaused
                  ? 'Dwok Shields paused for this site'
                  : 'Dwok Shields off'
            }
            title="Shields"
            className={`flex h-8 shrink-0 items-center justify-center gap-1 rounded-full whitespace-nowrap transition-colors ${
              shieldsActive && !isInternal && tabBlocked > 0 ? 'px-2' : 'w-8'
            } ${
              activePopover === 'shields'
                ? 'bg-[var(--diynosk-hover)] text-[var(--diynosk-text)]'
                : shieldsActive && !isInternal && tabBlocked > 0
                  ? 'text-[var(--diynosk-text)] hover:bg-[var(--diynosk-hover)]'
                  : 'text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]'
            }`}
          >
            {shieldsActive ? (
              <Shield
                className="h-4 w-4"
                strokeWidth={1.65}
                style={!isInternal && tabBlocked > 0 ? { color: accentColor } : undefined}
                aria-hidden="true"
              />
            ) : (
              <ShieldOff className="h-4 w-4" strokeWidth={1.65} aria-hidden="true" />
            )}
            {shieldsActive && !isInternal && tabBlocked > 0 && (
              <span className="font-mono-tabular text-[11px]">{tabBlocked}</span>
            )}
          </button>

          {(showProfileButton || activePopover === 'profile') && (
            <button
              type="button"
              onClick={(e) => handleTriggerPopover('profile', e.currentTarget)}
              aria-label={`Profile ${activeProfile}`}
              aria-expanded={activePopover === 'profile'}
              title={`Profile: ${activeProfile}`}
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors ${
                activePopover === 'profile'
                  ? 'bg-[var(--diynosk-hover)] text-[var(--diynosk-text)]'
                  : 'text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]'
              }`}
            >
              <User className="h-4 w-4" strokeWidth={1.65} aria-hidden="true" />
            </button>
          )}

          <button
            type="button"
            onClick={(e) => handleTriggerPopover('menu', e.currentTarget)}
            aria-label="Browser menu"
            aria-expanded={activePopover === 'menu'}
            title="Menu"
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors ${
              activePopover === 'menu'
                ? 'bg-[var(--diynosk-hover)] text-[var(--diynosk-text)]'
                : 'text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]'
            }`}
          >
            <MoreVertical className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        {/* Loading hairline indicator */}
        {activeTab?.isLoading && (
          <div
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] overflow-hidden bg-transparent"
            aria-hidden="true"
          >
            <div
              className="animate-diynosk-progress h-full w-1/3"
              style={{ backgroundColor: accentColor }}
            />
          </div>
        )}
      </div>

      {/* Chromium / Brave Bookmarks Bar with Folders, Reorder, Context Menu & Inline Add */}
      {bookmarksBarVisible && (() => {
        const rootBookmarks = bookmarks.filter((bm) => !bm.folder?.trim());
        const folderMap = new Map<string, BookmarkItem[]>();
        for (const bm of bookmarks) {
          const fname = bm.folder?.trim();
          if (!fname) continue;
          const list = folderMap.get(fname) ?? [];
          list.push(bm);
          folderMap.set(fname, list);
        }
        const folders = [...folderMap.entries()];

        return (
          <nav
            aria-label="Bookmarks bar"
            className="diynosk-scroll relative flex h-8 items-center gap-1 overflow-x-auto border-t border-[var(--diynosk-border)] px-3 text-xs"
          >
            {folders.map(([folderName, items]) => (
              <button
                key={`folder-${folderName}`}
                type="button"
                onClick={(e) => {
                  const r = e.currentTarget.getBoundingClientRect();
                  setOpenFolder((prev) =>
                    prev?.name === folderName
                      ? null
                      : { name: folderName, left: r.left, top: r.bottom + 4 }
                  );
                }}
                aria-expanded={openFolder?.name === folderName}
                className={`flex h-6 max-w-[160px] shrink-0 items-center gap-1.5 rounded-md px-2 transition-colors ${
                  openFolder?.name === folderName
                    ? 'bg-[var(--diynosk-hover)] text-[var(--diynosk-text)]'
                    : 'text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]'
                }`}
              >
                <Folder
                  className="h-3 w-3 shrink-0 text-[var(--diynosk-muted)]"
                  aria-hidden="true"
                />
                <span className="truncate font-medium">{folderName}</span>
                <span className="font-mono-tabular text-[10px] opacity-60">
                  {items.length}
                </span>
              </button>
            ))}

            {rootBookmarks.length === 0 && folders.length === 0 && (
              <div className="h-4 flex-1" aria-hidden="true" />
            )}

            {rootBookmarks.slice(0, 18).map((bm) => (
              <button
                key={bm.id}
                type="button"
                draggable={Boolean(onReorderBookmark)}
                onDragStart={(e) => {
                  setDraggingBookmarkId(bm.id);
                  e.dataTransfer.effectAllowed = 'move';
                  e.dataTransfer.setData('text/plain', bm.id);
                }}
                onDragOver={(e) => {
                  if (draggingBookmarkId && draggingBookmarkId !== bm.id) {
                    e.preventDefault();
                  }
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  const src = draggingBookmarkId || e.dataTransfer.getData('text/plain');
                  if (src && src !== bm.id && onReorderBookmark) {
                    onReorderBookmark(src, bm.id);
                  }
                  setDraggingBookmarkId(null);
                }}
                onDragEnd={() => setDraggingBookmarkId(null)}
                onClick={(e) => {
                  if (e.ctrlKey || e.metaKey) {
                    onNavigateBookmark(bm.url, true);
                  } else {
                    onNavigateBookmark(bm.url, false);
                  }
                }}
                onAuxClick={(e) => {
                  if (e.button === 1) {
                    e.preventDefault();
                    onNavigateBookmark(bm.url, true);
                  }
                }}
                onContextMenu={(e) => {
                  e.preventDefault();
                  onBookmarkContextMenu?.(bm, e.clientX, e.clientY);
                }}
                title={`${bm.title} — ${getDisplayHost(bm.url)} (Middle-click for new tab, right-click for options)`}
                className="flex h-6 max-w-[164px] shrink-0 items-center gap-1.5 rounded-md px-2 text-[var(--diynosk-muted)] transition-colors hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
              >
                <SiteFavicon url={bm.url} title={bm.title} size={14} />
                <span className="truncate">{bm.title}</span>
              </button>
            ))}

            {onAddBookmarkFromBar && (
              <button
                type="button"
                onClick={(e) => {
                  const r = e.currentTarget.getBoundingClientRect();
                  onAddBookmarkFromBar({
                    top: r.top,
                    left: r.left,
                    right: r.right,
                    bottom: r.bottom,
                  });
                }}
                aria-label="Add bookmark to bar"
                title="Add bookmark"
                className="ml-auto flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[var(--diynosk-muted)] transition-colors hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}

            {openFolder && (
              <div
                className="fixed inset-0 z-40"
                onClick={() => setOpenFolder(null)}
              >
                <div
                  role="menu"
                  aria-label={`Folder ${openFolder.name}`}
                  onClick={(e) => e.stopPropagation()}
                  style={{
                    top: Math.min(openFolder.top, window.innerHeight - 160),
                    left: Math.max(8, Math.min(openFolder.left, window.innerWidth - 248)),
                  }}
                  className="fixed w-60 rounded-xl border border-[var(--diynosk-border)] bg-[var(--diynosk-surface-elevated)] p-1.5 shadow-2xl"
                >
                  {(folderMap.get(openFolder.name) ?? []).map((bm) => (
                    <button
                      key={bm.id}
                      type="button"
                      role="menuitem"
                      onClick={(e) => {
                        onNavigateBookmark(bm.url, e.ctrlKey || e.metaKey);
                        setOpenFolder(null);
                      }}
                      onAuxClick={(e) => {
                        if (e.button === 1) {
                          e.preventDefault();
                          onNavigateBookmark(bm.url, true);
                          setOpenFolder(null);
                        }
                      }}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        setOpenFolder(null);
                        onBookmarkContextMenu?.(bm, e.clientX, e.clientY);
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs hover:bg-[var(--diynosk-hover)]"
                    >
                      <SiteFavicon url={bm.url} title={bm.title} size={14} />
                      <span className="min-w-0 flex-1 truncate text-[var(--diynosk-text)]">
                        {bm.title}
                      </span>
                      <span className="truncate text-[10px] text-[var(--diynosk-muted)]">
                        {getDisplayHost(bm.url)}
                      </span>
                    </button>
                  ))}
                  {(folderMap.get(openFolder.name) ?? []).length > 1 && onOpenAllBookmarks && (
                    <div className="mt-1 border-t border-[var(--diynosk-border)] pt-1">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          const urls = (folderMap.get(openFolder.name) ?? []).map((b) => b.url);
                          onOpenAllBookmarks(urls);
                          setOpenFolder(null);
                        }}
                        className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-[var(--diynosk-text)] hover:bg-[var(--diynosk-hover)]"
                      >
                        <span className="flex items-center gap-2">
                          <ExternalLink className="h-3.5 w-3.5 text-[var(--diynosk-muted)]" aria-hidden="true" />
                          Open all in new tabs
                        </span>
                        <span className="font-mono-tabular text-[10px] text-[var(--diynosk-muted)]">
                          {(folderMap.get(openFolder.name) ?? []).length}
                        </span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </nav>
        );
      })()}

      {navMenu && onJumpToHistoryIndex && (
        <div
          className="fixed inset-0 z-40"
          onClick={() => setNavMenu(null)}
          onContextMenu={(e) => {
            e.preventDefault();
            setNavMenu(null);
          }}
        >
          <div
            role="menu"
            aria-label={navMenu.direction === 'back' ? 'Back history' : 'Forward history'}
            onClick={(e) => e.stopPropagation()}
            style={{
              top: navMenu.top,
              left: Math.max(8, Math.min(navMenu.left, window.innerWidth - 260)),
            }}
            className="fixed w-64 rounded-xl border border-[var(--diynosk-border)] bg-[var(--diynosk-surface-elevated)] p-1.5 text-xs shadow-2xl"
          >
            {(navMenu.direction === 'back'
              ? navHistoryEntries
                  .slice(0, navHistoryIndex)
                  .map((url, idx) => ({ url, idx }))
                  .reverse()
              : navHistoryEntries
                  .slice(navHistoryIndex + 1)
                  .map((url, offset) => ({ url, idx: navHistoryIndex + 1 + offset }))
            )
              .slice(0, 10)
              .map((item) => (
                <button
                  key={`${item.idx}-${item.url}`}
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onJumpToHistoryIndex(item.idx);
                    setNavMenu(null);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[var(--diynosk-text)] hover:bg-[var(--diynosk-hover)]"
                >
                  <SiteFavicon url={item.url} title={getDisplayHost(item.url)} size={14} />
                  <span className="min-w-0 flex-1 truncate">
                    {getDisplayHost(item.url)}
                  </span>
                </button>
              ))}
          </div>
        </div>
      )}
    </div>
  );
}
