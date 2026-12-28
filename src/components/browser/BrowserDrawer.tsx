import { ChangeEvent, FormEvent, useRef, useState } from 'react';
import {
  Bookmark,
  BookMarked,
  BookOpen,
  CheckCircle2,
  Copy,
  Cpu,
  Download,
  ExternalLink,
  History,
  Keyboard,
  Pause,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Settings,
  Shield,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  BlockedRequestLog,
  BrowserProfile,
  BrowserSettings,
  BrowserStore,
  DownloadItem,
  DrawerTab,
  FingerprintMode,
  NEWTAB_URL,
  ProxyConfig,
  ProxyMode,
  SearchShortcut,
  SiteRule,
  StartupBehavior,
  TabMeta,
  UpdateCheckState,
} from '../../types/browser';
import {
  ACCENT_PRESETS,
  deriveFingerprintSeed,
  formatByteSize,
  PROFILE_PRESETS,
} from '../../utils/browserState';
import {
  BUILTIN_BLOCKED_DOMAINS,
  normalizeDomainRule,
  normalizeHost,
} from '../../utils/adblock';
import {
  computeTopBlockedDomains,
  traceUrlPipeline,
} from '../../utils/pageExtractor';
import {
  computeAggregateSpeed,
  formatEta,
  formatTransferSpeed,
  getDownloadProgressPercent,
  isValidDownloadUrl,
} from '../../utils/downloads';
import {
  BUILTIN_SEARCH_BANGS,
  getDisplayHost,
  SEARCH_ENGINES,
} from '../../utils/url';
import { DownloadCategoryIcon } from './DownloadsPopover';
import { SelectMenu } from './SelectMenu';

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
  onOpenInReader: (url: string) => void;
  onAddBookmarkCurrent: () => void;
  onUpdateBookmark: (id: string, title: string, folder?: string) => void;
  onRemoveBookmark: (id: string) => void;
  onExportBookmarks: (format: 'html' | 'json') => void;
  onImportBookmarks: (rawContent: string, fileName: string) => void;
  onAddReadingListCurrent: () => void;
  onToggleReadingListRead: (id: string) => void;
  onRemoveReadingListItem: (id: string) => void;
  onDeleteHistoryEntry: (id: string) => void;
  onDeleteHistoryByHost?: (host: string) => void;
  onClearHistory: () => void;
  onExportHistory: (format: 'json' | 'csv') => void;
  onExportBlockedLogs: () => void;
  onRemoveDownload: (id: string) => void;
  onClearDownloads: () => void;
  onStartDownloadUrl?: (url: string) => void;
  onPauseDownload?: (id: string) => void;
  onResumeDownload?: (id: string) => void;
  onCancelDownload?: (id: string) => void;
  onRetryDownload?: (id: string) => void;
  onPauseAllDownloads?: () => void;
  onResumeAllDownloads?: () => void;
  onClearCompletedDownloads?: () => void;
  onCopyText: (text: string, label: string) => void;
  onOpenClearData: () => void;
  onResetBrowser: () => void;
  storageUsageBytes: number;
  onUpdateSettings: (patch: Partial<BrowserSettings>) => void;
  onCheckUpdates: () => void;
  onInstallUpdate: () => void;
}

const DRAWER_TITLES: Record<Exclude<DrawerTab, null>, string> = {
  bookmarks: 'Bookmarks',
  'reading-list': 'Reading List',
  history: 'History',
  downloads: 'Downloads',
  devtools: 'Privacy Inspector',
  shortcuts: 'Keyboard Shortcuts',
  settings: 'Settings',
};

const SHORTCUT_CATEGORIES: Array<{
  title: string;
  items: Array<{ keys: string; label: string }>;
}> = [
  {
    title: 'Tabs & Windows',
    items: [
      { keys: 'Ctrl+T', label: 'New tab' },
      { keys: 'Ctrl+Shift+N', label: 'New private tab' },
      { keys: 'Ctrl+Shift+T', label: 'Reopen closed tab' },
      { keys: 'Ctrl+W / Ctrl+F4', label: 'Close current tab' },
      { keys: 'Ctrl+1..8 / 9', label: 'Jump to tab / last tab' },
      { keys: 'Ctrl+Tab / PgDn', label: 'Next tab (Shift / PgUp prev)' },
      { keys: 'Ctrl+\\', label: 'Toggle split view' },
      { keys: 'Ctrl+B', label: 'Toggle vertical tab sidebar' },
      { keys: 'F11', label: 'Toggle fullscreen' },
    ],
  },
  {
    title: 'Address Bar & Navigation',
    items: [
      { keys: 'Ctrl+L / Alt+D / F6', label: 'Focus address bar' },
      { keys: 'Alt+Left / Right', label: 'Back / Forward' },
      { keys: 'Alt+Home', label: 'Open homepage' },
      { keys: 'Ctrl+R / F5', label: 'Reload current page' },
      { keys: 'Ctrl+Shift+R / Ctrl+F5', label: 'Hard reload (ignore cache)' },
      { keys: 'Ctrl+K / Ctrl+Shift+A', label: 'Tab switcher & > commands' },
      { keys: '!g / !gh / !mdn / !rs', label: 'Omnibox search shortcuts' },
    ],
  },
  {
    title: 'Webpage & Zoom',
    items: [
      { keys: 'Ctrl+F / F3', label: 'Find in page' },
      { keys: 'Ctrl+P', label: 'Print current page' },
      { keys: 'Ctrl+S', label: 'Save / export page as Markdown' },
      { keys: 'Ctrl+Shift+C', label: 'Copy clean URL (no trackers)' },
      { keys: 'Ctrl+= / - / 0', label: 'Zoom in, out, or reset' },
    ],
  },
  {
    title: 'Bookmarks, Vault & Tools',
    items: [
      { keys: 'Ctrl+D', label: 'Bookmark current page' },
      { keys: 'Ctrl+Shift+D', label: 'Bookmark all open tabs' },
      { keys: 'Ctrl+Shift+B', label: 'Toggle bookmarks bar' },
      { keys: 'Ctrl+Shift+O', label: 'Open bookmarks manager' },
      { keys: 'Ctrl+H', label: 'Open history' },
      { keys: 'Ctrl+J', label: 'Open downloads' },
      { keys: 'Ctrl+Shift+P', label: 'Open password vault' },
      { keys: 'Ctrl+Shift+M', label: 'Switch browser profile' },
      { keys: 'Alt+F / Alt+E', label: 'Open main browser menu' },
      { keys: 'Ctrl+Shift+Del', label: 'Delete browsing data' },
      { keys: 'F12 / Ctrl+Shift+I', label: 'Privacy inspector' },
      { keys: 'Ctrl+,', label: 'Open settings' },
      { keys: 'F1', label: 'Open keyboard shortcuts' },
    ],
  },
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
  onOpenInReader,
  onAddBookmarkCurrent,
  onUpdateBookmark,
  onRemoveBookmark,
  onExportBookmarks,
  onImportBookmarks,
  onAddReadingListCurrent,
  onToggleReadingListRead,
  onRemoveReadingListItem,
  onDeleteHistoryEntry,
  onDeleteHistoryByHost,
  onClearHistory,
  onExportHistory,
  onExportBlockedLogs,
  onRemoveDownload,
  onClearDownloads,
  onStartDownloadUrl,
  onPauseDownload,
  onResumeDownload,
  onCancelDownload,
  onRetryDownload,
  onPauseAllDownloads,
  onResumeAllDownloads,
  onClearCompletedDownloads,
  onCopyText,
  onOpenClearData,
  onResetBrowser,
  storageUsageBytes,
  onUpdateSettings,
  onCheckUpdates,
  onInstallUpdate,
}: BrowserDrawerProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [bookmarkFilter, setBookmarkFilter] = useState('');
  const [editingBmId, setEditingBmId] = useState<string | null>(null);
  const [editBmTitle, setEditBmTitle] = useState('');
  const [editBmFolder, setEditBmFolder] = useState('');
  const [historyFilter, setHistoryFilter] = useState('');
  const [shortcutFilter, setShortcutFilter] = useState('');
  const [downloadFilter, setDownloadFilter] = useState<
    'all' | 'active' | 'paused' | 'completed' | 'failed'
  >('all');
  const [downloadSearch, setDownloadSearch] = useState('');
  const [newDownloadUrl, setNewDownloadUrl] = useState('');
  const [newDownloadError, setNewDownloadError] = useState('');
  const [domainInput, setDomainInput] = useState('');
  const [newProfileName, setNewProfileName] = useState('');
  const [newProfileMode, setNewProfileMode] = useState<FingerprintMode>('strict');
  const [newProfilePlatform, setNewProfilePlatform] = useState<'Windows' | 'macOS' | 'Linux'>('Windows');
  const [siteRuleHost, setSiteRuleHost] = useState('');
  const [siteRuleMode, setSiteRuleMode] = useState<FingerprintMode>('strict');
  const [siteRuleShields, setSiteRuleShields] = useState(true);
  const [bangKeyword, setBangKeyword] = useState('');
  const [bangLabel, setBangLabel] = useState('');
  const [bangTemplate, setBangTemplate] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  if (!drawer) return null;

  const { settings } = store;
  const readingList = store.readingList ?? [];
  const pausedHosts = settings.shieldsPausedHosts ?? [];
  const customProfiles = settings.customProfiles ?? [];
  const allProfiles: BrowserProfile[] = [...PROFILE_PRESETS, ...customProfiles];
  const currentProfile =
    allProfiles.find((p) => p.id === settings.activeProfile) ?? PROFILE_PRESETS[0];
  const siteRules = settings.siteRules ?? [];
  const customShortcuts = settings.customSearchShortcuts ?? [];
  const proxyConfig: ProxyConfig = settings.proxyConfig ?? {
    mode: 'direct',
    host: '',
    port: 8080,
    failClosed: true,
    hasAuth: false,
  };
  const customAllowCount = settings.customBlockedDomains.filter((d) =>
    d.trim().startsWith('@@')
  ).length;
  const customBlockCount = settings.customBlockedDomains.length - customAllowCount;
  const topBlocked = computeTopBlockedDomains(blockedLogs, 6);
  const traceSteps = traceUrlPipeline(activeTab?.url ?? NEWTAB_URL, settings);

  const filteredBookmarks = store.bookmarks.filter(
    (bm) =>
      bm.title.toLowerCase().includes(bookmarkFilter.toLowerCase()) ||
      bm.url.toLowerCase().includes(bookmarkFilter.toLowerCase()) ||
      (bm.folder ?? '').toLowerCase().includes(bookmarkFilter.toLowerCase())
  );

  const filteredHistory = store.history.filter(
    (item) =>
      item.title.toLowerCase().includes(historyFilter.toLowerCase()) ||
      item.url.toLowerCase().includes(historyFilter.toLowerCase())
  );

  const filteredDownloads = downloads.filter((dl) => {
    const q = downloadSearch.trim().toLowerCase();
    const matchesSearch =
      !q ||
      dl.fileName.toLowerCase().includes(q) ||
      dl.url.toLowerCase().includes(q) ||
      (dl.sourceLabel ?? '').toLowerCase().includes(q);
    if (!matchesSearch) return false;
    if (downloadFilter === 'all') return true;
    if (downloadFilter === 'active') return dl.status === 'downloading';
    if (downloadFilter === 'failed') return dl.status === 'failed' || dl.status === 'canceled';
    return dl.status === downloadFilter;
  });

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

  const handleCreateProfile = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const clean = newProfileName.trim();
    if (!clean) return;
    const id = clean.replace(/[^a-zA-Z0-9_-]/g, '-').toLowerCase() || `prof-${Date.now()}`;
    if (allProfiles.some((p) => p.id.toLowerCase() === id)) return;
    const profile: BrowserProfile = {
      id,
      label: clean,
      note: `${newProfileMode} shield · ${newProfilePlatform} hint`,
      fingerprintMode: newProfileMode,
      fingerprintSeed: deriveFingerprintSeed(clean),
      platformHint: newProfilePlatform,
    };
    onUpdateSettings({
      customProfiles: [...customProfiles, profile],
      activeProfile: profile.id,
      fingerprintProtection: profile.fingerprintMode,
    });
    setNewProfileName('');
  };

  const handleAddSiteRule = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const host = normalizeHost(siteRuleHost);
    if (!host || !host.includes('.')) return;
    const rule: SiteRule = {
      host,
      shieldsEnabled: siteRuleShields,
      blockScripts: false,
      fingerprintMode: siteRuleMode,
      httpsUpgrade: true,
    };
    onUpdateSettings({
      siteRules: [...siteRules.filter((r) => r.host !== host), rule],
    });
    setSiteRuleHost('');
  };

  const handleAddSearchShortcut = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const rawKey = bangKeyword.trim().toLowerCase();
    const key = rawKey.startsWith('!') || rawKey.startsWith('@') ? rawKey : `!${rawKey}`;
    const label = bangLabel.trim();
    const tpl = bangTemplate.trim();
    if (key.length < 2 || !label || !(tpl.startsWith('https://') || tpl.startsWith('http://'))) {
      return;
    }
    const next: SearchShortcut = {
      id: `sc-${Date.now()}`,
      keyword: key,
      label,
      templateUrl: tpl,
    };
    onUpdateSettings({
      customSearchShortcuts: [
        ...customShortcuts.filter((s) => s.keyword.toLowerCase() !== key),
        next,
      ],
    });
    setBangKeyword('');
    setBangLabel('');
    setBangTemplate('');
  };

  const handleImportFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onImportBookmarks(reader.result, file.name);
      }
    };
    reader.readAsText(file);
    event.target.value = '';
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
          {drawer === 'reading-list' && <BookMarked className="h-4 w-4 text-[var(--diynosk-muted)]" />}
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
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <label htmlFor="bookmarks-search" className="sr-only">
                Filter bookmarks
              </label>
              <input
                id="bookmarks-search"
                type="text"
                value={bookmarkFilter}
                onChange={(e) => setBookmarkFilter(e.target.value)}
                placeholder="Search bookmarks…"
                className="h-9 min-w-0 flex-1 rounded-md border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] px-3 text-xs placeholder:text-[var(--diynosk-muted)] focus:border-[var(--diynosk-accent)] focus:outline-none"
              />
              {activeTab && !activeTab.isInternal && (
                <button
                  type="button"
                  onClick={onAddBookmarkCurrent}
                  title="Bookmark current tab"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-[var(--diynosk-border)] hover:bg-[var(--diynosk-hover)]"
                >
                  <Plus className="h-4 w-4" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5 text-xs">
              <input
                ref={fileInputRef}
                type="file"
                accept=".html,.htm,.json"
                onChange={handleImportFile}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-md border border-[var(--diynosk-border)] text-[11px] font-medium hover:bg-[var(--diynosk-hover)]"
              >
                <Upload className="h-3 w-3" />
                Import
              </button>
              <button
                type="button"
                onClick={() => onExportBookmarks('html')}
                className="inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-md border border-[var(--diynosk-border)] text-[11px] font-medium hover:bg-[var(--diynosk-hover)]"
              >
                <Download className="h-3 w-3" />
                Export HTML
              </button>
              <button
                type="button"
                onClick={() => onExportBookmarks('json')}
                className="inline-flex h-8 items-center justify-center rounded-md border border-[var(--diynosk-border)] px-2.5 text-[11px] font-medium hover:bg-[var(--diynosk-hover)]"
              >
                JSON
              </button>
            </div>

            <div className="space-y-1.5 pt-1">
              {filteredBookmarks.length === 0 ? (
                <p className="py-8 text-center text-xs text-[var(--diynosk-muted)]">
                  No bookmarks found. Press Ctrl+D or import from Chrome/Brave/Firefox.
                </p>
              ) : (
                filteredBookmarks.map((bm) => (
                  <div
                    key={bm.id}
                    className="group rounded-lg border border-transparent p-2.5 transition-colors hover:border-[var(--diynosk-border)] hover:bg-[var(--diynosk-hover)]"
                  >
                    {editingBmId === bm.id ? (
                      <form
                        className="space-y-2"
                        onSubmit={(e) => {
                          e.preventDefault();
                          onUpdateBookmark(bm.id, editBmTitle, editBmFolder);
                          setEditingBmId(null);
                        }}
                      >
                        <input
                          type="text"
                          autoFocus
                          value={editBmTitle}
                          onChange={(e) => setEditBmTitle(e.target.value)}
                          placeholder="Title"
                          className="h-8 w-full rounded border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] px-2 text-xs focus:border-[var(--diynosk-accent)] focus:outline-none"
                        />
                        <input
                          type="text"
                          value={editBmFolder}
                          onChange={(e) => setEditBmFolder(e.target.value)}
                          placeholder="Folder (optional)"
                          className="h-8 w-full rounded border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] px-2 text-xs focus:border-[var(--diynosk-accent)] focus:outline-none"
                        />
                        <div className="flex justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setEditingBmId(null)}
                            className="rounded px-2 py-1 text-[11px] text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-surface-elevated)]"
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            className="rounded px-2.5 py-1 text-[11px] font-medium text-white"
                            style={{ backgroundColor: settings.accentColor }}
                          >
                            Save
                          </button>
                        </div>
                      </form>
                    ) : (
                      <div className="flex items-center gap-2">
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
                            {bm.folder ? ` · ${bm.folder}` : ''}
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingBmId(bm.id);
                            setEditBmTitle(bm.title);
                            setEditBmFolder(bm.folder ?? '');
                          }}
                          aria-label={`Edit bookmark ${bm.title}`}
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded text-[var(--diynosk-muted)] opacity-0 hover:bg-[var(--diynosk-surface-elevated)] hover:text-[var(--diynosk-text)] group-hover:opacity-100 focus:opacity-100"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveBookmark(bm.id)}
                          aria-label={`Delete bookmark ${bm.title}`}
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded text-[var(--diynosk-muted)] opacity-70 hover:bg-[var(--diynosk-surface-elevated)] hover:text-[#F87171] hover:opacity-100"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {drawer === 'reading-list' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs text-[var(--diynosk-muted)]">
                Save articles to read distraction-free
              </p>
              {activeTab && !activeTab.isInternal && (
                <button
                  type="button"
                  onClick={onAddReadingListCurrent}
                  className="inline-flex h-8 shrink-0 items-center gap-1 rounded-md border border-[var(--diynosk-border)] px-2.5 text-xs font-medium hover:bg-[var(--diynosk-hover)]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Save tab
                </button>
              )}
            </div>

            {readingList.length === 0 ? (
              <p className="py-8 text-center text-xs text-[var(--diynosk-muted)]">
                Your reading list is empty. Use the bookmark icon inside the address bar to save pages.
              </p>
            ) : (
              <div className="space-y-2">
                {readingList.map((item) => (
                  <div
                    key={item.id}
                    className={`group rounded-lg border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] p-3 ${
                      item.isRead ? 'opacity-65' : ''
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onOpenInReader(item.url);
                        onClose();
                      }}
                      className="w-full text-left"
                    >
                      <div className="truncate text-sm font-medium">{item.title}</div>
                      <div className="mt-0.5 truncate text-[11px] text-[var(--diynosk-muted)]">
                        {getDisplayHost(item.url)} · {item.isRead ? 'Read' : 'Unread'}
                      </div>
                    </button>
                    <div className="mt-2.5 flex items-center gap-2 text-[11px]">
                      <button
                        type="button"
                        onClick={() => {
                          onOpenInReader(item.url);
                          onClose();
                        }}
                        className="inline-flex items-center gap-1 text-[var(--diynosk-text)] hover:underline"
                      >
                        <BookOpen className="h-3 w-3" />
                        Open in Reader
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleReadingListRead(item.id)}
                        className="text-[var(--diynosk-muted)] hover:text-[var(--diynosk-text)]"
                      >
                        Mark {item.isRead ? 'unread' : 'read'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveReadingListItem(item.id)}
                        className="ml-auto text-[var(--diynosk-muted)] hover:text-[#F87171]"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {drawer === 'history' && (() => {
          const today = new Date();
          const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
          const startOfYesterday = startOfToday - 86_400_000;
          const groupsMap = new Map<string, typeof filteredHistory>();
          for (const item of filteredHistory) {
            let label: string;
            if (item.visitedAt >= startOfToday) {
              label = 'Today';
            } else if (item.visitedAt >= startOfYesterday) {
              label = 'Yesterday';
            } else {
              label = new Date(item.visitedAt).toLocaleDateString(undefined, {
                month: 'long',
                day: 'numeric',
                year: 'numeric',
              });
            }
            const bucket = groupsMap.get(label) ?? [];
            bucket.push(item);
            groupsMap.set(label, bucket);
          }
          const groupedHistory = [...groupsMap.entries()];

          return (
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <label htmlFor="history-search" className="sr-only">
                  Filter browsing history
                </label>
                <div className="relative min-w-0 flex-1">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--diynosk-muted)]"
                    aria-hidden="true"
                  />
                  <input
                    id="history-search"
                    type="text"
                    value={historyFilter}
                    onChange={(e) => setHistoryFilter(e.target.value)}
                    placeholder="Search history…"
                    className="h-9 w-full rounded-full border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] pr-8 pl-8 text-xs placeholder:text-[var(--diynosk-muted)] focus:border-[var(--diynosk-accent)] focus:outline-none"
                  />
                  {historyFilter && (
                    <button
                      type="button"
                      onClick={() => setHistoryFilter('')}
                      aria-label="Clear history search"
                      className="absolute top-1/2 right-2.5 -translate-y-1/2 text-[var(--diynosk-muted)] hover:text-[var(--diynosk-text)]"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
                {store.history.length > 0 && (
                  <button
                    type="button"
                    onClick={onClearHistory}
                    className="h-9 shrink-0 rounded-full border border-[var(--diynosk-border)] px-3 text-xs text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
                  >
                    Clear
                  </button>
                )}
              </div>

              {store.history.length > 0 && (
                <div className="flex items-center gap-1.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => onExportHistory('json')}
                    className="inline-flex h-7.5 flex-1 items-center justify-center gap-1 rounded-lg border border-[var(--diynosk-border)] font-medium hover:bg-[var(--diynosk-hover)]"
                  >
                    <Download className="h-3 w-3" aria-hidden="true" />
                    Export JSON
                  </button>
                  <button
                    type="button"
                    onClick={() => onExportHistory('csv')}
                    className="inline-flex h-7.5 flex-1 items-center justify-center gap-1 rounded-lg border border-[var(--diynosk-border)] font-medium hover:bg-[var(--diynosk-hover)]"
                  >
                    <Download className="h-3 w-3" aria-hidden="true" />
                    Export CSV
                  </button>
                </div>
              )}

              {store.history.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[var(--diynosk-border)] px-4 py-10 text-center">
                  <History className="mx-auto mb-2.5 h-6 w-6 text-[var(--diynosk-muted)] opacity-60" aria-hidden="true" />
                  <div className="text-xs font-medium text-[var(--diynosk-text)]">
                    No browsing history yet
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed text-[var(--diynosk-muted)]">
                    Pages you visit appear here automatically. Private tabs are never recorded.
                  </p>
                </div>
              ) : filteredHistory.length === 0 ? (
                <div className="py-8 text-center text-xs text-[var(--diynosk-muted)]">
                  <p>No pages matching &ldquo;{historyFilter}&rdquo;.</p>
                  <button
                    type="button"
                    onClick={() => setHistoryFilter('')}
                    className="mt-2 font-medium text-[var(--diynosk-text)] underline underline-offset-2"
                  >
                    Clear search
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  {groupedHistory.map(([heading, entries]) => (
                    <div key={heading} className="space-y-1">
                      <div className="px-1 text-[11px] font-medium text-[var(--diynosk-muted)]">
                        {heading}
                      </div>
                      {entries.map((item) => (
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
                            <div className="flex items-center gap-1.5 truncate text-[11px] text-[var(--diynosk-muted)]">
                              <span className="truncate">{getDisplayHost(item.url)}</span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono-tabular shrink-0 text-[10px]">
                                {new Date(item.visitedAt).toLocaleTimeString([], {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                            </div>
                          </button>
                          {onDeleteHistoryByHost && (() => {
                            const host = normalizeHost(item.url);
                            if (!host) return null;
                            return (
                              <button
                                type="button"
                                onClick={() => onDeleteHistoryByHost(host)}
                                aria-label={`Delete all history from ${host}`}
                                title={`Delete all history from ${host}`}
                                className="flex h-7 w-7 shrink-0 items-center justify-center rounded text-[var(--diynosk-muted)] opacity-0 hover:bg-[var(--diynosk-surface-elevated)] hover:text-[#F87171] group-hover:opacity-100 focus:opacity-100"
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            );
                          })()}
                          <button
                            type="button"
                            onClick={() => onDeleteHistoryEntry(item.id)}
                            aria-label={`Remove history entry ${item.title}`}
                            className="flex h-7 w-7 shrink-0 items-center justify-center rounded text-[var(--diynosk-muted)] opacity-0 hover:bg-[var(--diynosk-surface-elevated)] hover:text-[var(--diynosk-text)] group-hover:opacity-100 focus:opacity-100"
                          >
                            <X className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              )}

              <div className="border-t border-[var(--diynosk-border)] pt-3">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenClearData();
                  }}
                  className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-xs text-[var(--diynosk-muted)] transition-colors hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
                >
                  <span>Delete browsing data…</span>
                  <kbd className="font-mono text-[10px]">Ctrl+Shift+Del</kbd>
                </button>
              </div>
            </div>
          );
        })()}

        {drawer === 'downloads' && (() => {
          const activeCount = downloads.filter((d) => d.status === 'downloading').length;
          const pausedCount = downloads.filter((d) => d.status === 'paused').length;
          const completedCount = downloads.filter((d) => d.status === 'completed').length;
          const totalSpeed = computeAggregateSpeed(downloads);

          const handleStartDownloadSubmit = (e: FormEvent<HTMLFormElement>) => {
            e.preventDefault();
            const raw = newDownloadUrl.trim();
            const candidate = raw.includes('://') ? raw : `https://${raw}`;
            if (!isValidDownloadUrl(candidate)) {
              setNewDownloadError('Enter a valid http:// or https:// file URL.');
              return;
            }
            setNewDownloadError('');
            onStartDownloadUrl?.(candidate);
            setNewDownloadUrl('');
          };

          return (
            <div className="space-y-4">
              {/* Summary Strip */}
              <div className="grid grid-cols-3 gap-2 rounded-xl border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] p-3 text-center">
                <div>
                  <div className="font-mono-tabular text-base font-semibold text-[var(--diynosk-text)]">
                    {activeCount}
                  </div>
                  <div className="text-[10px] text-[var(--diynosk-muted)]">Active</div>
                </div>
                <div className="border-x border-[var(--diynosk-border)] px-1">
                  <div
                    className="font-mono-tabular text-base font-semibold"
                    style={{ color: activeCount > 0 ? settings.accentColor : 'var(--diynosk-text)' }}
                  >
                    {activeCount > 0 ? formatTransferSpeed(totalSpeed) : '—'}
                  </div>
                  <div className="text-[10px] text-[var(--diynosk-muted)]">Speed</div>
                </div>
                <div>
                  <div className="font-mono-tabular text-base font-semibold text-[var(--diynosk-text)]">
                    {completedCount}
                  </div>
                  <div className="text-[10px] text-[var(--diynosk-muted)]">Completed</div>
                </div>
              </div>

              {/* Start New Download by URL */}
              {onStartDownloadUrl && (
                <form onSubmit={handleStartDownloadSubmit} className="space-y-1.5">
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={newDownloadUrl}
                      onChange={(e) => {
                        setNewDownloadUrl(e.target.value);
                        if (newDownloadError) setNewDownloadError('');
                      }}
                      placeholder="Paste file URL or Chrome extension link…"
                      aria-label="Download URL"
                      className="h-8 min-w-0 flex-1 rounded-lg border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] px-2.5 text-xs placeholder:text-[var(--diynosk-muted)] focus:border-[var(--diynosk-accent)] focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg px-2.5 text-xs font-medium text-white whitespace-nowrap"
                      style={{ backgroundColor: settings.accentColor }}
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      Download
                    </button>
                  </div>
                  {newDownloadError && (
                    <p className="text-[11px] text-[#F87171]">{newDownloadError}</p>
                  )}
                </form>
              )}

              {/* Search */}
              <div className="relative">
                <Search
                  className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--diynosk-muted)]"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={downloadSearch}
                  onChange={(e) => setDownloadSearch(e.target.value)}
                  placeholder="Search downloads…"
                  aria-label="Search downloads"
                  className="h-8 w-full rounded-lg border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] pr-2.5 pl-8 text-xs placeholder:text-[var(--diynosk-muted)] focus:border-[var(--diynosk-accent)] focus:outline-none"
                />
              </div>

              {/* Filter Tabs & Bulk Controls */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1 text-[11px]">
                  {(['all', 'active', 'paused', 'completed', 'failed'] as const).map((status) => (
                    <button
                      key={status}
                      type="button"
                      onClick={() => setDownloadFilter(status)}
                      className={`rounded px-2 py-1 capitalize transition-colors ${
                        downloadFilter === status
                          ? 'bg-[var(--diynosk-hover)] font-medium text-[var(--diynosk-text)]'
                          : 'text-[var(--diynosk-muted)] hover:text-[var(--diynosk-text)]'
                      }`}
                    >
                      {status}
                    </button>
                  ))}
                </div>
              </div>

              {downloads.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 border-y border-[var(--diynosk-border)] py-2 text-[11px]">
                  {activeCount > 0 && onPauseAllDownloads && (
                    <button
                      type="button"
                      onClick={onPauseAllDownloads}
                      className="inline-flex items-center gap-1 text-[var(--diynosk-muted)] hover:text-[var(--diynosk-text)]"
                    >
                      <Pause className="h-3 w-3" aria-hidden="true" />
                      Pause all
                    </button>
                  )}
                  {pausedCount > 0 && onResumeAllDownloads && (
                    <button
                      type="button"
                      onClick={onResumeAllDownloads}
                      className="inline-flex items-center gap-1 text-[var(--diynosk-muted)] hover:text-[var(--diynosk-text)]"
                    >
                      <Play className="h-3 w-3" aria-hidden="true" />
                      Resume all
                    </button>
                  )}
                  {completedCount > 0 && onClearCompletedDownloads && (
                    <button
                      type="button"
                      onClick={onClearCompletedDownloads}
                      className="text-[var(--diynosk-muted)] hover:text-[var(--diynosk-text)]"
                    >
                      Clear finished
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onClearDownloads}
                    className="ml-auto text-[var(--diynosk-muted)] hover:text-[#F87171]"
                  >
                    Clear all
                  </button>
                </div>
              )}

              {/* Download Items List */}
              <div className="space-y-2.5">
                {filteredDownloads.length === 0 ? (
                  <p className="py-8 text-center text-xs text-[var(--diynosk-muted)]">
                    No matching downloads. Paste a URL above, export bookmarks/pages, or install a Chrome Web Store extension.
                  </p>
                ) : (
                  filteredDownloads.map((dl) => {
                    const pct = getDownloadProgressPercent(dl);
                    const isActive = dl.status === 'downloading';
                    const isPaused = dl.status === 'paused';
                    const isDone = dl.status === 'completed';
                    const isRetryable = dl.status === 'failed' || dl.status === 'canceled';

                    return (
                      <div
                        key={dl.id}
                        className="rounded-xl border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] p-3"
                      >
                        <div className="flex items-start gap-2.5">
                          <div
                            className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--diynosk-border)] bg-[var(--diynosk-surface)] text-[var(--diynosk-muted)]"
                            style={isActive ? { color: settings.accentColor } : undefined}
                          >
                            <DownloadCategoryIcon fileName={dl.fileName} className="h-4 w-4" />
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="truncate text-xs font-semibold text-[var(--diynosk-text)]">
                                {dl.fileName}
                              </span>
                              <span
                                className={`font-mono-tabular shrink-0 text-[10px] font-medium capitalize ${
                                  isDone
                                    ? 'text-[#10B981]'
                                    : dl.status === 'failed'
                                      ? 'text-[#F87171]'
                                      : 'text-[var(--diynosk-muted)]'
                                }`}
                              >
                                {isActive ? `${pct}%` : dl.status}
                              </span>
                            </div>

                            <div className="font-mono-tabular mt-0.5 truncate text-[10px] text-[var(--diynosk-muted)]">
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
                                  {formatByteSize(dl.receivedBytes ?? 0)}
                                  {dl.totalBytes ? ` / ${formatByteSize(dl.totalBytes)}` : ''}
                                  {' · Paused'}
                                </>
                              )}
                              {isDone && (
                                <>
                                  {dl.totalBytes ? `${formatByteSize(dl.totalBytes)} · ` : ''}
                                  {dl.sourceLabel ?? getDisplayHost(dl.url)}
                                </>
                              )}
                              {isRetryable && (dl.error ?? (dl.status === 'canceled' ? 'Canceled by user' : 'Download interrupted'))}
                            </div>

                            {(isActive || isPaused) && (
                              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--diynosk-border)]">
                                <div
                                  className="h-full rounded-full transition-[width] duration-200"
                                  style={{
                                    width: `${pct}%`,
                                    backgroundColor: isPaused ? '#9893A3' : settings.accentColor,
                                  }}
                                />
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="mt-2.5 flex flex-wrap items-center gap-3 border-t border-[var(--diynosk-border)]/70 pt-2 text-[11px]">
                          {isActive && onPauseDownload && (
                            <button
                              type="button"
                              onClick={() => onPauseDownload(dl.id)}
                              className="inline-flex items-center gap-1 font-medium text-[var(--diynosk-text)] hover:underline"
                            >
                              <Pause className="h-3 w-3" aria-hidden="true" />
                              Pause
                            </button>
                          )}
                          {isPaused && onResumeDownload && (
                            <button
                              type="button"
                              onClick={() => onResumeDownload(dl.id)}
                              className="inline-flex items-center gap-1 font-medium hover:underline"
                              style={{ color: settings.accentColor }}
                            >
                              <Play className="h-3 w-3" aria-hidden="true" />
                              Resume
                            </button>
                          )}
                          {(isActive || isPaused) && onCancelDownload && (
                            <button
                              type="button"
                              onClick={() => onCancelDownload(dl.id)}
                              className="text-[var(--diynosk-muted)] hover:text-[#F87171]"
                            >
                              Cancel
                            </button>
                          )}
                          {isRetryable && onRetryDownload && (
                            <button
                              type="button"
                              onClick={() => onRetryDownload(dl.id)}
                              className="inline-flex items-center gap-1 font-medium hover:underline"
                              style={{ color: settings.accentColor }}
                            >
                              <RotateCcw className="h-3 w-3" aria-hidden="true" />
                              Retry
                            </button>
                          )}
                          {dl.url.startsWith('http') && (
                            <button
                              type="button"
                              onClick={() => {
                                onNavigate(dl.url);
                                onClose();
                              }}
                              className="text-[var(--diynosk-muted)] hover:text-[var(--diynosk-text)]"
                            >
                              Source
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onCopyText(dl.url, 'Download URL copied')}
                            className="inline-flex items-center gap-1 text-[var(--diynosk-muted)] hover:text-[var(--diynosk-text)]"
                          >
                            <Copy className="h-3 w-3" aria-hidden="true" />
                            Copy
                          </button>
                          <button
                            type="button"
                            onClick={() => onRemoveDownload(dl.id)}
                            className="ml-auto text-[var(--diynosk-muted)] hover:text-[#F87171]"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })()}

        {drawer === 'devtools' && (
          <div className="space-y-5 text-xs">
            <div className="rounded-lg border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] p-3.5">
              <div className="flex items-center justify-between">
                <span className="font-semibold">Active Tab Security</span>
                <Shield className="h-4 w-4" style={{ color: settings.accentColor }} />
              </div>
              <dl className="mt-3 space-y-1.5 text-[11px]">
                <div className="flex justify-between gap-2">
                  <dt className="text-[var(--diynosk-muted)]">Tab</dt>
                  <dd className="truncate font-mono">{activeTab?.title ?? 'New Tab'}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[var(--diynosk-muted)]">Isolation</dt>
                  <dd className="font-mono">
                    {activeTab?.isPrivate ? 'Private memory context' : 'Sandboxed tab'}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[var(--diynosk-muted)]">Profile</dt>
                  <dd className="font-mono">
                    {currentProfile.label} (#{currentProfile.fingerprintSeed})
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[var(--diynosk-muted)]">Fingerprint mode</dt>
                  <dd className="font-mono">{settings.fingerprintProtection}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[var(--diynosk-muted)]">HTTPS upgrade</dt>
                  <dd className="font-mono">{settings.httpsUpgrade ? 'On' : 'Off'}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[var(--diynosk-muted)]">Query param cleaner</dt>
                  <dd className="font-mono">
                    {settings.stripTrackingParams !== false ? 'On' : 'Off'}
                  </dd>
                </div>
              </dl>
            </div>

            <div>
              <h3 className="text-xs font-semibold">Live URL Pipeline Trace</h3>
              <p className="mt-0.5 text-[11px] text-[var(--diynosk-muted)]">
                Current tab evaluation across every defense layer
              </p>
              <div className="mt-2.5 space-y-1.5">
                {traceSteps.map((row) => (
                  <div
                    key={row.stage}
                    className="rounded-lg border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] px-3 py-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium">{row.stage}</span>
                      <span
                        className={`h-2 w-2 shrink-0 rounded-full ${
                          row.status === 'blocked'
                            ? 'bg-[#F87171]'
                            : row.status === 'modified'
                              ? 'bg-[#F59E0B]'
                              : row.status === 'skipped'
                                ? 'bg-[var(--diynosk-muted)]/40'
                                : 'bg-[#10B981]'
                        }`}
                        title={row.status}
                        aria-label={`Status: ${row.status}`}
                      />
                    </div>
                    <div className="mt-0.5 text-[11px] text-[var(--diynosk-muted)]">
                      {row.detail}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-lg border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] p-3">
              <div className="text-[11px] font-semibold">Filter List Counts</div>
              <div className="mt-2 grid grid-cols-3 gap-2 text-center">
                <div>
                  <div className="font-mono-tabular text-sm font-semibold">
                    {BUILTIN_BLOCKED_DOMAINS.length}
                  </div>
                  <div className="text-[10px] text-[var(--diynosk-muted)]">Built-in</div>
                </div>
                <div>
                  <div className="font-mono-tabular text-sm font-semibold">
                    {customBlockCount}
                  </div>
                  <div className="text-[10px] text-[var(--diynosk-muted)]">Custom</div>
                </div>
                <div>
                  <div className="font-mono-tabular text-sm font-semibold">
                    {customAllowCount}
                  </div>
                  <div className="text-[10px] text-[var(--diynosk-muted)]">Allowlist</div>
                </div>
              </div>
            </div>

            {topBlocked.length > 0 && (
              <div>
                <h3 className="text-xs font-semibold">Top Blocked Trackers</h3>
                <div className="mt-2 space-y-2">
                  {topBlocked.map((entry) => (
                    <div key={entry.domain} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="truncate font-mono">{entry.domain}</span>
                        <span className="font-mono-tabular shrink-0 text-[var(--diynosk-muted)]">
                          {entry.count}
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--diynosk-omnibox)]">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${entry.percent}%`,
                            backgroundColor: settings.accentColor,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div>
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold">Recent Blocked Requests</h3>
                <div className="flex items-center gap-2">
                  <span className="font-mono-tabular text-[11px] text-[var(--diynosk-muted)]">
                    {blockedLogs.length}
                  </span>
                  {blockedLogs.length > 0 && (
                    <button
                      type="button"
                      onClick={onExportBlockedLogs}
                      className="rounded border border-[var(--diynosk-border)] px-1.5 py-0.5 text-[10px] font-medium hover:bg-[var(--diynosk-hover)]"
                    >
                      Export JSON
                    </button>
                  )}
                </div>
              </div>
              <div className="mt-2 space-y-1.5">
                {blockedLogs.length === 0 ? (
                  <p className="rounded-lg border border-[var(--diynosk-border)] p-3 text-center text-[11px] text-[var(--diynosk-muted)]">
                    No blocked requests recorded in this session yet.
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

        {drawer === 'shortcuts' && (() => {
          const q = shortcutFilter.trim().toLowerCase();
          const filteredCategories = SHORTCUT_CATEGORIES.map((cat) => ({
            ...cat,
            items: q
              ? cat.items.filter(
                  (item) =>
                    item.label.toLowerCase().includes(q) ||
                    item.keys.toLowerCase().includes(q) ||
                    cat.title.toLowerCase().includes(q)
                )
              : cat.items,
          })).filter((cat) => cat.items.length > 0);

          return (
            <div className="space-y-4 text-xs">
              <div className="relative">
                <Search
                  className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--diynosk-muted)]"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={shortcutFilter}
                  onChange={(e) => setShortcutFilter(e.target.value)}
                  placeholder="Filter shortcuts…"
                  aria-label="Filter keyboard shortcuts"
                  className="h-9 w-full rounded-full border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] pr-8 pl-8 text-xs placeholder:text-[var(--diynosk-muted)] focus:border-[var(--diynosk-accent)] focus:outline-none"
                />
                {shortcutFilter && (
                  <button
                    type="button"
                    onClick={() => setShortcutFilter('')}
                    aria-label="Clear shortcut filter"
                    className="absolute top-1/2 right-2.5 -translate-y-1/2 text-[var(--diynosk-muted)] hover:text-[var(--diynosk-text)]"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>

              {filteredCategories.length === 0 ? (
                <p className="py-6 text-center text-xs text-[var(--diynosk-muted)]">
                  No shortcuts match &ldquo;{shortcutFilter}&rdquo;.
                </p>
              ) : (
                filteredCategories.map((cat) => (
                  <div key={cat.title} className="space-y-1.5">
                    <div className="px-1 text-[11px] font-medium text-[var(--diynosk-muted)]">
                      {cat.title}
                    </div>
                    {cat.items.map((item) => (
                      <div
                        key={item.keys}
                        className="flex items-center justify-between gap-3 rounded-lg border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] px-3 py-2"
                      >
                        <span className="truncate">{item.label}</span>
                        <kbd className="shrink-0 font-mono text-[10px] text-[var(--diynosk-muted)]">
                          {item.keys}
                        </kbd>
                      </div>
                    ))}
                  </div>
                ))
              )}
            </div>
          );
        })()}

        {drawer === 'settings' && (
          <div className="space-y-6">
            {/* Appearance */}
            <div>
              <h3 className="text-xs font-semibold">Appearance &amp; Layout</h3>
              <div className="mt-3 grid grid-cols-2 gap-2">
                {(
                  [
                    { id: 'diynosk-crimson', label: 'Dwok Crimson' },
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
                      onClick={() =>
                        onUpdateSettings({
                          theme: t.id,
                          ...(t.id === 'diynosk-crimson'
                            ? { accentColor: '#C81E45' }
                            : {}),
                        })
                      }
                      className={`h-9 rounded-lg border text-xs font-medium ${
                        t.id === 'diynosk-crimson' ? 'col-span-2' : ''
                      } ${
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
                      {layoutId === 'topbar' ? 'Top Tabs' : 'Vertical Sidebar'}
                    </button>
                  );
                })}
              </div>

              <div className="mt-3 space-y-2.5 text-xs">
                <label className="flex cursor-pointer items-center justify-between">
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

                <label className="flex cursor-pointer items-center justify-between">
                  <span>Memory saver (sleep inactive tabs)</span>
                  <input
                    type="checkbox"
                    checked={settings.memorySaverEnabled !== false}
                    onChange={(e) =>
                      onUpdateSettings({ memorySaverEnabled: e.target.checked })
                    }
                    className="h-4 w-4 accent-[var(--diynosk-accent)]"
                  />
                </label>
              </div>
            </div>

            {/* Search & Startup */}
            <div className="border-t border-[var(--diynosk-border)] pt-5">
              <h3 className="text-xs font-semibold">Search &amp; Startup</h3>
              <div className="mt-3 block text-xs text-[var(--diynosk-muted)]">
                Default search engine
              </div>
              <div className="mt-1.5">
                <SelectMenu
                  ariaLabel="Default search engine"
                  value={settings.searchEngine}
                  options={SEARCH_ENGINES.map((engine) => ({
                    value: engine.id,
                    label: engine.label,
                  }))}
                  onChange={(next) =>
                    onUpdateSettings({
                      searchEngine: next as BrowserSettings['searchEngine'],
                    })
                  }
                  className="w-full"
                  menuWidthClass="w-full min-w-[180px]"
                />
              </div>

              <div className="mt-3 block text-xs text-[var(--diynosk-muted)]">
                On startup
              </div>
              <div className="mt-1.5">
                <SelectMenu
                  ariaLabel="On startup"
                  value={settings.startupBehavior ?? 'restore'}
                  options={[
                    { value: 'newtab', label: 'Open New Tab page' },
                    { value: 'restore', label: 'Continue where you left off' },
                    { value: 'homepage', label: 'Open homepage' },
                  ]}
                  onChange={(next) =>
                    onUpdateSettings({
                      startupBehavior: next as StartupBehavior,
                    })
                  }
                  className="w-full"
                  menuWidthClass="w-full min-w-[200px]"
                />
              </div>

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

            {/* Named Identity Profiles */}
            <div className="border-t border-[var(--diynosk-border)] pt-5">
              <h3 className="text-xs font-semibold">Identity Profiles</h3>
              <p className="mt-0.5 text-[11px] text-[var(--diynosk-muted)]">
                Each profile applies its own fingerprint seed and shield defaults.
              </p>
              <div className="mt-2.5 space-y-1.5">
                {allProfiles.map((prof) => {
                  const isCustom = customProfiles.some((c) => c.id === prof.id);
                  const active = settings.activeProfile === prof.id;
                  return (
                    <div
                      key={prof.id}
                      className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-xs ${
                        active
                          ? 'border-[var(--diynosk-accent)] bg-[var(--diynosk-hover)]'
                          : 'border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateSettings({
                            activeProfile: prof.id,
                            fingerprintProtection: prof.fingerprintMode,
                          })
                        }
                        className="min-w-0 flex-1 text-left"
                      >
                        <div className="font-medium">{prof.label}</div>
                        <div className="truncate text-[10px] text-[var(--diynosk-muted)]">
                          {prof.fingerprintMode} · {prof.platformHint} · seed {prof.fingerprintSeed}
                        </div>
                      </button>
                      {isCustom && (
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateSettings({
                              customProfiles: customProfiles.filter((c) => c.id !== prof.id),
                              activeProfile:
                                settings.activeProfile === prof.id
                                  ? 'Default'
                                  : settings.activeProfile,
                            })
                          }
                          aria-label={`Delete profile ${prof.label}`}
                          className="text-[var(--diynosk-muted)] hover:text-[#F87171]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              <form onSubmit={handleCreateProfile} className="mt-3 space-y-2">
                <input
                  type="text"
                  value={newProfileName}
                  onChange={(e) => setNewProfileName(e.target.value)}
                  placeholder="New profile name (e.g. Shopping)"
                  className="h-8 w-full rounded-md border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] px-2.5 text-xs placeholder:text-[var(--diynosk-muted)] focus:outline-none"
                />
                <div className="flex gap-2">
                  <SelectMenu
                    compact
                    ariaLabel="New profile fingerprint mode"
                    value={newProfileMode}
                    options={[
                      { value: 'standard', label: 'Standard' },
                      { value: 'strict', label: 'Strict' },
                      { value: 'off', label: 'Off' },
                    ]}
                    onChange={(next) => setNewProfileMode(next as FingerprintMode)}
                    className="flex-1"
                    menuWidthClass="min-w-[140px]"
                  />
                  <SelectMenu
                    compact
                    ariaLabel="New profile platform hint"
                    value={newProfilePlatform}
                    options={[
                      { value: 'Windows', label: 'Windows' },
                      { value: 'macOS', label: 'macOS' },
                      { value: 'Linux', label: 'Linux' },
                    ]}
                    onChange={(next) =>
                      setNewProfilePlatform(next as 'Windows' | 'macOS' | 'Linux')
                    }
                    className="flex-1"
                    menuWidthClass="min-w-[140px]"
                  />
                  <button
                    type="submit"
                    className="h-8 shrink-0 rounded-md border border-[var(--diynosk-border)] px-3 text-xs font-medium hover:bg-[var(--diynosk-hover)]"
                  >
                    Add
                  </button>
                </div>
              </form>
            </div>

            {/* Privacy & Shields */}
            <div className="border-t border-[var(--diynosk-border)] pt-5">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-xs font-semibold">Shields &amp; Privacy</h3>
                  <p className="mt-0.5 text-[11px] text-[var(--diynosk-muted)]">
                    Tracker blocking, HTTPS upgrades &amp; custom rules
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
                  <SelectMenu
                    compact
                    ariaLabel="Fingerprint protection mode"
                    value={settings.fingerprintProtection}
                    options={[
                      { value: 'off', label: 'Off' },
                      { value: 'standard', label: 'Standard' },
                      { value: 'strict', label: 'Strict (WebGL + Canvas)' },
                    ]}
                    onChange={(next) =>
                      onUpdateSettings({
                        fingerprintProtection: next as FingerprintMode,
                      })
                    }
                    menuWidthClass="min-w-[190px]"
                  />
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
                  <span>Strip tracking URL parameters</span>
                  <input
                    type="checkbox"
                    checked={settings.stripTrackingParams !== false}
                    onChange={(e) =>
                      onUpdateSettings({ stripTrackingParams: e.target.checked })
                    }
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
                  Add custom blocked or allowlisted domain
                </label>
                <input
                  id="custom-block-domain"
                  type="text"
                  value={domainInput}
                  onChange={(e) => setDomainInput(e.target.value)}
                  placeholder="Block domain or @@allow.example"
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
                        aria-label={`Remove rule ${domain}`}
                        className="text-[var(--diynosk-muted)] hover:text-[var(--diynosk-text)]"
                      >
                        <X className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {pausedHosts.length > 0 && (
                <div className="mt-3">
                  <div className="text-[11px] font-medium text-[var(--diynosk-muted)]">
                    Sites with Shields paused
                  </div>
                  <div className="mt-1.5 space-y-1">
                    {pausedHosts.map((host) => (
                      <div
                        key={host}
                        className="flex items-center justify-between rounded bg-[var(--diynosk-omnibox)] px-2.5 py-1.5 text-xs"
                      >
                        <span className="truncate font-mono">{host}</span>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateSettings({
                              shieldsPausedHosts: pausedHosts.filter((h) => h !== host),
                            })
                          }
                          aria-label={`Re-enable Shields on ${host}`}
                          className="text-[11px] text-[var(--diynosk-muted)] hover:text-[var(--diynosk-text)]"
                        >
                          Resume
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Per-Site Rules Override */}
            <div className="border-t border-[var(--diynosk-border)] pt-5">
              <h3 className="text-xs font-semibold">Per-Site Rules</h3>
              <p className="mt-0.5 text-[11px] text-[var(--diynosk-muted)]">
                Override Shields and fingerprinting per hostname or subdomain
              </p>

              {siteRules.length > 0 && (
                <div className="mt-2.5 space-y-1.5">
                  {siteRules.map((rule) => (
                    <div
                      key={rule.host}
                      className="flex items-center justify-between gap-2 rounded-lg border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] px-2.5 py-2 text-[11px]"
                    >
                      <div className="min-w-0">
                        <div className="truncate font-mono font-medium">{rule.host}</div>
                        <div className="text-[10px] text-[var(--diynosk-muted)]">
                          {rule.shieldsEnabled ? 'Shields on' : 'Shields off'} · {rule.fingerprintMode}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateSettings({
                            siteRules: siteRules.filter((r) => r.host !== rule.host),
                          })
                        }
                        aria-label={`Remove site rule for ${rule.host}`}
                        className="text-[var(--diynosk-muted)] hover:text-[#F87171]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <form onSubmit={handleAddSiteRule} className="mt-2.5 space-y-2">
                <input
                  type="text"
                  value={siteRuleHost}
                  onChange={(e) => setSiteRuleHost(e.target.value)}
                  placeholder="Hostname (e.g. docs.rs)"
                  className="h-8 w-full rounded-md border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] px-2.5 text-xs placeholder:text-[var(--diynosk-muted)] focus:outline-none"
                />
                <div className="flex items-center gap-2">
                  <SelectMenu
                    compact
                    ariaLabel="Site rule fingerprint mode"
                    value={siteRuleMode}
                    options={[
                      { value: 'strict', label: 'Strict' },
                      { value: 'standard', label: 'Standard' },
                      { value: 'off', label: 'Off' },
                    ]}
                    onChange={(next) => setSiteRuleMode(next as FingerprintMode)}
                    className="flex-1"
                    menuWidthClass="min-w-[140px]"
                  />
                  <label className="flex cursor-pointer items-center gap-1.5 text-[11px]">
                    <input
                      type="checkbox"
                      checked={siteRuleShields}
                      onChange={(e) => setSiteRuleShields(e.target.checked)}
                      className="h-3.5 w-3.5 accent-[var(--diynosk-accent)]"
                    />
                    Shields
                  </label>
                  <button
                    type="submit"
                    className="h-8 shrink-0 rounded-md border border-[var(--diynosk-border)] px-3 text-xs font-medium hover:bg-[var(--diynosk-hover)]"
                  >
                    Save
                  </button>
                </div>
              </form>
            </div>

            {/* Search Keywords / !bangs */}
            <div className="border-t border-[var(--diynosk-border)] pt-5">
              <h3 className="text-xs font-semibold">Search Shortcuts (!bangs)</h3>
              <p className="mt-0.5 text-[11px] text-[var(--diynosk-muted)]">
                Built-in: {BUILTIN_SEARCH_BANGS.map((b) => b.keyword).join(', ')}
              </p>

              {customShortcuts.length > 0 && (
                <div className="mt-2.5 space-y-1.5">
                  {customShortcuts.map((sc) => (
                    <div
                      key={sc.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] px-2.5 py-2 text-[11px]"
                    >
                      <div className="min-w-0">
                        <div className="truncate font-medium">
                          <span className="font-mono">{sc.keyword}</span> — {sc.label}
                        </div>
                        <div className="truncate text-[10px] text-[var(--diynosk-muted)]">
                          {sc.templateUrl}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateSettings({
                            customSearchShortcuts: customShortcuts.filter((s) => s.id !== sc.id),
                          })
                        }
                        aria-label={`Remove shortcut ${sc.keyword}`}
                        className="text-[var(--diynosk-muted)] hover:text-[#F87171]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <form onSubmit={handleAddSearchShortcut} className="mt-2.5 space-y-2">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={bangKeyword}
                    onChange={(e) => setBangKeyword(e.target.value)}
                    placeholder="!npm"
                    className="h-8 w-20 rounded-md border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] px-2 font-mono text-xs placeholder:text-[var(--diynosk-muted)] focus:outline-none"
                  />
                  <input
                    type="text"
                    value={bangLabel}
                    onChange={(e) => setBangLabel(e.target.value)}
                    placeholder="Label (e.g. npm)"
                    className="h-8 min-w-0 flex-1 rounded-md border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] px-2.5 text-xs placeholder:text-[var(--diynosk-muted)] focus:outline-none"
                  />
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={bangTemplate}
                    onChange={(e) => setBangTemplate(e.target.value)}
                    placeholder="https://www.npmjs.com/search?q="
                    className="h-8 min-w-0 flex-1 rounded-md border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] px-2.5 text-xs placeholder:text-[var(--diynosk-muted)] focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="h-8 shrink-0 rounded-md border border-[var(--diynosk-border)] px-3 text-xs font-medium hover:bg-[var(--diynosk-hover)]"
                  >
                    Add
                  </button>
                </div>
              </form>
            </div>

            {/* Network, Proxy & SSRF Guard */}
            <div className="border-t border-[var(--diynosk-border)] pt-5">
              <h3 className="text-xs font-semibold">Network &amp; Proxy</h3>
              <div className="mt-2.5 space-y-2.5 text-xs">
                <label className="flex cursor-pointer items-center justify-between gap-2">
                  <span>Block private &amp; metadata hosts</span>
                  <input
                    type="checkbox"
                    checked={Boolean(settings.blockPrivateNetworks)}
                    onChange={(e) =>
                      onUpdateSettings({ blockPrivateNetworks: e.target.checked })
                    }
                    className="h-4 w-4 accent-[var(--diynosk-accent)]"
                  />
                </label>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-[var(--diynosk-muted)]">Proxy mode</span>
                  <SelectMenu
                    compact
                    ariaLabel="Proxy mode"
                    value={proxyConfig.mode}
                    options={[
                      { value: 'direct', label: 'Direct' },
                      { value: 'system', label: 'System proxy' },
                      { value: 'http', label: 'HTTP proxy' },
                      { value: 'socks5', label: 'SOCKS5 proxy' },
                    ]}
                    onChange={(next) =>
                      onUpdateSettings({
                        proxyConfig: {
                          ...proxyConfig,
                          mode: next as ProxyMode,
                        },
                      })
                    }
                    menuWidthClass="min-w-[160px]"
                  />
                </div>

                {(proxyConfig.mode === 'http' || proxyConfig.mode === 'socks5') && (
                  <div className="space-y-2 rounded-lg border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] p-2.5">
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={proxyConfig.host}
                        onChange={(e) =>
                          onUpdateSettings({
                            proxyConfig: { ...proxyConfig, host: e.target.value },
                          })
                        }
                        placeholder="proxy.example.com"
                        aria-label="Proxy host"
                        className="h-8 min-w-0 flex-1 rounded border border-[var(--diynosk-border)] bg-[var(--diynosk-surface)] px-2 text-xs focus:outline-none"
                      />
                      <input
                        type="number"
                        min={1}
                        max={65535}
                        value={proxyConfig.port}
                        onChange={(e) =>
                          onUpdateSettings({
                            proxyConfig: {
                              ...proxyConfig,
                              port: Number(e.target.value) || 8080,
                            },
                          })
                        }
                        aria-label="Proxy port"
                        className="font-mono-tabular h-8 w-20 rounded border border-[var(--diynosk-border)] bg-[var(--diynosk-surface)] px-2 text-xs focus:outline-none"
                      />
                    </div>
                    <label className="flex cursor-pointer items-center justify-between text-[11px]">
                      <span>Fail-closed (no direct leak)</span>
                      <input
                        type="checkbox"
                        checked={proxyConfig.failClosed}
                        onChange={(e) =>
                          onUpdateSettings({
                            proxyConfig: {
                              ...proxyConfig,
                              failClosed: e.target.checked,
                            },
                          })
                        }
                        className="h-3.5 w-3.5 accent-[var(--diynosk-accent)]"
                      />
                    </label>
                    <p className="text-[10px] leading-relaxed text-[var(--diynosk-muted)]">
                      Proxy credentials are never stored in plain browser storage; configure desktop auth via OS keychain.
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Browsing Data & Reset */}
            <div className="border-t border-[var(--diynosk-border)] pt-5">
              <div className="flex items-baseline justify-between">
                <h3 className="text-xs font-semibold">Browsing Data &amp; Storage</h3>
                <span className="font-mono-tabular text-[11px] text-[var(--diynosk-muted)]">
                  {formatByteSize(storageUsageBytes)}
                </span>
              </div>
              <button
                type="button"
                onClick={onOpenClearData}
                className="mt-2.5 flex h-9 w-full items-center justify-center gap-2 rounded-lg border border-[#F87171]/35 text-xs font-medium text-[#F87171] hover:bg-[#F87171]/10"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Delete browsing data…
              </button>

              {!confirmReset ? (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="mt-2 flex h-8 w-full items-center justify-center rounded-lg border border-[var(--diynosk-border)] text-[11px] font-medium text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
                >
                  Reset browser to defaults…
                </button>
              ) : (
                <div className="mt-2 flex items-center justify-between gap-2 rounded-lg border border-[#F87171]/40 bg-[#F87171]/10 px-3 py-2 text-[11px]">
                  <span className="text-[var(--diynosk-text)]">Reset all local settings?</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className="rounded px-2 py-1 text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)]"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmReset(false);
                        onResetBrowser();
                      }}
                      className="rounded bg-[#DC2626] px-2.5 py-1 font-medium text-white hover:bg-[#B91C1C]"
                    >
                      Reset
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Check for Updates */}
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
