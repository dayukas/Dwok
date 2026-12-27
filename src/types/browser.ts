export const NEWTAB_URL = 'diynosk://newtab';

export type SearchEngineId = 'duckduckgo' | 'google' | 'brave' | 'kagi';
export type BrowserTheme = 'obsidian' | 'pure-black';
export type TabLayoutMode = 'sidebar' | 'topbar';
export type DrawerTab = 'bookmarks' | 'history' | 'downloads' | 'settings' | null;

export interface TabMeta {
  id: string;
  webviewLabel: string;
  title: string;
  url: string;
  favicon: string | null;
  isLoading: boolean;
  isInternal: boolean;
  blockedCount: number;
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
}

export interface BrowserStore {
  bookmarks: Bookmark[];
  history: HistoryEntry[];
  pinnedSites: PinnedSite[];
  settings: BrowserSettings;
  totalBlocked: number;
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
  | 'close-tab'
  | 'focus-omnibox'
  | 'reload'
  | 'toggle-sidebar'
  | 'toggle-history'
  | 'toggle-bookmark'
  | 'next-tab'
  | 'prev-tab';

export interface BootstrapPayload {
  version: string;
  tabs: TabMeta[];
  activeTabId: string | null;
  store: BrowserStore;
  downloads: DownloadItem[];
}

export interface UpdateCheckState {
  status: 'idle' | 'checking' | 'up-to-date' | 'available' | 'installing' | 'error';
  latestVersion?: string;
  notes?: string;
  message?: string;
}
