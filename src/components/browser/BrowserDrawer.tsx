import { FormEvent, useState } from 'react';
import {
  Bookmark,
  CheckCircle2,
  Cpu,
  Download,
  ExternalLink,
  History,
  Keyboard,
  RefreshCw,
  Settings,
  Shield,
  Trash2,
  X,
} from 'lucide-react';
import {
  BlockedRequestLog,
  BrowserSettings,
  BrowserStore,
  DownloadItem,
  DrawerTab,
  FingerprintMode,
  TabMeta,
  UpdateCheckState,
} from '../../types/browser';
import { ACCENT_PRESETS, PROFILE_PRESETS } from '../../utils/browserState';
import { normalizeDomainRule } from '../../utils/adblock';
import { getDisplayHost, SEARCH_ENGINES } from '../../utils/url';

interface BrowserDrawerProps {
  drawer: DrawerTab;
  store: BrowserStore;
  activeTab: TabMeta | null;
  downloads: DownloadItem[];
  blockedLogs: BlockedRequestLog[];
  version: string;
  updateState: UpdateCheckState;
  onClose: () => void;
  onNavigate: (url: string) => void;
  onRemoveBookmark: (id: string) => void;
  onDeleteHistoryEntry: (id: string) => void;
  onClearHistory: () => void;
  onClearDownloads: () => void;
  onClearBrowsingData: (options: {
    clearHistory: boolean;
    clearDownloads: boolean;
    clearPermissions: boolean;
    clearClosedTabs: boolean;
  }) => void;
  onUpdateSettings: (patch: Partial<BrowserSettings>) => void;
  onCheckUpdates: () => void;
  onInstallUpdate: () => void;
}

const DRAWER_TITLES: Record<Exclude<DrawerTab, null>, string> = {
  bookmarks: 'Bookmarks',
  history: 'History',
  downloads: 'Downloads',
  devtools: 'Engine & Privacy Inspector',
  shortcuts: 'Keyboard Shortcuts',
  settings: 'Settings',
};

const SHORTCUT_LIST = [
  { keys: 'Ctrl+T', label: 'New tab' },
  { keys: 'Ctrl+Shift+N', label: 'New private tab' },
  { keys: 'Ctrl+Shift+T', label: 'Reopen closed tab' },
  { keys: 'Ctrl+W', label: 'Close current tab' },
  { keys: 'Ctrl+L', label: 'Focus address bar' },
  { keys: 'Ctrl+F', label: 'Find in page' },
  { keys: 'Ctrl+Shift+A', label: 'Search open tabs' },
  { keys: 'Ctrl+Shift+B', label: 'Toggle bookmarks bar' },
  { keys: 'Ctrl+B', label: 'Toggle vertical tab sidebar' },
  { keys: 'Ctrl+\\', label: 'Toggle split view' },
  { keys: 'Ctrl+= / - / 0', label: 'Zoom in, out, or reset' },
  { keys: 'Ctrl+H', label: 'Open history' },
  { keys: 'Ctrl+D', label: 'Bookmark current page' },
  { keys: 'F12', label: 'Engine & Privacy Inspector' },
];

export function BrowserDrawer({
  drawer,
  store,
  activeTab,
  downloads,
  blockedLogs,
  version,
  updateState,
  onClose,
  onNavigate,
  onRemoveBookmark,
  onDeleteHistoryEntry,
  onClearHistory,
  onClearDownloads,
  onClearBrowsingData,
  onUpdateSettings,
  onCheckUpdates,
  onInstallUpdate,
}: BrowserDrawerProps) {
  const [historyFilter, setHistoryFilter] = useState('');
  const [domainInput, setDomainInput] = useState('');
  const [clearHistoryFlag, setClearHistoryFlag] = useState(true);
  const [clearDownloadsFlag, setClearDownloadsFlag] = useState(true);
  const [clearPermsFlag, setClearPermsFlag] = useState(false);
  const [clearClosedFlag, setClearClosedFlag] = useState(true);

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
      className="flex h-full w-full max-w-[380px] shrink-0 flex-col border-l border-[var(--diynosk-border)] bg-[var(--diynosk-surface)] text-[var(--diynosk-text)] shadow-2xl"
    >
      <div className="flex h-12 shrink-0 items-center justify-between border-b border-[var(--diynosk-border)] px-4">
        <div className="flex items-center gap-2 text-sm font-semibold">
          {drawer === 'bookmarks' && <Bookmark className="h-4 w-4 text-[var(--diynosk-muted)]" />}
          {drawer === 'history' && <History className="h-4 w-4 text-[var(--diynosk-muted)]" />}
          {drawer === 'downloads' && <Download className="h-4 w-4 text-[var(--diynosk-muted)]" />}
          {drawer === 'devtools' && <Cpu className="h-4 w-4 text-[var(--diynosk-muted)]" />}
          {drawer === 'shortcuts' && <Keyboard className="h-4 w-4 text-[var(--diynosk-muted)]" />}
          {drawer === 'settings' && <Settings className="h-4 w-4 text-[var(--diynosk-muted)]" />}
          <span>{DRAWER_TITLES[drawer]}</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={`Close ${DRAWER_TITLES[drawer]}`}
          className="flex h-7 w-7 items-center justify-center rounded-md text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="diynosk-scroll flex-1 overflow-y-auto p-4">
        {drawer === 'bookmarks' && (
          <div className="space-y-2">
            {store.bookmarks.length === 0 ? (
              <p className="py-8 text-center text-xs text-[var(--diynosk-muted)]">
                No bookmarks yet. Click the star icon in the address bar to save a page.
              </p>
            ) : (
              store.bookmarks.map((bm) => (
                <div
                  key={bm.id}
                  className="group flex items-center gap-2 rounded-lg border border-transparent p-2.5 transition-colors hover:border-[var(--diynosk-border)] hover:bg-[var(--diynosk-hover)]"
                >
                  <button
                    type="button"
                    onClick={() => {
                      onNavigate(bm.url);
                      onClose();
                    }}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className="truncate text-sm font-medium">{bm.title}</div>
                    <div className="truncate text-xs text-[var(--diynosk-muted)]">
                      {getDisplayHost(bm.url)}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveBookmark(bm.id)}
                    aria-label={`Delete bookmark ${bm.title}`}
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded text-[var(--diynosk-muted)] opacity-70 hover:bg-[var(--diynosk-hover)] hover:text-[#F87171] hover:opacity-100"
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
                className="h-9 min-w-0 flex-1 rounded-md border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] px-3 text-xs placeholder:text-[var(--diynosk-muted)] focus:border-[var(--diynosk-accent)] focus:outline-none"
              />
              {store.history.length > 0 && (
                <button
                  type="button"
                  onClick={onClearHistory}
                  className="h-9 shrink-0 rounded-md border border-[var(--diynosk-border)] px-2.5 text-xs text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
                >
                  Clear
                </button>
              )}
            </div>

            <div className="mt-4 space-y-1.5">
              {filteredHistory.length === 0 ? (
                <p className="py-8 text-center text-xs text-[var(--diynosk-muted)]">
                  No matching history entries.
                </p>
              ) : (
                filteredHistory.map((item) => (
                  <div
                    key={item.id}
                    className="group flex items-center gap-2 rounded-lg p-2.5 transition-colors hover:bg-[var(--diynosk-hover)]"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onNavigate(item.url);
                        onClose();
                      }}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="truncate text-sm font-medium">{item.title}</div>
                      <div className="truncate text-[11px] text-[var(--diynosk-muted)]">
                        {getDisplayHost(item.url)}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteHistoryEntry(item.id)}
                      aria-label={`Remove history entry ${item.title}`}
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded text-[var(--diynosk-muted)] opacity-0 hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)] group-hover:opacity-100 focus:opacity-100"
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
              <p className="text-xs text-[var(--diynosk-muted)]">
                Recent file downloads handled by WebView2
              </p>
              {downloads.length > 0 && (
                <button
                  type="button"
                  onClick={onClearDownloads}
                  className="text-xs text-[var(--diynosk-muted)] hover:text-[var(--diynosk-text)]"
                >
                  Clear
                </button>
              )}
            </div>

            <div className="mt-4 space-y-2">
              {downloads.length === 0 ? (
                <p className="py-8 text-center text-xs text-[var(--diynosk-muted)]">
                  No downloads in this session.
                </p>
              ) : (
                downloads.map((dl) => (
                  <div
                    key={dl.id}
                    className="rounded-lg border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-medium">{dl.fileName}</span>
                      <span className="shrink-0 text-[11px] capitalize text-[var(--diynosk-muted)]">
                        {dl.status}
                      </span>
                    </div>
                    <div className="mt-1 truncate text-[11px] text-[var(--diynosk-muted)]">
                      {dl.path ?? dl.url}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {drawer === 'devtools' && (
          <div className="space-y-5 text-xs">
            <div className="rounded-lg border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] p-3.5">
              <div className="flex items-center justify-between">
                <span className="font-semibold">Active Security Context</span>
                <Shield className="h-4 w-4" style={{ color: settings.accentColor }} />
              </div>
              <dl className="mt-3 space-y-1.5 text-[11px]">
                <div className="flex justify-between gap-2">
                  <dt className="text-[var(--diynosk-muted)]">Target tab</dt>
                  <dd className="truncate font-mono">{activeTab?.title ?? 'New Tab'}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[var(--diynosk-muted)]">Context isolation</dt>
                  <dd className="font-mono">
                    {activeTab?.isPrivate ? 'Incognito WebView2' : 'Unprivileged child'}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[var(--diynosk-muted)]">Fingerprint mode</dt>
                  <dd className="font-mono">{settings.fingerprintProtection}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[var(--diynosk-muted)]">HTTPS upgrade</dt>
                  <dd className="font-mono">{settings.httpsUpgrade ? 'Enforced' : 'Off'}</dd>
                </div>
              </dl>
            </div>

            <div>
              <h3 className="text-xs font-semibold">Render Pipeline Stages</h3>
              <p className="mt-0.5 text-[11px] text-[var(--diynosk-muted)]">
                Inspired by RustChrome &amp; rust-browser architecture
              </p>
              <div className="mt-2.5 space-y-1.5">
                {[
                  { stage: '1. Protocol & URL Guard', detail: 'http/https allowlist + HTTPS upgrade' },
                  { stage: '2. adblock-rust FilterSet', detail: 'FlatBuffers host & sub-resource match' },
                  { stage: '3. Pre-Parse Init Script', detail: 'Navigator & WebGL fingerprint mask' },
                  { stage: '4. Layout & Compositing', detail: 'Native HWND bounds + low-RAM idle pool' },
                ].map((row) => (
                  <div
                    key={row.stage}
                    className="rounded-lg border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] px-3 py-2"
                  >
                    <div className="font-medium">{row.stage}</div>
                    <div className="text-[11px] text-[var(--diynosk-muted)]">{row.detail}</div>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold">Blocked Request Stream</h3>
                <span className="font-mono-tabular text-[11px] text-[var(--diynosk-muted)]">
                  {blockedLogs.length} recent
                </span>
              </div>
              <div className="mt-2 space-y-1.5">
                {blockedLogs.length === 0 ? (
                  <p className="rounded-lg border border-[var(--diynosk-border)] p-3 text-center text-[11px] text-[var(--diynosk-muted)]">
                    No blocked requests recorded yet in this session.
                  </p>
                ) : (
                  blockedLogs.slice(0, 20).map((entry) => (
                    <div
                      key={entry.id}
                      className="flex items-center justify-between gap-2 rounded-md border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] px-2.5 py-1.5 text-[11px]"
                    >
                      <span className="truncate font-mono">{entry.domain}</span>
                      <span className="shrink-0 font-mono text-[var(--diynosk-muted)]">
                        {entry.resourceType}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {drawer === 'shortcuts' && (
          <div className="space-y-1.5 text-xs">
            {SHORTCUT_LIST.map((item) => (
              <div
                key={item.keys}
                className="flex items-center justify-between rounded-lg border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] px-3 py-2"
              >
                <span>{item.label}</span>
                <kbd className="font-mono text-[11px] text-[var(--diynosk-muted)]">
                  {item.keys}
                </kbd>
              </div>
            ))}
          </div>
        )}

        {drawer === 'settings' && (
          <div className="space-y-6">
            {/* Appearance */}
            <div>
              <h3 className="text-xs font-semibold">Appearance &amp; Layout</h3>
              <div className="mt-3 grid grid-cols-2 gap-2">
                {(
                  [
                    { id: 'chrome-dark', label: 'Chrome Dark' },
                    { id: 'obsidian', label: 'Obsidian Dark' },
                    { id: 'pure-black', label: 'Pure Black' },
                    { id: 'light', label: 'Chrome Light' },
                  ] as const
                ).map((t) => {
                  const active = settings.theme === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onUpdateSettings({ theme: t.id })}
                      className={`h-9 rounded-lg border text-xs font-medium ${
                        active
                          ? 'border-[var(--diynosk-accent)] bg-[var(--diynosk-hover)]'
                          : 'border-[var(--diynosk-border)] text-[var(--diynosk-muted)] hover:text-[var(--diynosk-text)]'
                      }`}
                    >
                      {t.label}
                    </button>
                  );
                })}
              </div>

              <div className="mt-3 flex items-center justify-between">
                <span className="text-xs text-[var(--diynosk-muted)]">Accent color</span>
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
                          selected
                            ? 'ring-2 ring-[var(--diynosk-text)] ring-offset-2 ring-offset-[var(--diynosk-surface)]'
                            : ''
                        }`}
                        style={{ backgroundColor: preset.hex }}
                      />
                    );
                  })}
                </div>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2">
                {(['topbar', 'sidebar'] as const).map((layoutId) => {
                  const active = settings.tabLayout === layoutId;
                  return (
                    <button
                      key={layoutId}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onUpdateSettings({ tabLayout: layoutId })}
                      className={`h-9 rounded-lg border text-xs font-medium transition-colors ${
                        active
                          ? 'border-[var(--diynosk-accent)] bg-[var(--diynosk-hover)]'
                          : 'border-[var(--diynosk-border)] text-[var(--diynosk-muted)] hover:text-[var(--diynosk-text)]'
                      }`}
                    >
                      {layoutId === 'topbar' ? 'Chrome Top Tabs' : 'Vertical Sidebar'}
                    </button>
                  );
                })}
              </div>

              <label className="mt-3 flex cursor-pointer items-center justify-between text-xs">
                <span>Show bookmarks bar</span>
                <input
                  type="checkbox"
                  checked={settings.bookmarksBarVisible}
                  onChange={(e) =>
                    onUpdateSettings({ bookmarksBarVisible: e.target.checked })
                  }
                  className="h-4 w-4 accent-[var(--diynosk-accent)]"
                />
              </label>
            </div>

            {/* Search, Profiles & Startup */}
            <div className="border-t border-[var(--diynosk-border)] pt-5">
              <h3 className="text-xs font-semibold">Search, Profile &amp; Startup</h3>
              <label htmlFor="setting-engine" className="mt-3 block text-xs text-[var(--diynosk-muted)]">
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
                className="mt-1.5 h-9 w-full rounded-md border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] px-3 text-xs focus:outline-none"
              >
                {SEARCH_ENGINES.map((engine) => (
                  <option key={engine.id} value={engine.id}>
                    {engine.label}
                  </option>
                ))}
              </select>

              <label htmlFor="setting-profile" className="mt-3 block text-xs text-[var(--diynosk-muted)]">
                Browser identity profile
              </label>
              <select
                id="setting-profile"
                value={settings.activeProfile}
                onChange={(e) =>
                  onUpdateSettings({ activeProfile: e.target.value })
                }
                className="mt-1.5 h-9 w-full rounded-md border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] px-3 text-xs focus:outline-none"
              >
                {PROFILE_PRESETS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label} — {p.note}
                  </option>
                ))}
              </select>

              <label htmlFor="setting-homepage" className="mt-3 block text-xs text-[var(--diynosk-muted)]">
                Homepage
              </label>
              <input
                id="setting-homepage"
                type="text"
                value={settings.homepage}
                onChange={(e) => onUpdateSettings({ homepage: e.target.value })}
                placeholder="diynosk://newtab"
                className="mt-1.5 h-9 w-full rounded-md border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] px-3 text-xs placeholder:text-[var(--diynosk-muted)] focus:outline-none"
              />
            </div>

            {/* Privacy & Shields */}
            <div className="border-t border-[var(--diynosk-border)] pt-5">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-xs font-semibold">Shields &amp; Tracker Blocker</h3>
                  <p className="mt-0.5 text-[11px] text-[var(--diynosk-muted)]">
                    adblock-rust + WebView2 sub-resource filtering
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
                    settings.adblockEnabled ? '' : 'bg-white/20'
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

              <div className="mt-3 space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[var(--diynosk-muted)]">Anti-fingerprinting</span>
                  <select
                    aria-label="Fingerprint protection mode"
                    value={settings.fingerprintProtection}
                    onChange={(e) =>
                      onUpdateSettings({
                        fingerprintProtection: e.target.value as FingerprintMode,
                      })
                    }
                    className="rounded-md border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] px-2.5 py-1 text-xs focus:outline-none"
                  >
                    <option value="off">Off</option>
                    <option value="standard">Standard</option>
                    <option value="strict">Strict (WebGL + Canvas)</option>
                  </select>
                </div>

                <label className="flex cursor-pointer items-center justify-between">
                  <span>Auto-upgrade HTTP to HTTPS</span>
                  <input
                    type="checkbox"
                    checked={settings.httpsUpgrade}
                    onChange={(e) => onUpdateSettings({ httpsUpgrade: e.target.checked })}
                    className="h-4 w-4 accent-[var(--diynosk-accent)]"
                  />
                </label>

                <label className="flex cursor-pointer items-center justify-between">
                  <span>Block all JavaScript (strict)</span>
                  <input
                    type="checkbox"
                    checked={settings.blockScripts}
                    onChange={(e) => onUpdateSettings({ blockScripts: e.target.checked })}
                    className="h-4 w-4 accent-[var(--diynosk-accent)]"
                  />
                </label>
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
                  className="h-8 min-w-0 flex-1 rounded-md border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] px-2.5 text-xs placeholder:text-[var(--diynosk-muted)] focus:outline-none"
                />
                <button
                  type="submit"
                  className="h-8 shrink-0 rounded-md border border-[var(--diynosk-border)] px-2.5 text-xs font-medium hover:bg-[var(--diynosk-hover)]"
                >
                  Add
                </button>
              </form>

              {settings.customBlockedDomains.length > 0 && (
                <div className="mt-2.5 space-y-1">
                  {settings.customBlockedDomains.map((domain) => (
                    <div
                      key={domain}
                      className="flex items-center justify-between rounded bg-[var(--diynosk-omnibox)] px-2.5 py-1.5 text-xs"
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
                        className="text-[var(--diynosk-muted)] hover:text-[var(--diynosk-text)]"
                      >
                        <X className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Clear Browsing Data */}
            <div className="border-t border-[var(--diynosk-border)] pt-5">
              <h3 className="text-xs font-semibold">Clear Browsing Data</h3>
              <div className="mt-2.5 space-y-2 text-xs">
                <label className="flex cursor-pointer items-center justify-between">
                  <span>Browsing history</span>
                  <input
                    type="checkbox"
                    checked={clearHistoryFlag}
                    onChange={(e) => setClearHistoryFlag(e.target.checked)}
                    className="h-4 w-4 accent-[var(--diynosk-accent)]"
                  />
                </label>
                <label className="flex cursor-pointer items-center justify-between">
                  <span>Download list</span>
                  <input
                    type="checkbox"
                    checked={clearDownloadsFlag}
                    onChange={(e) => setClearDownloadsFlag(e.target.checked)}
                    className="h-4 w-4 accent-[var(--diynosk-accent)]"
                  />
                </label>
                <label className="flex cursor-pointer items-center justify-between">
                  <span>Recently closed tabs</span>
                  <input
                    type="checkbox"
                    checked={clearClosedFlag}
                    onChange={(e) => setClearClosedFlag(e.target.checked)}
                    className="h-4 w-4 accent-[var(--diynosk-accent)]"
                  />
                </label>
                <label className="flex cursor-pointer items-center justify-between">
                  <span>Site permissions overrides</span>
                  <input
                    type="checkbox"
                    checked={clearPermsFlag}
                    onChange={(e) => setClearPermsFlag(e.target.checked)}
                    className="h-4 w-4 accent-[var(--diynosk-accent)]"
                  />
                </label>
              </div>
              <button
                type="button"
                onClick={() =>
                  onClearBrowsingData({
                    clearHistory: clearHistoryFlag,
                    clearDownloads: clearDownloadsFlag,
                    clearPermissions: clearPermsFlag,
                    clearClosedTabs: clearClosedFlag,
                  })
                }
                className="mt-3 flex h-9 w-full items-center justify-center gap-2 rounded-lg border border-[#F87171]/35 text-xs font-medium text-[#F87171] hover:bg-[#F87171]/10"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Clear selected data
              </button>
            </div>

            {/* Check for Updates (tauri-plugin-updater) */}
            <div className="border-t border-[var(--diynosk-border)] pt-5">
              <div className="flex items-baseline justify-between">
                <h3 className="text-xs font-semibold">Updates</h3>
                <span
                  data-testid="current-app-version"
                  className="font-mono-tabular text-xs text-[var(--diynosk-muted)]"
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
                  className="inline-flex h-9 flex-1 items-center justify-center gap-2 rounded-lg border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] px-3 text-xs font-medium transition-colors hover:bg-[var(--diynosk-hover)] disabled:opacity-50"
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
                  className="mt-2.5 flex items-start gap-2 text-xs leading-relaxed text-[var(--diynosk-muted)]"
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
