import { FormEvent, RefObject } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Download,
  History,
  Home,
  Lock,
  RotateCw,
  Search,
  Settings,
  Shield,
  ShieldOff,
  Star,
} from 'lucide-react';
import { DrawerTab, TabLayoutMode, TabMeta } from '../../types/browser';
import { isSecureUrl } from '../../utils/url';

interface OmniboxBarProps {
  activeTab: TabMeta | null;
  addressValue: string;
  adblockEnabled: boolean;
  totalBlocked: number;
  isBookmarked: boolean;
  canGoBack: boolean;
  canGoForward: boolean;
  tabLayout: TabLayoutMode;
  activeDrawer: DrawerTab;
  accentColor: string;
  inputRef: RefObject<HTMLInputElement | null>;
  onAddressChange: (value: string) => void;
  onSubmitAddress: (raw: string) => void;
  onGoBack: () => void;
  onGoForward: () => void;
  onReload: () => void;
  onGoHome: () => void;
  onToggleBookmark: () => void;
  onToggleAdblock: () => void;
  onOpenDrawer: (drawer: DrawerTab) => void;
}

export function OmniboxBar({
  activeTab,
  addressValue,
  adblockEnabled,
  totalBlocked,
  isBookmarked,
  canGoBack,
  canGoForward,
  tabLayout,
  activeDrawer,
  accentColor,
  inputRef,
  onAddressChange,
  onSubmitAddress,
  onGoBack,
  onGoForward,
  onReload,
  onGoHome,
  onToggleBookmark,
  onToggleAdblock,
  onOpenDrawer,
}: OmniboxBarProps) {
  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSubmitAddress(addressValue);
    inputRef.current?.blur();
  };

  const secure = activeTab ? isSecureUrl(activeTab.url) : false;

  return (
    <div className="relative flex h-12 shrink-0 items-center gap-2 border-b border-[var(--diynosk-border)] bg-[var(--diynosk-bg)] px-3">
      {/* Navigation controls */}
      <div className="flex items-center gap-0.5 shrink-0">
        <button
          type="button"
          onClick={onGoBack}
          disabled={!canGoBack}
          aria-label="Back"
          title="Back"
          className="flex h-8 w-8 items-center justify-center rounded-md text-[#9BA3B4] transition-colors hover:bg-white/6 hover:text-white disabled:opacity-30 disabled:hover:bg-transparent"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={onGoForward}
          disabled={!canGoForward}
          aria-label="Forward"
          title="Forward"
          className="flex h-8 w-8 items-center justify-center rounded-md text-[#9BA3B4] transition-colors hover:bg-white/6 hover:text-white disabled:opacity-30 disabled:hover:bg-transparent"
        >
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={onReload}
          aria-label="Reload page"
          title="Reload (Ctrl+R)"
          className="flex h-8 w-8 items-center justify-center rounded-md text-[#9BA3B4] transition-colors hover:bg-white/6 hover:text-white"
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
          className="flex h-8 w-8 items-center justify-center rounded-md text-[#9BA3B4] transition-colors hover:bg-white/6 hover:text-white"
        >
          <Home className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* Omnibox input */}
      <form
        onSubmit={handleSubmit}
        className="flex min-w-0 flex-1 items-center gap-2 rounded-lg border border-[var(--diynosk-border)] bg-[var(--diynosk-surface)] px-3 py-1.5 transition-colors focus-within:border-white/25 focus-within:bg-[var(--diynosk-surface-elevated)]"
      >
        <span className="shrink-0 text-[#737C8C]" aria-hidden="true">
          {secure ? (
            <Lock className="h-3.5 w-3.5 text-[#10B981]" />
          ) : (
            <Search className="h-3.5 w-3.5" />
          )}
        </span>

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
          placeholder="Search or enter website URL"
          spellCheck={false}
          autoComplete="off"
          className="w-full min-w-0 bg-transparent text-sm text-[#ECEEF2] placeholder:text-[#6D7584] focus:outline-none"
        />

        {activeTab && !activeTab.isInternal && (
          <button
            type="button"
            onClick={onToggleBookmark}
            aria-label={isBookmarked ? 'Remove bookmark' : 'Bookmark this page'}
            aria-pressed={isBookmarked}
            title="Bookmark (Ctrl+D)"
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded text-[#8E96A6] transition-colors hover:bg-white/8 hover:text-white"
          >
            <Star
              className="h-3.5 w-3.5"
              style={isBookmarked ? { color: accentColor, fill: accentColor } : undefined}
              aria-hidden="true"
            />
          </button>
        )}
      </form>

      {/* Right controls */}
      <div className="flex items-center gap-1 shrink-0">
        <button
          type="button"
          onClick={onToggleAdblock}
          aria-pressed={adblockEnabled}
          aria-label={
            adblockEnabled
              ? `Ad and tracker blocker on, ${totalBlocked} blocked`
              : 'Ad and tracker blocker off'
          }
          title={adblockEnabled ? 'Disable domain blocker' : 'Enable domain blocker'}
          className={`flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
            adblockEnabled
              ? 'text-[#D5DAE3] hover:bg-white/6 hover:text-white'
              : 'text-[#6D7584] hover:bg-white/6 hover:text-[#D5DAE3]'
          }`}
        >
          {adblockEnabled ? (
            <Shield className="h-3.5 w-3.5" style={{ color: accentColor }} aria-hidden="true" />
          ) : (
            <ShieldOff className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          <span className="font-mono-tabular">{adblockEnabled ? totalBlocked : 'Off'}</span>
        </button>

        {tabLayout === 'topbar' && (
          <>
            <button
              type="button"
              onClick={() => onOpenDrawer(activeDrawer === 'bookmarks' ? null : 'bookmarks')}
              aria-label="Bookmarks"
              title="Bookmarks"
              className="flex h-8 w-8 items-center justify-center rounded-md text-[#9BA3B4] hover:bg-white/6 hover:text-white"
            >
              <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onOpenDrawer(activeDrawer === 'history' ? null : 'history')}
              aria-label="History"
              title="History (Ctrl+H)"
              className="flex h-8 w-8 items-center justify-center rounded-md text-[#9BA3B4] hover:bg-white/6 hover:text-white"
            >
              <History className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onOpenDrawer(activeDrawer === 'downloads' ? null : 'downloads')}
              aria-label="Downloads"
              title="Downloads"
              className="flex h-8 w-8 items-center justify-center rounded-md text-[#9BA3B4] hover:bg-white/6 hover:text-white"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </>
        )}

        <button
          type="button"
          onClick={() => onOpenDrawer(activeDrawer === 'settings' ? null : 'settings')}
          aria-label="Browser settings"
          title="Settings"
          className={`flex h-8 w-8 items-center justify-center rounded-md transition-colors ${
            activeDrawer === 'settings'
              ? 'bg-white/10 text-white'
              : 'text-[#9BA3B4] hover:bg-white/6 hover:text-white'
          }`}
        >
          <Settings className="h-3.5 w-3.5" aria-hidden="true" />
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
  );
}
