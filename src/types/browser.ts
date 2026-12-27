export const NEWTAB_URL = 'diynosk://newtab';

export type SearchEngineId = 'duckduckgo' | 'google' | 'brave' | 'kagi';
export type BrowserTheme = 'chrome-dark' | 'obsidian' | 'pure-black' | 'light';
export type TabLayoutMode = 'topbar' | 'sidebar';
export type FingerprintMode = 'off' | 'standard' | 'strict';
export type PermissionDecision = 'deny' | 'ask' | 'allow';
export type DrawerTab =
  | 'bookmarks'
  | 'history'
  | 'downloads'
  | 'devtools'
  | 'shortcuts'
  | 'settings'
  | null;

export interface TabMeta {
  id: string;
  webviewLabel: string;
  title: string;
  url: string;
  favicon: string | null;
  isLoading: boolean;
  isInternal: boolean;
  blockedCount: number;
  isPinned: boolean;
  isMuted: boolean;
  isPrivate: boolean;
  zoomLevel: number;
}

export interface ClosedTabEntry {
  title: string;
  url: string;
  isPrivate: boolean;
  closedAt: number;
}

export interface BlockedRequestLog {
  id: string;
  tabId: string;
  domain: string;
  resourceType: string;
  timestamp: number;
}

export interface SitePermissionRule {
  origin: string;
  camera: PermissionDecision;
  microphone: PermissionDecision;
  location: PermissionDecision;
  notifications: PermissionDecision;
}

export interface Bookmark {
  id: string;
  title: string;
  url: string;
  createdAt: number;
}

export interface HistoryEntry {
  id: string;
  title: string;
  url: string;
  visitedAt: number;
}

export interface PinnedSite {
  id: string;
  title: string;
  url: string;
  accent: string;
}

export interface DownloadItem {
  id: string;
  fileName: string;
  url: string;
  path: string | null;
  status: 'downloading' | 'completed' | 'failed';
  startedAt: number;
}

export interface BrowserSettings {
  searchEngine: SearchEngineId;
  theme: BrowserTheme;
  accentColor: string;
  tabLayout: TabLayoutMode;
  homepage: string;
  adblockEnabled: boolean;
  customBlockedDomains: string[];
  bookmarksBarVisible: boolean;
  fingerprintProtection: FingerprintMode;
  httpsUpgrade: boolean;
  blockScripts: boolean;
  activeProfile: string;
}

export interface BrowserStore {
  bookmarks: Bookmark[];
  history: HistoryEntry[];
  pinnedSites: PinnedSite[];
  settings: BrowserSettings;
  totalBlocked: number;
  sitePermissions: SitePermissionRule[];
}

export interface ContentBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ButtonRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type ShortcutAction =
  | 'new-tab'
  | 'new-private-tab'
  | 'restore-tab'
  | 'close-tab'
  | 'focus-omnibox'
  | 'reload'
  | 'toggle-sidebar'
  | 'toggle-bookmarks-bar'
  | 'toggle-history'
  | 'toggle-bookmark'
  | 'tab-search'
  | 'find-in-page'
  | 'zoom-in'
  | 'zoom-out'
  | 'zoom-reset'
  | 'toggle-split'
  | 'toggle-devtools'
  | 'next-tab'
  | 'prev-tab';

export interface BootstrapPayload {
  version: string;
  tabs: TabMeta[];
  activeTabId: string | null;
  store: BrowserStore;
  downloads: DownloadItem[];
  recentlyClosed: ClosedTabEntry[];
  blockedLogs: BlockedRequestLog[];
}

export interface UpdateCheckState {
  status: 'idle' | 'checking' | 'up-to-date' | 'available' | 'installing' | 'error';
  latestVersion?: string;
  notes?: string;
  message?: string;
}
