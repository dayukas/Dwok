import { FormEvent, RefObject } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Columns2,
  EyeOff,
  Home,
  Lock,
  MoreVertical,
  RotateCw,
  Search,
  Shield,
  ShieldAlert,
  ShieldOff,
  Star,
  User,
} from 'lucide-react';
import { Bookmark, TabMeta } from '../../types/browser';
import { getDisplayHost, isSecureUrl } from '../../utils/url';

export type ActivePopover =
  | 'shields'
  | 'site-info'
  | 'zoom'
  | 'profile'
  | 'menu'
  | null;

interface OmniboxBarProps {
  activeTab: TabMeta | null;
  addressValue: string;
  adblockEnabled: boolean;
  totalBlocked: number;
  isBookmarked: boolean;
  canGoBack: boolean;
  canGoForward: boolean;
  bookmarksBarVisible: boolean;
  bookmarks: Bookmark[];
  splitActive: boolean;
  readerMode: boolean;
  activeProfile: string;
  activePopover: ActivePopover;
  accentColor: string;
  inputRef: RefObject<HTMLInputElement | null>;
  onAddressChange: (value: string) => void;
  onSubmitAddress: (raw: string) => void;
  onGoBack: () => void;
  onGoForward: () => void;
  onReload: () => void;
  onGoHome: () => void;
  onToggleBookmark: () => void;
  onToggleSplit: () => void;
  onToggleReaderMode: () => void;
  onTogglePopover: (popover: Exclude<ActivePopover, null>) => void;
  onOpenFind: () => void;
  onNavigateBookmark: (url: string) => void;
}

export function OmniboxBar({
  activeTab,
  addressValue,
  adblockEnabled,
  totalBlocked,
  isBookmarked,
  canGoBack,
  canGoForward,
  bookmarksBarVisible,
  bookmarks,
  splitActive,
  readerMode,
  activeProfile,
  activePopover,
  accentColor,
  inputRef,
  onAddressChange,
  onSubmitAddress,
  onGoBack,
  onGoForward,
  onReload,
  onGoHome,
  onToggleBookmark,
  onToggleSplit,
  onToggleReaderMode,
  onTogglePopover,
  onOpenFind,
  onNavigateBookmark,
}: OmniboxBarProps) {
  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSubmitAddress(addressValue);
    inputRef.current?.blur();
  };

  const isInternal = !activeTab || activeTab.isInternal;
  const secure = activeTab ? isSecureUrl(activeTab.url) : false;
  const zoomPercent = Math.round((activeTab?.zoomLevel ?? 1) * 100);

  return (
    <div className="relative shrink-0 border-b border-[var(--diynosk-border)] bg-[var(--diynosk-toolbar)]">
      {/* Main Brave/Chrome Navigation Toolbar */}
      <div className="relative flex h-11 items-center gap-1.5 px-2.5">
        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={onGoBack}
            disabled={!canGoBack}
            aria-label="Back"
            title="Back"
            className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--diynosk-muted)] transition-colors hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)] disabled:opacity-30 disabled:hover:bg-transparent"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onGoForward}
            disabled={!canGoForward}
            aria-label="Forward"
            title="Forward"
            className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--diynosk-muted)] transition-colors hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)] disabled:opacity-30 disabled:hover:bg-transparent"
          >
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onReload}
            aria-label="Reload page"
            title="Reload (Ctrl+R)"
            className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--diynosk-muted)] transition-colors hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
          >
            <RotateCw
              className={`h-3.5 w-3.5 ${activeTab?.isLoading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
          </button>
          <button
            type="button"
            onClick={onGoHome}
            aria-label="Home"
            title="Home"
            className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--diynosk-muted)] transition-colors hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
          >
            <Home className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        {/* Chrome/Brave Pill-Shaped Omnibox */}
        <form
          onSubmit={handleSubmit}
          className={`flex h-8 min-w-0 flex-1 items-center gap-1.5 rounded-full border bg-[var(--diynosk-omnibox)] px-2 transition-colors ${
            activeTab?.isPrivate
              ? 'border-[#8B5CF6]/45 focus-within:border-[#8B5CF6]'
              : 'border-transparent focus-within:border-[var(--diynosk-accent)]'
          }`}
        >
          <button
            type="button"
            onClick={() => onTogglePopover('site-info')}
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
            value={addressValue}
            onChange={(e) => onAddressChange(e.target.value)}
            onFocus={(e) => e.currentTarget.select()}
            placeholder={
              activeTab?.isPrivate
                ? 'Private browsing · history & cookies stay unrecorded'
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
                onClick={() => onTogglePopover('zoom')}
                aria-label={`Page zoom ${zoomPercent}%`}
                title="Adjust page zoom (Ctrl+0 to reset)"
                className="font-mono-tabular rounded-full px-2 py-0.5 text-[11px] font-medium text-[var(--diynosk-text)] hover:bg-[var(--diynosk-hover)]"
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
                onClick={onToggleBookmark}
                aria-label={isBookmarked ? 'Remove bookmark' : 'Bookmark this page'}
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

        {/* Brave Shields + Split View + Find + Profile + Chromium 3-Dot Menu */}
        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={() => onTogglePopover('shields')}
            aria-expanded={activePopover === 'shields'}
            aria-label={
              adblockEnabled
                ? `Diynosk Shields active, ${totalBlocked} blocked`
                : 'Diynosk Shields off'
            }
            title="Diynosk Shields (Ads, Trackers & Fingerprinting)"
            className={`flex h-8 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              activePopover === 'shields'
                ? 'bg-[var(--diynosk-hover)] text-[var(--diynosk-text)]'
                : 'text-[var(--diynosk-text)] hover:bg-[var(--diynosk-hover)]'
            }`}
          >
            {adblockEnabled ? (
              <Shield className="h-4 w-4" style={{ color: accentColor }} aria-hidden="true" />
            ) : (
              <ShieldOff className="h-4 w-4 text-[var(--diynosk-muted)]" aria-hidden="true" />
            )}
            <span className="font-mono-tabular text-[11px]">
              {adblockEnabled ? totalBlocked : 'Off'}
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleSplit}
            aria-label={splitActive ? 'Close split view' : 'Open split view'}
            aria-pressed={splitActive}
            title="Split View (Ctrl+\)"
            className={`flex h-8 w-8 items-center justify-center rounded-full transition-colors ${
              splitActive
                ? 'bg-[var(--diynosk-hover)] text-[var(--diynosk-text)]'
                : 'text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]'
            }`}
          >
            <Columns2 className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onOpenFind}
            aria-label="Find in page"
            title="Find in page (Ctrl+F)"
            className="hidden sm:flex h-8 w-8 items-center justify-center rounded-full text-[var(--diynosk-muted)] transition-colors hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
          >
            <Search className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => onTogglePopover('profile')}
            aria-label={`Profile ${activeProfile}`}
            aria-expanded={activePopover === 'profile'}
            title={`Active identity: ${activeProfile}`}
            className={`flex h-8 items-center gap-1.5 rounded-full px-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              activePopover === 'profile'
                ? 'bg-[var(--diynosk-hover)] text-[var(--diynosk-text)]'
                : 'text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]'
            }`}
          >
            <User className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden md:inline text-[11px]">{activeProfile}</span>
          </button>

          <button
            type="button"
            onClick={() => onTogglePopover('menu')}
            aria-label="Browser menu"
            aria-expanded={activePopover === 'menu'}
            title="Customize and control Diynosk"
            className={`flex h-8 w-8 items-center justify-center rounded-full transition-colors ${
              activePopover === 'menu'
                ? 'bg-[var(--diynosk-hover)] text-[var(--diynosk-text)]'
                : 'text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]'
            }`}
          >
            <MoreVertical className="h-4 w-4" aria-hidden="true" />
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

      {/* Chromium-style Bookmarks Bar */}
      {bookmarksBarVisible && (
        <nav
          aria-label="Bookmarks bar"
          className="diynosk-scroll flex h-8 items-center gap-1 overflow-x-auto border-t border-[var(--diynosk-border)] px-3 text-xs"
        >
          {bookmarks.length === 0 ? (
            <span className="text-[11px] text-[var(--diynosk-muted)]">
              Bookmarks bar empty — press Ctrl+D to bookmark any site
            </span>
          ) : (
            bookmarks.slice(0, 12).map((bm) => (
              <button
                key={bm.id}
                type="button"
                onClick={() => onNavigateBookmark(bm.url)}
                title={`${bm.title} — ${getDisplayHost(bm.url)}`}
                className="flex h-6 max-w-[160px] shrink-0 items-center gap-1.5 rounded-md px-2 text-[var(--diynosk-muted)] transition-colors hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
              >
                <Star className="h-3 w-3 shrink-0" style={{ color: accentColor }} aria-hidden="true" />
                <span className="truncate">{bm.title}</span>
              </button>
            ))
          )}
        </nav>
      )}
    </div>
  );
}
