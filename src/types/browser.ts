export const NEWTAB_URL = 'diynosk://newtab';

export type SearchEngineId = 'duckduckgo' | 'google' | 'brave' | 'kagi';
export type BrowserTheme =
  | 'diynosk-crimson'
  | 'chrome-dark'
  | 'obsidian'
  | 'pure-black'
  | 'light';
export type TabLayoutMode = 'topbar' | 'sidebar';
export type FingerprintMode = 'off' | 'standard' | 'strict';
export type PermissionDecision = 'deny' | 'ask' | 'allow';
export type SitePermissionKind =
  | 'camera'
  | 'microphone'
  | 'location'
  | 'notifications'
  | 'clipboard'
  | 'screen';
export type PermissionRememberMode = 'session' | 'always' | 'once';
export type StartupBehavior = 'newtab' | 'restore' | 'homepage';
export type ClearTimeRange = 'hour' | 'day' | 'week' | 'all';
export type ReaderTheme = 'auto' | 'dark' | 'sepia' | 'light';
export type ReaderFont = 'serif' | 'sans';
export type ProxyMode = 'direct' | 'system' | 'http' | 'socks5';
export type PageExportFormat = 'markdown' | 'text' | 'links';
export type ShieldsMode = 'disabled' | 'standard' | 'aggressive';
export type HttpsUpgradeMode = 'off' | 'standard' | 'strict';
export type FilterListId =
  | 'easylist-ads'
  | 'easyprivacy-trackers'
  | 'social-trackers'
  | 'annoyances-cookies'
  | 'cryptomining-block'
  | 'regional-telemetry';
export type SettingsSection =
  | 'appearance'
  | 'shields'
  | 'extensions'
  | 'bookmarks'
  | 'search'
  | 'privacy'
  | 'passwords'
  | 'performance'
  | 'downloads'
  | 'accessibility'
  | 'shortcuts'
  | 'profiles'
  | 'about';

export type BrowserFontSize = 'small' | 'medium' | 'large' | 'x-large';

export type TabGroupColor = 'blue' | 'rust' | 'mint' | 'amber' | 'violet' | 'rose';

export type DrawerTab =
  | 'bookmarks'
  | 'reading-list'
  | 'history'
  | 'downloads'
  | 'devtools'
  | 'shortcuts'
  | 'settings'
  | null;

export interface TabGroup {
  id: string;
  name: string;
  color: TabGroupColor;
  collapsed: boolean;
}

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
  groupId?: string | null;
  isSleeping?: boolean;
  spaceId?: string;
}

export interface BrowserSpace {
  id: string;
  name: string;
  color: string;
  description?: string;
}

export interface WebPanelItem {
  id: string;
  title: string;
  url: string;
  kind: 'notes' | 'url';
}

export interface ClosedTabEntry {
  title: string;
  url: string;
  isPrivate: boolean;
  closedAt: number;
}

export interface SavedSession {
  id: string;
  name: string;
  createdAt: number;
  tabs: Array<{
    title: string;
    url: string;
    spaceId?: string;
  }>;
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
  clipboard?: PermissionDecision;
  screen?: PermissionDecision;
}

export interface PermissionRequestEvent {
  id: string;
  tabId: string;
  origin: string;
  kind: SitePermissionKind;
}

export interface SiteRule {
  host: string;
  shieldsEnabled: boolean;
  blockScripts: boolean;
  fingerprintMode: FingerprintMode;
  httpsUpgrade: boolean;
  defaultZoom?: number;
}

export interface SearchShortcut {
  id: string;
  keyword: string;
  label: string;
  templateUrl: string;
}

export interface ProxyConfig {
  mode: ProxyMode;
  host: string;
  port: number;
  failClosed: boolean;
  hasAuth?: boolean;
  username?: string;
}

export interface CommandAction {
  id: string;
  label: string;
  shortcut?: string;
  group: 'Tabs' | 'Page' | 'Privacy' | 'View';
}

export interface Bookmark {
  id: string;
  title: string;
  url: string;
  createdAt: number;
  folder?: string;
}

export interface ReadingListItem {
  id: string;
  title: string;
  url: string;
  addedAt: number;
  isRead: boolean;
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

export type DownloadStatus =
  | 'downloading'
  | 'paused'
  | 'completed'
  | 'failed'
  | 'canceled';

export interface DownloadItem {
  id: string;
  fileName: string;
  url: string;
  path: string | null;
  status: DownloadStatus;
  startedAt: number;
  completedAt?: number;
  totalBytes?: number;
  receivedBytes?: number;
  speedBytesPerSec?: number;
  mimeType?: string;
  sourceLabel?: string;
  error?: string;
}

export interface BrowserProfile {
  id: string;
  label: string;
  note: string;
  fingerprintMode: FingerprintMode;
  fingerprintSeed: number;
  platformHint: 'Windows' | 'macOS' | 'Linux';
  blockScripts?: boolean;
}

export interface ReaderPrefs {
  theme: ReaderTheme;
  font: ReaderFont;
  fontSize: number; // 14..24 px
}

export type ExtensionSource = 'builtin' | 'unpacked' | 'webstore';

export interface BrowserExtensionItem {
  id: string;
  name: string;
  version: string;
  description: string;
  manifestVersion: 2 | 3;
  enabled: boolean;
  pinned: boolean;
  source: ExtensionSource;
  permissions: string[];
  hostPermissions: string[];
  installPath?: string;
  storeId?: string;
  storeUrl?: string;
  accent: string;
  effectKey?: 'dark-reader' | 'cookie-reject' | 'clean-reader' | 'json-view';
}

export type AppearanceFontId = 'sans' | 'system' | 'display' | 'serif' | 'mono';
export type AppearanceRadiusId = 'sharp' | 'compact' | 'default' | 'rounded' | 'pill';
export type AppearanceDensityId = 'compact' | 'comfortable' | 'spacious';
export type AppearanceTabShapeId = 'rounded' | 'classic' | 'flat';
export type AppearanceOmniboxStyleId = 'pill' | 'rounded' | 'flat' | 'underline';
export type NtpBackgroundMode = 'theme' | 'glow' | 'gradient' | 'solid' | 'image';

export interface ThemePalette {
  scheme: 'dark' | 'light';
  frame: string;
  toolbar: string;
  bg: string;
  surface: string;
  surfaceElevated: string;
  omnibox: string;
  border: string;
  text: string;
  muted: string;
  accent: string;
}

export interface CustomThemePreset {
  id: string;
  name: string;
  tagline: string;
  category?: 'site' | 'palette' | 'user';
  palette: ThemePalette;
  fontFamily?: AppearanceFontId;
  radiusScale?: AppearanceRadiusId;
  omniboxStyle?: AppearanceOmniboxStyleId;
  tabShape?: AppearanceTabShapeId;
  ntpGradientFrom?: string;
  ntpGradientTo?: string;
}

export type AppearanceTabWidthId = 'compact' | 'standard' | 'wide' | 'fill';
export type AppearanceBorderWeightId = 'none' | 'subtle' | 'standard' | 'crisp';
export type AppearanceLetterSpacingId = 'tight' | 'normal' | 'relaxed';
export type NtpClockFontId = 'display' | 'sans' | 'mono' | 'serif';
export type NtpClockSizeId = 'small' | 'medium' | 'large';
export type NtpSearchWidthId = 'compact' | 'standard' | 'wide';

export interface NtpAppearanceConfig {
  showClock: boolean;
  clock24h: boolean;
  clockFont?: NtpClockFontId;
  clockSize?: NtpClockSizeId;
  showDate: boolean;
  showBranding: boolean;
  showShortcuts: boolean;
  showTopStats: boolean;
  greeting?: string;
  searchBarWidth?: NtpSearchWidthId;
  backgroundMode: NtpBackgroundMode;
  backgroundColor?: string;
  gradientFrom?: string;
  gradientTo?: string;
  gradientAngle?: number;
  imageUrl?: string;
  imageDim?: number;
  imageBlur?: number;
}

export interface AppearanceConfig {
  activePresetId?: string | null;
  customPalette?: Partial<ThemePalette> | null;
  fontFamily?: AppearanceFontId;
  uiScale?: number; // 85..125 percent
  letterSpacing?: AppearanceLetterSpacingId;
  radiusScale?: AppearanceRadiusId;
  toolbarDensity?: AppearanceDensityId;
  tabShape?: AppearanceTabShapeId;
  tabWidth?: AppearanceTabWidthId;
  sidebarWidth?: number; // 190..300 px
  borderWeight?: AppearanceBorderWeightId;
  glassMode?: boolean;
  omniboxStyle?: AppearanceOmniboxStyleId;
  customCss?: string;
  ntp?: NtpAppearanceConfig;
}

export interface BrowserSettings {
  searchEngine: SearchEngineId;
  theme: BrowserTheme;
  accentColor: string;
  tabLayout: TabLayoutMode;
  homepage: string;
  adblockEnabled: boolean;
  customBlockedDomains: string[];
  shieldsPausedHosts?: string[];
  stripTrackingParams?: boolean;
  bookmarksBarVisible: boolean;
  fingerprintProtection: FingerprintMode;
  httpsUpgrade: boolean;
  blockScripts: boolean;
  activeProfile: string;
  startupBehavior?: StartupBehavior;
  memorySaverEnabled?: boolean;
  customProfiles?: BrowserProfile[];
  blockPrivateNetworks?: boolean;
  proxyConfig?: ProxyConfig;
  siteRules?: SiteRule[];
  customSearchShortcuts?: SearchShortcut[];
  shieldsMode?: ShieldsMode;
  httpsUpgradeMode?: HttpsUpgradeMode;
  blockThirdPartyCookies?: boolean;
  enabledFilterLists?: FilterListId[];
  showHomeButton?: boolean;
  extensionDeveloperMode?: boolean;
  downloadAskWhereToSave?: boolean;
  downloadShowBubble?: boolean;
  downloadClearOnExit?: boolean;
  downloadLocationLabel?: string;
  memorySaverKeepActiveHosts?: string[];
  preloadPages?: boolean;
  fontSizePreset?: BrowserFontSize;
  defaultZoomPercent?: number;
  preferredLanguage?: string;
  spellCheckEnabled?: boolean;
  reduceMotion?: boolean;
  showDownloadsButton?: boolean;
  showSplitButton?: boolean;
  showPasswordsButton?: boolean;
  showProfileButton?: boolean;
  globalPrivacyControl?: boolean;
  passwordAutofillEnabled?: boolean;
  vaultAutoLockMinutes?: number;
  activeSpaceId?: string;
  sidebarCollapsed?: boolean;
  memorySaverIdleMinutes?: number;
  cookieBannerAutoReject?: boolean;
  webPanels?: WebPanelItem[];
  customShortcuts?: Partial<Record<ShortcutAction, string>>;
  appearance?: AppearanceConfig;
  customThemes?: CustomThemePreset[];
  closeWindowOnLastTab?: boolean;
  forgetfulBrowsing?: boolean;
  forgetfulHosts?: string[];
  deAmpEnabled?: boolean;
  speedreaderAutoEnabled?: boolean;
  speedreaderExcludedHosts?: string[];
}

export interface BrowserStore {
  bookmarks: Bookmark[];
  readingList?: ReadingListItem[];
  history: HistoryEntry[];
  pinnedSites: PinnedSite[];
  settings: BrowserSettings;
  totalBlocked: number;
  sitePermissions: SitePermissionRule[];
  extensions?: BrowserExtensionItem[];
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
  | 'go-back'
  | 'go-forward'
  | 'toggle-sidebar'
  | 'toggle-bookmarks-bar'
  | 'toggle-history'
  | 'toggle-downloads'
  | 'toggle-bookmark'
  | 'bookmark-all'
  | 'tab-search'
  | 'find-in-page'
  | 'clear-data'
  | 'zoom-in'
  | 'zoom-out'
  | 'zoom-reset'
  | 'toggle-split'
  | 'toggle-devtools'
  | 'next-tab'
  | 'prev-tab'
  | 'print-page'
  | 'copy-clean-url'
  | 'open-settings'
  | 'open-extensions'
  | 'open-homepage'
  | 'hard-reload'
  | 'open-bookmarks'
  | 'open-passwords'
  | 'save-page'
  | 'toggle-fullscreen'
  | 'open-shortcuts'
  | 'open-profile'
  | 'open-menu'
  | 'toggle-panel';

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

export interface OmniboxSuggestion {
  id: string;
  kind: 'tab' | 'bookmark' | 'history' | 'url' | 'search' | 'bang' | 'calc';
  title: string;
  subtitle: string;
  url: string;
  tabId?: string;
}
