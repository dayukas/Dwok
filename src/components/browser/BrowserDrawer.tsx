import { FormEvent, useState } from 'react';
import {
  Bookmark,
  CheckCircle2,
  Download,
  ExternalLink,
  History,
  RefreshCw,
  Settings,
  Trash2,
  X,
} from 'lucide-react';
import {
  BrowserSettings,
  BrowserStore,
  DownloadItem,
  DrawerTab,
  UpdateCheckState,
} from '../../types/browser';
import { ACCENT_PRESETS } from '../../utils/browserState';
import { normalizeDomainRule } from '../../utils/adblock';
import { getDisplayHost, SEARCH_ENGINES } from '../../utils/url';

interface BrowserDrawerProps {
  drawer: DrawerTab;
  store: BrowserStore;
  downloads: DownloadItem[];
  version: string;
  updateState: UpdateCheckState;
  onClose: () => void;
  onNavigate: (url: string) => void;
  onRemoveBookmark: (id: string) => void;
  onDeleteHistoryEntry: (id: string) => void;
  onClearHistory: () => void;
  onClearDownloads: () => void;
  onUpdateSettings: (patch: Partial<BrowserSettings>) => void;
  onCheckUpdates: () => void;
  onInstallUpdate: () => void;
}

const DRAWER_TITLES: Record<Exclude<DrawerTab, null>, string> = {
  bookmarks: 'Bookmarks',
  history: 'History',
  downloads: 'Downloads',
  settings: 'Settings',
};

export function BrowserDrawer({
  drawer,
  store,
  downloads,
  version,
  updateState,
  onClose,
  onNavigate,
  onRemoveBookmark,
  onDeleteHistoryEntry,
  onClearHistory,
  onClearDownloads,
  onUpdateSettings,
  onCheckUpdates,
  onInstallUpdate,
}: BrowserDrawerProps) {
  const [historyFilter, setHistoryFilter] = useState('');
  const [domainInput, setDomainInput] = useState('');

  if (!drawer) return null;

  const { settings } = store;

  const filteredHistory = store.history.filter(
    (item) =>
      item.title.toLowerCase().includes(historyFilter.toLowerCase()) ||
      item.url.toLowerCase().includes(historyFilter.toLowerCase())
  );

  const handleAddDomain = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const rule = normalizeDomainRule(domainInput);
    if (!rule || settings.customBlockedDomains.includes(rule)) {
      setDomainInput('');
      return;
    }
    onUpdateSettings({
      customBlockedDomains: [...settings.customBlockedDomains, rule],
    });
    setDomainInput('');
  };

  return (
    <aside
      role="dialog"
      aria-label={DRAWER_TITLES[drawer]}
      className="flex h-full w-full max-w-[360px] shrink-0 flex-col border-l border-[var(--diynosk-border)] bg-[var(--diynosk-surface)] shadow-2xl"
    >
      <div className="flex h-12 shrink-0 items-center justify-between border-b border-[var(--diynosk-border)] px-4">
        <div className="flex items-center gap-2 text-sm font-semibold text-white">
          {drawer === 'bookmarks' && <Bookmark className="h-4 w-4 text-[#8E96A6]" />}
          {drawer === 'history' && <History className="h-4 w-4 text-[#8E96A6]" />}
          {drawer === 'downloads' && <Download className="h-4 w-4 text-[#8E96A6]" />}
          {drawer === 'settings' && <Settings className="h-4 w-4 text-[#8E96A6]" />}
          <span>{DRAWER_TITLES[drawer]}</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={`Close ${DRAWER_TITLES[drawer]}`}
          className="flex h-7 w-7 items-center justify-center rounded-md text-[#8E96A6] hover:bg-white/8 hover:text-white"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="diynosk-scroll flex-1 overflow-y-auto p-4">
        {drawer === 'bookmarks' && (
          <div className="space-y-2">
            {store.bookmarks.length === 0 ? (
              <p className="py-8 text-center text-xs text-[#7E8798]">
                No bookmarks yet. Click the star icon in the address bar to save a page.
              </p>
            ) : (
              store.bookmarks.map((bm) => (
                <div
                  key={bm.id}
                  className="group flex items-center gap-2 rounded-lg border border-transparent p-2.5 transition-colors hover:border-white/8 hover:bg-white/[0.04]"
                >
                  <button
                    type="button"
                    onClick={() => {
                      onNavigate(bm.url);
                      onClose();
                    }}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className="truncate text-sm font-medium text-[#ECEEF2]">
                      {bm.title}
                    </div>
                    <div className="truncate text-xs text-[#7A8394]">
                      {getDisplayHost(bm.url)}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveBookmark(bm.id)}
                    aria-label={`Delete bookmark ${bm.title}`}
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded text-[#7A8394] opacity-70 hover:bg-white/8 hover:text-[#F87171] hover:opacity-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              ))
            )}
          </div>
        )}

        {drawer === 'history' && (
          <div>
            <div className="flex items-center gap-2">
              <label htmlFor="history-search" className="sr-only">
                Filter browsing history
              </label>
              <input
                id="history-search"
                type="text"
                value={historyFilter}
                onChange={(e) => setHistoryFilter(e.target.value)}
                placeholder="Filter history…"
                className="h-9 min-w-0 flex-1 rounded-md border border-white/10 bg-black/25 px-3 text-xs text-white placeholder:text-[#6D7584] focus:border-white/25 focus:outline-none"
              />
              {store.history.length > 0 && (
                <button
                  type="button"
                  onClick={onClearHistory}
                  className="h-9 shrink-0 rounded-md border border-white/10 px-2.5 text-xs text-[#9BA3B4] hover:bg-white/6 hover:text-white"
                >
                  Clear
                </button>
              )}
            </div>

            <div className="mt-4 space-y-1.5">
              {filteredHistory.length === 0 ? (
                <p className="py-8 text-center text-xs text-[#7E8798]">
                  No matching history entries.
                </p>
              ) : (
                filteredHistory.map((item) => (
                  <div
                    key={item.id}
                    className="group flex items-center gap-2 rounded-lg p-2.5 transition-colors hover:bg-white/[0.04]"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onNavigate(item.url);
                        onClose();
                      }}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="truncate text-sm font-medium text-[#ECEEF2]">
                        {item.title}
                      </div>
                      <div className="truncate text-[11px] text-[#7A8394]">
                        {getDisplayHost(item.url)}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteHistoryEntry(item.id)}
                      aria-label={`Remove history entry ${item.title}`}
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded text-[#7A8394] opacity-0 hover:bg-white/8 hover:text-white group-hover:opacity-100 focus:opacity-100"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {drawer === 'downloads' && (
          <div>
            <div className="flex items-center justify-between">
              <p className="text-xs text-[#8E96A6]">
                Recent file downloads handled by WebView2
              </p>
              {downloads.length > 0 && (
                <button
                  type="button"
                  onClick={onClearDownloads}
                  className="text-xs text-[#9BA3B4] hover:text-white"
                >
                  Clear
                </button>
              )}
            </div>

            <div className="mt-4 space-y-2">
              {downloads.length === 0 ? (
                <p className="py-8 text-center text-xs text-[#7E8798]">
                  No downloads in this session.
                </p>
              ) : (
                downloads.map((dl) => (
                  <div
                    key={dl.id}
                    className="rounded-lg border border-[var(--diynosk-border)] bg-black/20 p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-medium text-[#ECEEF2]">
                        {dl.fileName}
                      </span>
                      <span className="shrink-0 text-[11px] capitalize text-[#8E96A6]">
                        {dl.status}
                      </span>
                    </div>
                    <div className="mt-1 truncate text-[11px] text-[#7A8394]">
                      {dl.path ?? dl.url}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {drawer === 'settings' && (
          <div className="space-y-6">
            {/* Appearance */}
            <div>
              <h3 className="text-xs font-semibold text-[#D5DAE3]">Appearance</h3>
              <div className="mt-3 grid grid-cols-2 gap-2">
                {(['obsidian', 'pure-black'] as const).map((themeId) => {
                  const active = settings.theme === themeId;
                  return (
                    <button
                      key={themeId}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onUpdateSettings({ theme: themeId })}
                      className={`h-9 rounded-lg border text-xs font-medium ${
                        active
                          ? 'border-white/30 bg-white/10 text-white'
                          : 'border-[var(--diynosk-border)] bg-transparent text-[#9BA3B4] hover:text-white'
                      }`}
                    >
                      {themeId === 'obsidian' ? 'Obsidian Dark' : 'Pure Black'}
                    </button>
                  );
                })}
              </div>

              <div className="mt-3 flex items-center justify-between">
                <span className="text-xs text-[#8E96A6]">Accent color</span>
                <div className="flex items-center gap-2">
                  {ACCENT_PRESETS.map((preset) => {
                    const selected =
                      preset.hex.toLowerCase() ===
                      settings.accentColor.toLowerCase();
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => onUpdateSettings({ accentColor: preset.hex })}
                        aria-label={`Accent ${preset.label}`}
                        aria-pressed={selected}
                        className={`h-5 w-5 rounded-full ${
                          selected ? 'ring-2 ring-white ring-offset-2 ring-offset-[var(--diynosk-surface)]' : ''
                        }`}
                        style={{ backgroundColor: preset.hex }}
                      />
                    );
                  })}
                </div>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2">
                {(['sidebar', 'topbar'] as const).map((layoutId) => {
                  const active = settings.tabLayout === layoutId;
                  return (
                    <button
                      key={layoutId}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onUpdateSettings({ tabLayout: layoutId })}
                      className={`h-9 rounded-lg border text-xs font-medium transition-colors ${
                        active
                          ? 'border-white/30 bg-white/10 text-white'
                          : 'border-[var(--diynosk-border)] bg-transparent text-[#9BA3B4] hover:text-white'
                      }`}
                    >
                      {layoutId === 'sidebar' ? 'Vertical sidebar' : 'Top tab bar'}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Search & Homepage */}
            <div className="border-t border-[var(--diynosk-border)] pt-5">
              <h3 className="text-xs font-semibold text-[#D5DAE3]">Search &amp; Startup</h3>
              <label htmlFor="setting-engine" className="mt-3 block text-xs text-[#8E96A6]">
                Default search engine
              </label>
              <select
                id="setting-engine"
                value={settings.searchEngine}
                onChange={(e) =>
                  onUpdateSettings({
                    searchEngine: e.target.value as BrowserSettings['searchEngine'],
                  })
                }
                className="mt-1.5 h-9 w-full rounded-md border border-white/10 bg-[#0D0F14] px-3 text-xs text-white focus:border-white/25 focus:outline-none"
              >
                {SEARCH_ENGINES.map((engine) => (
                  <option key={engine.id} value={engine.id}>
                    {engine.label}
                  </option>
                ))}
              </select>

              <label htmlFor="setting-homepage" className="mt-3 block text-xs text-[#8E96A6]">
                Homepage
              </label>
              <input
                id="setting-homepage"
                type="text"
                value={settings.homepage}
                onChange={(e) => onUpdateSettings({ homepage: e.target.value })}
                placeholder="diynosk://newtab"
                className="mt-1.5 h-9 w-full rounded-md border border-white/10 bg-black/25 px-3 text-xs text-white placeholder:text-[#6D7584] focus:border-white/25 focus:outline-none"
              />
            </div>

            {/* Privacy & Ad Blocking */}
            <div className="border-t border-[var(--diynosk-border)] pt-5">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-xs font-semibold text-[#D5DAE3]">
                    Ad &amp; Tracker Blocker
                  </h3>
                  <p className="mt-0.5 text-[11px] text-[#7A8394]">
                    Blocks known ad/tracker hosts at navigation
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.adblockEnabled}
                  aria-label="Toggle ad and tracker blocker"
                  onClick={() =>
                    onUpdateSettings({ adblockEnabled: !settings.adblockEnabled })
                  }
                  className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
                    settings.adblockEnabled ? '' : 'bg-white/15'
                  }`}
                  style={
                    settings.adblockEnabled
                      ? { backgroundColor: settings.accentColor }
                      : undefined
                  }
                >
                  <span
                    className={`block h-4 w-4 rounded-full bg-white transition-transform ${
                      settings.adblockEnabled ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              <form onSubmit={handleAddDomain} className="mt-3 flex gap-2">
                <label htmlFor="custom-block-domain" className="sr-only">
                  Add custom blocked domain
                </label>
                <input
                  id="custom-block-domain"
                  type="text"
                  value={domainInput}
                  onChange={(e) => setDomainInput(e.target.value)}
                  placeholder="Block domain (e.g. ads.example.com)"
                  className="h-8 min-w-0 flex-1 rounded-md border border-white/10 bg-black/25 px-2.5 text-xs text-white placeholder:text-[#6D7584] focus:border-white/25 focus:outline-none"
                />
                <button
                  type="submit"
                  className="h-8 shrink-0 rounded-md border border-white/12 px-2.5 text-xs font-medium text-[#ECEEF2] hover:bg-white/8"
                >
                  Add
                </button>
              </form>

              {settings.customBlockedDomains.length > 0 && (
                <div className="mt-2.5 space-y-1">
                  {settings.customBlockedDomains.map((domain) => (
                    <div
                      key={domain}
                      className="flex items-center justify-between rounded bg-white/[0.03] px-2.5 py-1.5 text-xs text-[#D5DAE3]"
                    >
                      <span className="truncate font-mono">{domain}</span>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateSettings({
                            customBlockedDomains: settings.customBlockedDomains.filter(
                              (d) => d !== domain
                            ),
                          })
                        }
                        aria-label={`Remove blocked domain ${domain}`}
                        className="text-[#7A8394] hover:text-white"
                      >
                        <X className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Check for Updates (tauri-plugin-updater) */}
            <div className="border-t border-[var(--diynosk-border)] pt-5">
              <div className="flex items-baseline justify-between">
                <h3 className="text-xs font-semibold text-[#D5DAE3]">
                  Updates
                </h3>
                <span
                  data-testid="current-app-version"
                  className="font-mono-tabular text-xs text-[#8E96A6]"
                >
                  v{version}
                </span>
              </div>

              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  onClick={onCheckUpdates}
                  disabled={
                    updateState.status === 'checking' ||
                    updateState.status === 'installing'
                  }
                  className="inline-flex h-9 flex-1 items-center justify-center gap-2 rounded-lg border border-white/12 bg-white/[0.04] px-3 text-xs font-medium text-white transition-colors hover:bg-white/[0.08] disabled:opacity-50"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${
                      updateState.status === 'checking' ? 'animate-spin' : ''
                    }`}
                    aria-hidden="true"
                  />
                  {updateState.status === 'checking'
                    ? 'Checking…'
                    : 'Check for Updates'}
                </button>

                {updateState.status === 'available' && (
                  <button
                    type="button"
                    onClick={onInstallUpdate}
                    className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-medium text-white"
                    style={{ backgroundColor: settings.accentColor }}
                  >
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    Install
                  </button>
                )}
              </div>

              {updateState.message && (
                <div
                  data-testid="update-status-message"
                  className="mt-2.5 flex items-start gap-2 text-xs leading-relaxed text-[#9BA3B4]"
                >
                  {updateState.status === 'up-to-date' && (
                    <CheckCircle2
                      className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#10B981]"
                      aria-hidden="true"
                    />
                  )}
                  <span>{updateState.message}</span>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
