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
  SavedSession,
  SearchEngineId,
  BrowserSettings,
  SearchShortcut,
  SitePermissionRule,
  SiteRule,
  TabGroup,
  TabGroupColor,
  TabMeta,
  WebPanelItem,
} from '../types/browser';
import { ALL_FILTER_LIST_IDS, matchesDomain, normalizeHost } from './adblock';
import { evaluateCalculator } from './calculator';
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
export const SAVED_SESSIONS_KEY = 'dwok_saved_sessions_v1';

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

const LEGACY_SEED_BOOKMARK_IDS = new Set([
  'bm-rust',
  'bm-tauri',
  'bm-mdn',
  'bm-github',
  'bm-youtube',
]);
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

export function closeTabsToLeft(tabs: TabMeta[], pivotTabId: string): TabMeta[] {
  const ordered = sortTabsPinnedFirst(tabs);
  const idx = ordered.findIndex((t) => t.id === pivotTabId);
  if (idx === -1) return tabs;
  return ordered.filter((t, i) => i >= idx || t.isPinned);
}

export function sortTabsByDomain(tabs: TabMeta[]): TabMeta[] {
  const pinned = tabs.filter((t) => t.isPinned);
  const unpinned = tabs.filter((t) => !t.isPinned).sort((a, b) => {
    if (a.isInternal !== b.isInternal) return a.isInternal ? 1 : -1;
    const hostA = a.isInternal ? '' : getDisplayHost(a.url).toLowerCase();
    const hostB = b.isInternal ? '' : getDisplayHost(b.url).toLowerCase();
    if (hostA !== hostB) return hostA.localeCompare(hostB);
    return (a.title || '').localeCompare(b.title || '');
  });
  return [...pinned, ...unpinned];
}

export function formatMarkdownLink(
  title: string,
  url: string,
  cleanUrlFn: (raw: string) => string
): string {
  const cleanedUrl = cleanUrlFn(url);
  const rawTitle = (title || getDisplayHost(cleanedUrl) || cleanedUrl).trim();
  const safeTitle = rawTitle.replace(/\[/g, '\\[').replace(/\]/g, '\\]');
  return `[${safeTitle}](${cleanedUrl})`;
}

export function collectUniqueBookmarkableTabs(
  tabs: TabMeta[],
  existingBookmarks: Bookmark[],
  cleanUrlFn: (raw: string) => string
): Array<{ title: string; url: string }> {
  const seen = new Set(
    existingBookmarks.map((b) => cleanUrlFn(b.url).trim().replace(/\/+$/, '').toLowerCase())
  );
  const result: Array<{ title: string; url: string }> = [];
  for (const tab of tabs) {
    if (tab.isInternal || tab.isPrivate || !/^https?:\/\//i.test(tab.url)) continue;
    const cleaned = cleanUrlFn(tab.url);
    const key = cleaned.trim().replace(/\/+$/, '').toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    result.push({
      title: (tab.title || getDisplayHost(cleaned)).trim() || cleaned,
      url: cleaned,
    });
  }
  return result;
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

  // Inline safe calculator suggestion (no eval/Function)
  const calc = evaluateCalculator(rawQuery);
  if (calc) {
    results.push({
      id: `sug-calc-${calc.formatted}`,
      kind: 'calc',
      title: `= ${calc.formatted}`,
      subtitle: `${calc.expression} · Enter to copy`,
      url: calc.formatted,
    });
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

export interface FindMatchOptions {
  matchCase?: boolean;
  wholeWord?: boolean;
}

export function countFindMatches(
  text: string,
  query: string,
  options: FindMatchOptions = {}
): number {
  const rawQuery = query.trim();
  if (!rawQuery) return 0;
  const escaped = rawQuery.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = options.wholeWord ? `\\b${escaped}\\b` : escaped;
  const flags = options.matchCase ? 'g' : 'gi';
  const regex = new RegExp(pattern, flags);
  const matches = text.match(regex);
  return matches ? matches.length : 0;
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
      startupBehavior: 'restore',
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
      closeWindowOnLastTab: true,
      forgetfulBrowsing: false,
      forgetfulHosts: [],
      deAmpEnabled: true,
      speedreaderAutoEnabled: false,
      speedreaderExcludedHosts: [],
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

export interface SanitizedSession {
  tabs: TabMeta[];
  activeTabId: string | null;
  groups: TabGroup[];
  activeSpaceId: string | null;
}

/**
 * Validates and cleans a persisted tab session so malformed URLs, private tabs,
 * duplicate IDs, or dangling group/active references can never break startup.
 */
export function sanitizeRestoredSession(raw: unknown): SanitizedSession | null {
  if (!raw || typeof raw !== 'object') return null;
  const candidate = raw as {
    tabs?: unknown;
    activeTabId?: unknown;
    groups?: unknown;
    activeSpaceId?: unknown;
  };
  if (!Array.isArray(candidate.tabs) || candidate.tabs.length === 0) return null;

  const seenGroupIds = new Set<string>();
  const validGroups: TabGroup[] = [];
  if (Array.isArray(candidate.groups)) {
    for (const g of candidate.groups) {
      if (
        !g ||
        typeof g !== 'object' ||
        typeof (g as TabGroup).id !== 'string' ||
        typeof (g as TabGroup).name !== 'string'
      ) {
        continue;
      }
      const grp = g as TabGroup;
      if (!grp.id.trim() || seenGroupIds.has(grp.id)) continue;
      seenGroupIds.add(grp.id);
      validGroups.push(grp);
    }
  }
  const groupIds = seenGroupIds;

  const seenIds = new Set<string>();
  const tabs: TabMeta[] = [];
  for (const item of candidate.tabs) {
    if (!item || typeof item !== 'object') continue;
    const t = item as Partial<TabMeta>;
    if (t.isPrivate) continue;
    if (typeof t.id !== 'string' || !t.id.trim() || seenIds.has(t.id)) continue;
    const url = typeof t.url === 'string' && t.url.trim() ? t.url.trim() : NEWTAB_URL;
    const isInternal = url === NEWTAB_URL;
    if (!isInternal && !/^https?:\/\//i.test(url)) continue;
    seenIds.add(t.id);
    const spaceId = sanitizeSpaceId(t.spaceId);
    tabs.push({
      id: t.id,
      webviewLabel:
        typeof t.webviewLabel === 'string' && t.webviewLabel ? t.webviewLabel : t.id,
      title:
        typeof t.title === 'string' && t.title.trim()
          ? t.title
          : isInternal
            ? 'New Tab'
            : url,
      url,
      favicon: typeof t.favicon === 'string' ? t.favicon : null,
      isLoading: false,
      isInternal,
      blockedCount:
        typeof t.blockedCount === 'number' && Number.isFinite(t.blockedCount)
          ? Math.max(0, t.blockedCount)
          : 0,
      isPinned: Boolean(t.isPinned),
      isMuted: Boolean(t.isMuted),
      isPrivate: false,
      zoomLevel: clampZoom(typeof t.zoomLevel === 'number' ? t.zoomLevel : 1),
      groupId:
        typeof t.groupId === 'string' && groupIds.has(t.groupId) ? t.groupId : null,
      isSleeping: Boolean(t.isSleeping),
      spaceId,
    });
  }

  if (tabs.length === 0) return null;
  const activeId =
    typeof candidate.activeTabId === 'string' && seenIds.has(candidate.activeTabId)
      ? candidate.activeTabId
      : tabs[0].id;
  const activeSpaceId =
    typeof candidate.activeSpaceId === 'string' && candidate.activeSpaceId.trim()
      ? sanitizeSpaceId(candidate.activeSpaceId)
      : null;

  return { tabs, activeTabId: activeId, groups: validGroups, activeSpaceId };
}

/**
 * Adds or removes a normalized hostname from a site list (e.g. Forgetful Browsing
 * or Speedreader exclusions) without duplicates.
 */
export function toggleHostInList(list: string[] | undefined, rawHost: string): string[] {
  const clean = normalizeHost(rawHost);
  const current = (list ?? []).map((h) => normalizeHost(h)).filter(Boolean);
  if (!clean) return Array.from(new Set(current));
  if (current.includes(clean)) {
    return current.filter((h) => h !== clean);
  }
  return Array.from(new Set([...current, clean]));
}

/**
 * Estimates reading time in minutes (minimum 1 min) from body text.
 */
export function estimateReadingMinutes(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}

/**
 * Returns IDs of duplicate non-internal, non-private tabs while keeping
 * pinned tabs, the active tab, and the earliest tab for each URL.
 */
export function findDuplicateTabIds(
  tabs: TabMeta[],
  activeTabId?: string | null
): string[] {
  const scored = [...tabs]
    .map((tab, index) => ({ tab, index }))
    .filter(({ tab }) => !tab.isInternal && !tab.isPrivate)
    .sort((a, b) => {
      if (a.tab.isPinned !== b.tab.isPinned) return a.tab.isPinned ? -1 : 1;
      const aActive = a.tab.id === activeTabId;
      const bActive = b.tab.id === activeTabId;
      if (aActive !== bActive) return aActive ? -1 : 1;
      return a.index - b.index;
    });

  const seen = new Set<string>();
  const duplicates: string[] = [];
  for (const { tab } of scored) {
    const key = tab.url.trim().replace(/\/+$/, '').toLowerCase();
    if (seen.has(key)) {
      if (!tab.isPinned && tab.id !== activeTabId) {
        duplicates.push(tab.id);
      }
    } else {
      seen.add(key);
    }
  }
  return duplicates;
}

/**
 * Formats deduplicated, non-internal open tab URLs into a newline-separated list.
 */
export function formatAllTabUrls(
  tabs: TabMeta[],
  cleanUrlFn: (url: string) => string
): string {
  const seen = new Set<string>();
  const lines: string[] = [];
  for (const tab of tabs) {
    if (tab.isInternal || tab.isPrivate) continue;
    const cleaned = cleanUrlFn(tab.url);
    if (!cleaned || seen.has(cleaned)) continue;
    seen.add(cleaned);
    lines.push(cleaned);
  }
  return lines.join('\n');
}

/**
 * Loads saved named tab sessions cleanly from raw parsed JSON.
 */
export function sanitizeSavedSessions(raw: unknown): SavedSession[] {
  if (!Array.isArray(raw)) return [];
  const out: SavedSession[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Partial<SavedSession>;
    if (typeof rec.id !== 'string' || typeof rec.name !== 'string' || !rec.name.trim()) continue;
    if (!Array.isArray(rec.tabs)) continue;
    const validTabs = rec.tabs
      .filter(
        (t): t is { title: string; url: string; spaceId?: string } =>
          Boolean(t) &&
          typeof t === 'object' &&
          typeof t.url === 'string' &&
          /^https?:\/\//i.test(t.url)
      )
      .map((t) => ({
        title: typeof t.title === 'string' && t.title.trim() ? t.title : t.url,
        url: t.url.trim(),
        spaceId: t.spaceId ? sanitizeSpaceId(t.spaceId) : undefined,
      }));
    if (validTabs.length === 0) continue;
    out.push({
      id: rec.id,
      name: rec.name.trim().slice(0, 60),
      createdAt:
        typeof rec.createdAt === 'number' && Number.isFinite(rec.createdAt)
          ? rec.createdAt
          : Date.now(),
      tabs: validTabs,
    });
  }
  return out;
}

/**
 * Builds a portable, secret-free JSON backup of Dwok preferences and bookmarks.
 * Never includes vault passwords, OAuth tokens, or private session history.
 */
export function buildSettingsBackupPayload(store: BrowserStore) {
  return {
    app: 'dwok-browser',
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    settings: { ...store.settings },
    bookmarks: store.bookmarks,
    pinnedSites: store.pinnedSites,
  };
}

/**
 * Validates an imported settings backup payload and extracts safe preference fields.
 */
export function sanitizeSettingsBackup(
  raw: unknown
): { settings?: Partial<BrowserSettings>; bookmarks?: Bookmark[] } | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (obj.app !== 'dwok-browser' || !obj.settings || typeof obj.settings !== 'object') {
    return null;
  }
  const s = obj.settings as Partial<BrowserSettings>;
  const safeSettings: Partial<BrowserSettings> = {};
  if (typeof s.searchEngine === 'string') safeSettings.searchEngine = s.searchEngine;
  if (typeof s.theme === 'string') safeSettings.theme = s.theme;
  if (typeof s.accentColor === 'string' && /^#[0-9a-f]{3,8}$/i.test(s.accentColor)) {
    safeSettings.accentColor = s.accentColor;
  }
  if (s.tabLayout === 'topbar' || s.tabLayout === 'sidebar') safeSettings.tabLayout = s.tabLayout;
  if (typeof s.bookmarksBarVisible === 'boolean') safeSettings.bookmarksBarVisible = s.bookmarksBarVisible;
  if (typeof s.adblockEnabled === 'boolean') safeSettings.adblockEnabled = s.adblockEnabled;
  if (typeof s.httpsUpgrade === 'boolean') safeSettings.httpsUpgrade = s.httpsUpgrade;
  if (typeof s.stripTrackingParams === 'boolean') safeSettings.stripTrackingParams = s.stripTrackingParams;
  if (typeof s.deAmpEnabled === 'boolean') safeSettings.deAmpEnabled = s.deAmpEnabled;
  if (typeof s.forgetfulBrowsing === 'boolean') safeSettings.forgetfulBrowsing = s.forgetfulBrowsing;
  if (typeof s.speedreaderAutoEnabled === 'boolean') safeSettings.speedreaderAutoEnabled = s.speedreaderAutoEnabled;
  if (typeof s.closeWindowOnLastTab === 'boolean') safeSettings.closeWindowOnLastTab = s.closeWindowOnLastTab;
  if (s.startupBehavior === 'newtab' || s.startupBehavior === 'restore' || s.startupBehavior === 'homepage') {
    safeSettings.startupBehavior = s.startupBehavior;
  }
  if (Array.isArray(s.customBlockedDomains)) {
    safeSettings.customBlockedDomains = s.customBlockedDomains.filter((d): d is string => typeof d === 'string').slice(0, 500);
  }
  if (Array.isArray(s.forgetfulHosts)) {
    safeSettings.forgetfulHosts = s.forgetfulHosts.filter((d): d is string => typeof d === 'string').slice(0, 200);
  }
  if (Array.isArray(s.speedreaderExcludedHosts)) {
    safeSettings.speedreaderExcludedHosts = s.speedreaderExcludedHosts.filter((d): d is string => typeof d === 'string').slice(0, 200);
  }

  let safeBookmarks: Bookmark[] | undefined;
  if (Array.isArray(obj.bookmarks)) {
    safeBookmarks = obj.bookmarks
      .filter(
        (b): b is Bookmark =>
          Boolean(b) &&
          typeof b === 'object' &&
          typeof (b as Bookmark).id === 'string' &&
          typeof (b as Bookmark).title === 'string' &&
          typeof (b as Bookmark).url === 'string' &&
          /^https?:\/\//i.test((b as Bookmark).url)
      )
      .slice(0, 2000);
  }

  return { settings: safeSettings, bookmarks: safeBookmarks };
}

