import {
  Bookmark,
  BrowserProfile,
  BrowserSpace,
  BrowserStore,
  ClearTimeRange,
  CommandAction,
  HistoryEntry,
  NEWTAB_URL,
  OmniboxSuggestion,
  PinnedSite,
  SearchEngineId,
  SearchShortcut,
  SitePermissionRule,
  SiteRule,
  TabGroupColor,
  TabMeta,
  WebPanelItem,
} from '../types/browser';
import { ALL_FILTER_LIST_IDS, matchesDomain } from './adblock';
import {
  BUILTIN_SEARCH_BANGS,
  getDisplayHost,
  resolveOmniboxInput,
  resolveSearchBang,
  SEARCH_ENGINES,
} from './url';

export const APP_VERSION = '0.1.0';
export const WEB_PREVIEW_STORAGE_KEY = 'diynosk_browser_preview_store_v2';
export const WEB_PREVIEW_SESSION_KEY = 'diynosk_browser_preview_session_v1';
export const LEGACY_SEED_CLEAN_KEY = 'diynosk_clean_seed_v1';
export const WEB_PREVIEW_NOTES_KEY = 'dwok_panel_notes_v1';

export const DEFAULT_SPACES: BrowserSpace[] = [
  {
    id: 'personal',
    name: 'Personal',
    color: '#C81E45',
    description: 'Default everyday browsing storage',
  },
  {
    id: 'work',
    name: 'Work',
    color: '#3B82F6',
    description: 'Isolated cookies & storage on Windows WebView2',
  },
  {
    id: 'research',
    name: 'Research',
    color: '#10B981',
    description: 'Separate session storage for reading & docs',
  },
];

export const DEFAULT_WEB_PANELS: WebPanelItem[] = [
  { id: 'panel-notes', title: 'Notes', url: 'diynosk://notes', kind: 'notes' },
  { id: 'panel-vesper', title: 'Vesper', url: 'https://vesper.diynosk.app/', kind: 'url' },
  { id: 'panel-translate', title: 'Translate', url: 'https://translate.google.com/', kind: 'url' },
];

export function sanitizeSpaceId(raw?: string | null): string {
  const clean = (raw ?? 'personal')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '');
  return clean || 'personal';
}

const LEGACY_SEED_BOOKMARK_IDS = new Set(['bm-rust', 'bm-tauri', 'bm-mdn', 'bm-github']);
const LEGACY_SEED_READING_IDS = new Set(['rl-rust-docs']);
const LEGACY_SEED_HISTORY_IDS = new Set(['hist-init-1', 'hist-init-2']);
const LEGACY_SEED_PIN_IDS = new Set([
  'pin-github',
  'pin-rust',
  'pin-tauri',
  'pin-mdn',
  'pin-crates',
  'pin-wiki',
]);

/**
 * Removes legacy demo/seed items once while keeping everything a user actually added.
 */
export function stripLegacySeedData(store: BrowserStore): BrowserStore {
  return {
    ...store,
    bookmarks: store.bookmarks.filter((b) => !LEGACY_SEED_BOOKMARK_IDS.has(b.id)),
    readingList: (store.readingList ?? []).filter((r) => !LEGACY_SEED_READING_IDS.has(r.id)),
    history: store.history.filter((h) => !LEGACY_SEED_HISTORY_IDS.has(h.id)),
    pinnedSites: store.pinnedSites.filter((p) => !LEGACY_SEED_PIN_IDS.has(p.id)),
    totalBlocked: 0,
  };
}

/**
 * Derives real, non-pinned most-visited sites directly from user browsing history.
 */
export function computeMostVisitedSites(
  history: HistoryEntry[],
  pinnedSites: PinnedSite[],
  limit = 6
): Array<{ host: string; title: string; url: string; visits: number }> {
  const pinnedHosts = new Set(
    pinnedSites.map((p) => getDisplayHost(p.url).toLowerCase()).filter(Boolean)
  );
  const byHost = new Map<
    string,
    { host: string; title: string; url: string; visits: number; lastVisited: number }
  >();

  for (const entry of history) {
    if (!entry.url || (!entry.url.startsWith('https://') && !entry.url.startsWith('http://'))) {
      continue;
    }
    const host = getDisplayHost(entry.url).toLowerCase();
    if (!host || pinnedHosts.has(host)) continue;
    const prev = byHost.get(host);
    if (!prev) {
      byHost.set(host, {
        host,
        title: entry.title && entry.title !== host ? entry.title : host,
        url: entry.url,
        visits: 1,
        lastVisited: entry.visitedAt,
      });
    } else {
      prev.visits += 1;
      if (entry.visitedAt > prev.lastVisited) {
        prev.lastVisited = entry.visitedAt;
        prev.url = entry.url;
        if (entry.title) prev.title = entry.title;
      }
    }
  }

  return Array.from(byHost.values())
    .sort((a, b) => b.visits - a.visits || b.lastVisited - a.lastVisited)
    .slice(0, limit)
    .map(({ host, title, url, visits }) => ({ host, title, url, visits }));
}

export const ACCENT_PRESETS = [
  { id: 'diynosk-crimson', label: 'Dwok Crimson', hex: '#C81E45' },
  { id: 'wine-rose', label: 'Wine Rose', hex: '#9D174D' },
  { id: 'rust', label: 'Rust Vermilion', hex: '#D9531E' },
  { id: 'glacier', label: 'Chrome Blue', hex: '#3B82F6' },
  { id: 'sage', label: 'Shield Mint', hex: '#10B981' },
  { id: 'iris', label: 'Private Iris', hex: '#8B5CF6' },
  { id: 'amber', label: 'Amber Gold', hex: '#F59E0B' },
] as const;

export const TAB_GROUP_COLORS: Record<
  TabGroupColor,
  { label: string; hex: string }
> = {
  blue: { label: 'Blue', hex: '#3B82F6' },
  rust: { label: 'Rust', hex: '#D9531E' },
  mint: { label: 'Mint', hex: '#10B981' },
  amber: { label: 'Amber', hex: '#F59E0B' },
  violet: { label: 'Violet', hex: '#8B5CF6' },
  rose: { label: 'Rose', hex: '#EC4899' },
};

export const PROFILE_PRESETS: BrowserProfile[] = [
  {
    id: 'Default',
    label: 'Personal',
    note: 'Standard shields & saved bookmarks',
    fingerprintMode: 'standard',
    fingerprintSeed: 104729,
    platformHint: 'Windows',
  },
  {
    id: 'Work',
    label: 'Work',
    note: 'Focused isolation for work tabs',
    fingerprintMode: 'standard',
    fingerprintSeed: 224737,
    platformHint: 'Windows',
  },
  {
    id: 'Research',
    label: 'Research',
    note: 'Strict fingerprint & WebGL masking',
    fingerprintMode: 'strict',
    fingerprintSeed: 350377,
    platformHint: 'Linux',
  },
];

export const ZOOM_STEPS = [0.5, 0.67, 0.75, 0.8, 0.9, 1.0, 1.1, 1.25, 1.5, 1.75, 2.0] as const;

export function deriveFingerprintSeed(profileName: string): number {
  let hash = 2166136261;
  const input = profileName.trim().toLowerCase() || 'default';
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) % 999983 + 1;
}

export function clampZoom(value: number): number {
  return Math.min(2.0, Math.max(0.5, Math.round(value * 100) / 100));
}

export function stepZoom(current: number, direction: 1 | -1): number {
  if (direction === 1) {
    const next = ZOOM_STEPS.find((z) => z > current + 0.01);
    return next ?? 2.0;
  }
  const rev = [...ZOOM_STEPS].reverse();
  const next = rev.find((z) => z < current - 0.01);
  return next ?? 0.5;
}

export function sortTabsPinnedFirst(tabs: TabMeta[]): TabMeta[] {
  const pinned = tabs.filter((t) => t.isPinned);
  const regular = tabs.filter((t) => !t.isPinned);
  return [...pinned, ...regular];
}

export function reorderTabs(
  tabs: TabMeta[],
  sourceId: string,
  targetId: string
): TabMeta[] {
  if (sourceId === targetId) return tabs;
  const ordered = sortTabsPinnedFirst(tabs);
  const fromIdx = ordered.findIndex((t) => t.id === sourceId);
  const toIdx = ordered.findIndex((t) => t.id === targetId);
  if (fromIdx === -1 || toIdx === -1) return tabs;

  const source = ordered[fromIdx];
  const target = ordered[toIdx];
  // Prevent dragging across the pinned/unpinned section boundary
  if (source.isPinned !== target.isPinned) return tabs;

  const next = [...ordered];
  next.splice(fromIdx, 1);
  next.splice(toIdx, 0, source);
  return next;
}

export function reorderBookmarks(
  bookmarks: Bookmark[],
  sourceId: string,
  targetId: string
): Bookmark[] {
  if (sourceId === targetId) return bookmarks;
  const fromIdx = bookmarks.findIndex((b) => b.id === sourceId);
  const toIdx = bookmarks.findIndex((b) => b.id === targetId);
  if (fromIdx === -1 || toIdx === -1) return bookmarks;
  const next = [...bookmarks];
  const [moved] = next.splice(fromIdx, 1);
  next.splice(toIdx, 0, moved);
  return next;
}

export function closeOtherTabs(tabs: TabMeta[], keepTabId: string): TabMeta[] {
  const kept = tabs.filter((t) => t.id === keepTabId || t.isPinned);
  return kept.length > 0 ? kept : tabs;
}

export function closeTabsToRight(tabs: TabMeta[], pivotTabId: string): TabMeta[] {
  const ordered = sortTabsPinnedFirst(tabs);
  const idx = ordered.findIndex((t) => t.id === pivotTabId);
  if (idx === -1) return tabs;
  return ordered.filter((t, i) => i <= idx || t.isPinned);
}

export function filterCutoffForTimeRange(range: ClearTimeRange, now: number = Date.now()): number {
  switch (range) {
    case 'hour':
      return now - 1000 * 60 * 60;
    case 'day':
      return now - 1000 * 60 * 60 * 24;
    case 'week':
      return now - 1000 * 60 * 60 * 24 * 7;
    case 'all':
      return 0;
  }
}

export function buildOmniboxSuggestions(
  rawQuery: string,
  tabs: TabMeta[],
  bookmarks: Bookmark[],
  history: HistoryEntry[],
  searchEngine: SearchEngineId,
  customSearchShortcuts: SearchShortcut[] = []
): OmniboxSuggestion[] {
  const q = rawQuery.trim().toLowerCase();
  const engineLabel =
    SEARCH_ENGINES.find((e) => e.id === searchEngine)?.label ?? 'Brave Search';
  const results: OmniboxSuggestion[] = [];
  const seenUrls = new Set<string>();

  if (!q) {
    for (const bm of bookmarks.slice(0, 4)) {
      results.push({
        id: `sug-bm-${bm.id}`,
        kind: 'bookmark',
        title: bm.title,
        subtitle: getDisplayHost(bm.url),
        url: bm.url,
      });
      seenUrls.add(bm.url);
    }
    for (const h of history.slice(0, 4)) {
      if (seenUrls.has(h.url)) continue;
      results.push({
        id: `sug-h-${h.id}`,
        kind: 'history',
        title: h.title,
        subtitle: getDisplayHost(h.url),
        url: h.url,
      });
      seenUrls.add(h.url);
    }
    return results.slice(0, 6);
  }

  // Show `!bang` / `@keyword` quick search shortcuts
  if (q.startsWith('!') || q.startsWith('@')) {
    const exactBang = resolveSearchBang(rawQuery, customSearchShortcuts);
    if (exactBang) {
      results.push({
        id: `sug-bang-exec-${exactBang.shortcut.id}`,
        kind: 'bang',
        title: exactBang.query
          ? `${exactBang.shortcut.label}: ${exactBang.query}`
          : `Open ${exactBang.shortcut.label}`,
        subtitle: `${exactBang.shortcut.keyword} · Search shortcut`,
        url: rawQuery.trim(),
      });
    }
    const pool = [...customSearchShortcuts, ...BUILTIN_SEARCH_BANGS];
    const token = q.split(/\s/)[0];
    for (const sc of pool) {
      if (exactBang && sc.id === exactBang.shortcut.id) continue;
      if (
        sc.keyword.toLowerCase().startsWith(token) ||
        sc.label.toLowerCase().includes(token.slice(1))
      ) {
        results.push({
          id: `sug-bang-${sc.id}`,
          kind: 'bang',
          title: `${sc.keyword} — ${sc.label}`,
          subtitle: 'Type query after keyword',
          url: `${sc.keyword} `,
        });
      }
      if (results.length >= 6) return results;
    }
    if (results.length > 0) return results;
  }

  const looksLikeUrl =
    !(/\s/.test(q)) &&
    (q.startsWith('http://') ||
      q.startsWith('https://') ||
      q.startsWith('localhost') ||
      (q.includes('.') && !q.startsWith('.') && !q.endsWith('.')));

  if (looksLikeUrl) {
    const resolved = resolveOmniboxInput(rawQuery, searchEngine, true);
    results.push({
      id: 'sug-direct-url',
      kind: 'url',
      title: rawQuery.trim(),
      subtitle: 'Go to site',
      url: resolved,
    });
    seenUrls.add(resolved);
  } else {
    results.push({
      id: 'sug-search',
      kind: 'search',
      title: rawQuery.trim(),
      subtitle: `Search with ${engineLabel}`,
      url: rawQuery.trim(),
    });
  }

  // Match open tabs for quick "Switch to tab"
  for (const tab of tabs) {
    if (tab.isInternal) continue;
    if (
      tab.title.toLowerCase().includes(q) ||
      tab.url.toLowerCase().includes(q)
    ) {
      results.push({
        id: `sug-tab-${tab.id}`,
        kind: 'tab',
        title: tab.title,
        subtitle: `Switch to tab · ${getDisplayHost(tab.url)}`,
        url: tab.url,
        tabId: tab.id,
      });
      seenUrls.add(tab.url);
      if (results.length >= 8) return results;
    }
  }

  for (const bm of bookmarks) {
    if (seenUrls.has(bm.url)) continue;
    if (bm.title.toLowerCase().includes(q) || bm.url.toLowerCase().includes(q)) {
      results.push({
        id: `sug-bm-${bm.id}`,
        kind: 'bookmark',
        title: bm.title,
        subtitle: getDisplayHost(bm.url),
        url: bm.url,
      });
      seenUrls.add(bm.url);
      if (results.length >= 8) return results;
    }
  }

  for (const h of history) {
    if (seenUrls.has(h.url)) continue;
    if (h.title.toLowerCase().includes(q) || h.url.toLowerCase().includes(q)) {
      results.push({
        id: `sug-h-${h.id}`,
        kind: 'history',
        title: h.title,
        subtitle: getDisplayHost(h.url),
        url: h.url,
      });
      seenUrls.add(h.url);
      if (results.length >= 8) return results;
    }
  }

  return results;
}

export function resolveSitePermission(
  rules: SitePermissionRule[],
  origin: string
): SitePermissionRule {
  const existing = rules.find((r) => r.origin === origin);
  if (existing) {
    return {
      origin: existing.origin,
      camera: existing.camera ?? 'deny',
      microphone: existing.microphone ?? 'deny',
      location: existing.location ?? 'deny',
      notifications: existing.notifications ?? 'deny',
      clipboard: existing.clipboard ?? 'deny',
      screen: existing.screen ?? 'deny',
    };
  }
  // Zero-trust baseline: deny by default until explicitly granted
  return {
    origin,
    camera: 'deny',
    microphone: 'deny',
    location: 'deny',
    notifications: 'deny',
    clipboard: 'deny',
    screen: 'deny',
  };
}

export function resolveSiteRule(
  rules: SiteRule[],
  hostOrUrl: string
): SiteRule | null {
  if (!rules.length || !hostOrUrl || hostOrUrl === NEWTAB_URL) return null;
  let host = hostOrUrl;
  try {
    if (hostOrUrl.includes('://')) {
      host = new URL(hostOrUrl).hostname;
    }
  } catch {
    host = hostOrUrl;
  }
  const matched = rules
    .filter((r) => matchesDomain(host, r.host))
    .sort((a, b) => b.host.length - a.host.length);
  return matched[0] ?? null;
}

export function formatByteSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function getBrowserCommands(): CommandAction[] {
  return [
    { id: 'cmd-new-private', label: 'New Private Tab', shortcut: 'Ctrl+Shift+N', group: 'Tabs' },
    { id: 'cmd-sleep-inactive', label: 'Sleep Inactive Tabs', group: 'Tabs' },
    { id: 'cmd-bookmark-all', label: 'Bookmark All Open Tabs', shortcut: 'Ctrl+Shift+D', group: 'Tabs' },
    { id: 'cmd-toggle-sidebar', label: 'Toggle Tab Sidebar', shortcut: 'Ctrl+B', group: 'View' },
    { id: 'cmd-toggle-panel', label: 'Toggle Side Web Panel', shortcut: 'Ctrl+E', group: 'View' },
    { id: 'cmd-toggle-reader', label: 'Toggle Reader Mode', group: 'View' },
    { id: 'cmd-theme-light', label: 'Switch Theme: Chrome Light', group: 'View' },
    { id: 'cmd-theme-dark', label: 'Switch Theme: Dwok Crimson', group: 'View' },
    { id: 'cmd-open-extensions', label: 'Manage Extensions', group: 'View' },
    { id: 'cmd-copy-clean-url', label: 'Copy Clean Link (No Trackers)', shortcut: 'Ctrl+Shift+C', group: 'Page' },
    { id: 'cmd-export-md', label: 'Export Page as Markdown (.md)', group: 'Page' },
    { id: 'cmd-export-txt', label: 'Export Page as Plain Text (.txt)', group: 'Page' },
    { id: 'cmd-print-page', label: 'Print Page', shortcut: 'Ctrl+P', group: 'Page' },
    { id: 'cmd-open-inspector', label: 'Open Privacy Inspector', shortcut: 'F12', group: 'Privacy' },
    { id: 'cmd-open-passwords', label: 'Open Password Vault', shortcut: 'Ctrl+Shift+P', group: 'Privacy' },
    { id: 'cmd-open-bookmarks', label: 'Open Bookmarks Manager', shortcut: 'Ctrl+Shift+O', group: 'View' },
    { id: 'cmd-open-settings', label: 'Open Settings', shortcut: 'Ctrl+,', group: 'View' },
    { id: 'cmd-open-shortcuts', label: 'Keyboard Shortcuts', shortcut: 'F1', group: 'View' },
    { id: 'cmd-toggle-fullscreen', label: 'Toggle Fullscreen', shortcut: 'F11', group: 'View' },
    { id: 'cmd-clear-data', label: 'Delete Browsing Data…', shortcut: 'Ctrl+Shift+Del', group: 'Privacy' },
  ];
}

export function countFindMatches(text: string, query: string): number {
  const q = query.trim().toLowerCase();
  if (!q) return 0;
  const hay = text.toLowerCase();
  let count = 0;
  let pos = 0;
  while (pos <= hay.length) {
    const found = hay.indexOf(q, pos);
    if (found === -1) break;
    count += 1;
    pos = found + q.length;
  }
  return count;
}

export function createDefaultStore(): BrowserStore {
  return {
    bookmarks: [],
    readingList: [],
    history: [],
    pinnedSites: [],
    settings: {
      searchEngine: 'brave',
      theme: 'diynosk-crimson',
      accentColor: '#C81E45',
      tabLayout: 'topbar',
      homepage: NEWTAB_URL,
      adblockEnabled: true,
      customBlockedDomains: [],
      shieldsPausedHosts: [],
      stripTrackingParams: true,
      bookmarksBarVisible: true,
      fingerprintProtection: 'standard',
      httpsUpgrade: true,
      blockScripts: false,
      activeProfile: 'Default',
      startupBehavior: 'newtab',
      memorySaverEnabled: true,
      customProfiles: [],
      blockPrivateNetworks: false,
      proxyConfig: {
        mode: 'direct',
        host: '',
        port: 8080,
        failClosed: true,
        hasAuth: false,
      },
      siteRules: [],
      customSearchShortcuts: [],
      shieldsMode: 'standard',
      httpsUpgradeMode: 'standard',
      blockThirdPartyCookies: true,
      enabledFilterLists: [...ALL_FILTER_LIST_IDS],
      showHomeButton: true,
      extensionDeveloperMode: false,
      downloadAskWhereToSave: false,
      downloadShowBubble: true,
      downloadClearOnExit: false,
      downloadLocationLabel: 'Downloads',
      memorySaverKeepActiveHosts: [],
      preloadPages: true,
      fontSizePreset: 'medium',
      defaultZoomPercent: 100,
      preferredLanguage: 'en-US',
      spellCheckEnabled: true,
      reduceMotion: false,
      showDownloadsButton: false,
      showSplitButton: false,
      showPasswordsButton: false,
      showProfileButton: false,
      globalPrivacyControl: true,
      passwordAutofillEnabled: true,
      vaultAutoLockMinutes: 10,
      activeSpaceId: 'personal',
      sidebarCollapsed: false,
      memorySaverIdleMinutes: 15,
      cookieBannerAutoReject: true,
      webPanels: [...DEFAULT_WEB_PANELS],
      customShortcuts: {},
    },
    totalBlocked: 0,
    sitePermissions: [],
    extensions: [],
  };
}

export function cycleTabId(
  tabs: TabMeta[],
  activeTabId: string | null,
  direction: 1 | -1
): string | null {
  if (tabs.length === 0) return null;
  const ordered = sortTabsPinnedFirst(tabs);
  const idx = ordered.findIndex((t) => t.id === activeTabId);
  if (idx === -1) return ordered[0].id;
  const next = (idx + direction + ordered.length) % ordered.length;
  return ordered[next].id;
}

export interface PreviewPageContent {
  title: string;
  subtitle: string;
  host: string;
  trackersBlocked: string[];
  sections: { heading: string; body: string }[];
  quickLinks: { label: string; url: string }[];
}

export function getPreviewPageContent(rawUrl: string): PreviewPageContent {
  let host = rawUrl;
  let searchQuery = '';
  try {
    const parsed = new URL(rawUrl);
    host = parsed.hostname.replace(/^www\./, '');
    searchQuery = parsed.searchParams.get('q') ?? '';
  } catch {
    host = rawUrl;
  }

  if (searchQuery) {
    return {
      title: `Search results for "${searchQuery}"`,
      subtitle: `Private query preview routed via ${host}`,
      host,
      trackersBlocked: [],
      sections: [
        {
          heading: 'Diynosk Desktop Rendering',
          body: 'On Windows desktop, this search loads live inside an isolated WebView2 tab with zero access to browser IPC commands.',
        },
        {
          heading: 'Tracker & Query Protection',
          body: 'Advertising hosts are blocked before scripts execute, and tracking query parameters (UTM, fbclid, gclid) are stripped from navigation URLs.',
        },
        {
          heading: 'Anti-Fingerprinting Shield',
          body: 'Pre-parse initialization scripts normalize hardware signals and apply per-profile canvas noise before third-party scripts read them.',
        },
      ],
      quickLinks: [
        { label: 'Rust Docs', url: 'https://www.rust-lang.org/' },
        { label: 'Tauri v2', url: 'https://v2.tauri.app/' },
        { label: 'MDN Web Docs', url: 'https://developer.mozilla.org/' },
      ],
    };
  }

  if (host.includes('rust-lang')) {
    return {
      title: 'Rust Programming Language',
      subtitle: 'A language empowering everyone to build reliable and efficient software.',
      host,
      trackersBlocked: [],
      sections: [
        {
          heading: 'Performance',
          body: 'Rust is blazingly fast and memory-efficient with no runtime or garbage collector, powering Diynosk background state, URL validation, and domain filtering.',
        },
        {
          heading: 'Reliability',
          body: 'Rust’s ownership model guarantees memory-safety and thread-safety, eliminating whole classes of crashes before shipping.',
        },
      ],
      quickLinks: [
        { label: 'Browse Crates.io', url: 'https://crates.io/' },
        { label: 'Visit Tauri v2', url: 'https://v2.tauri.app/' },
      ],
    };
  }

  if (host.includes('tauri')) {
    return {
      title: 'Tauri v2 Documentation',
      subtitle: 'Build smaller, faster, and more secure desktop applications with WebView2 and Rust.',
      host,
      trackersBlocked: [],
      sections: [
        {
          heading: 'Multi-Webview Architecture',
          body: 'Diynosk mounts a trusted React shell for browser chrome and spawns unprivileged child WebView2 tabs per open site.',
        },
        {
          heading: 'Signed Auto-Updates',
          body: 'Updater checks verify Ed25519 minisign signatures before installing updates and relaunching.',
        },
      ],
      quickLinks: [
        { label: 'GitHub', url: 'https://github.com/' },
        { label: 'Rust Language', url: 'https://www.rust-lang.org/' },
      ],
    };
  }

  if (host.includes('github')) {
    return {
      title: 'GitHub',
      subtitle: 'Repositories, Actions CI/CD, and signed Windows releases for Diynosk Browser.',
      host,
      trackersBlocked: [],
      sections: [
        {
          heading: 'Release Pipeline',
          body: 'Trigger the Windows release workflow with a semantic version tag to compile NSIS (.exe), WiX (.msi), signatures, and updater metadata.',
        },
        {
          heading: 'Signing Key Security',
          body: 'Private signing keys stay exclusively inside repository secrets and are never committed to source control.',
        },
      ],
      quickLinks: [
        { label: 'Tauri v2 Docs', url: 'https://v2.tauri.app/' },
        { label: 'Crates.io', url: 'https://crates.io/' },
      ],
    };
  }

  return {
    title: host,
    subtitle: 'Interactive web preview — live website rendering runs inside Windows WebView2.',
    host,
    trackersBlocked: [],
    sections: [
      {
        heading: 'Native Windows Rendering',
        body: 'Live web pages render directly inside an isolated WebView2 tab with zero access to browser IPC commands.',
      },
      {
        heading: 'Protocol & Privacy Guard',
        body: 'Navigation enforces an http/https allowlist, upgrades eligible HTTP links to HTTPS, strips tracking query parameters, and checks tracker blocklists before loading.',
      },
    ],
    quickLinks: [
      { label: 'Rust Language', url: 'https://www.rust-lang.org/' },
      { label: 'Tauri v2 Docs', url: 'https://v2.tauri.app/' },
      { label: 'GitHub', url: 'https://github.com/' },
    ],
  };
}
