import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { WifiOff } from 'lucide-react';
import {
  BlockedRequestLog,
  BrowserExtensionItem,
  BrowserSettings,
  BrowserStore,
  ButtonRect,
  ClosedTabEntry,
  ContentBounds,
  DownloadItem,
  DrawerTab,
  NEWTAB_URL,
  PageExportFormat,
  ReaderPrefs,
  SavedSession,
  SettingsSection,
  ShortcutAction,
  SitePermissionRule,
  SiteRule,
  TabGroup,
  TabGroupColor,
  TabMeta,
  UpdateCheckState,
  WebPanelItem,
} from '../../types/browser';
import {
  checkForAppUpdates,
  desktopBridge,
  installPendingUpdate,
  isTauriRuntime,
} from '../../lib/browserBridge';
import {
  fetchGmailInboxSnapshot,
  formatGoogleAuthError,
  getGoogleAccessToken,
  GmailInboxSnapshot,
  initGoogleAuth,
  signInWithGoogleAccount,
  signOutGoogleAccount,
} from '../../lib/googleAuth';
import {
  evaluateUrlShields,
  isHostPaused,
  normalizeHost,
} from '../../utils/adblock';
import {
  exportBookmarksToJson,
  exportBookmarksToNetscapeHtml,
  parseImportedBookmarks,
} from '../../utils/bookmarksCodec';
import {
  APP_VERSION,
  buildSettingsBackupPayload,
  clampZoom,
  closeOtherTabs,
  closeTabsToLeft,
  closeTabsToRight,
  collectUniqueBookmarkableTabs,
  countFindMatches,
  createDefaultStore,
  cycleTabId,
  DEFAULT_SPACES,
  DEFAULT_WEB_PANELS,
  filterCutoffForTimeRange,
  findDuplicateTabIds,
  formatAllTabUrls,
  formatMarkdownLink,
  getPreviewPageContent,
  LEGACY_SEED_CLEAN_KEY,
  reorderBookmarks,
  reorderTabs,
  resolveSiteRule,
  sanitizeRestoredSession,
  sanitizeSavedSessions,
  sanitizeSettingsBackup,
  sanitizeSpaceId,
  SAVED_SESSIONS_KEY,
  sortTabsByDomain,
  sortTabsPinnedFirst,
  stepZoom,
  stripLegacySeedData,
  toggleHostInList,
  WEB_PREVIEW_SESSION_KEY,
  WEB_PREVIEW_STORAGE_KEY,
} from '../../utils/browserState';
import {
  createWebStoreExtensionItem,
  extractChromeExtensionId,
  FeaturedChromeExtension,
} from '../../utils/chromeStore';
import {
  advanceDownloadTick,
  cancelDownloadById,
  clearCompletedDownloads,
  createTrackedDownload,
  loadPreviewDownloads,
  pauseDownloadById,
  resumeDownloadById,
  retryDownloadById,
  WEB_PREVIEW_DOWNLOADS_KEY,
} from '../../utils/downloads';
import {
  removeExtensionById,
  toggleExtensionById,
  toggleExtensionPinById,
} from '../../utils/extensions';
import {
  exportHistoryToCsv,
  exportHistoryToJson,
  exportPageContent,
} from '../../utils/pageExtractor';
import {
  findVaultEntriesForUrl,
  purgeLegacyVaultStorage,
  VaultEntryInput,
  VaultEntryMetadata,
  VaultStatus,
} from '../../utils/passwordVault';
import {
  deAmpUrl,
  formatOmniboxDisplay,
  getCleanUrl,
  getDisplayHost,
  isLikelyArticleUrl,
  isPrivateOrMetadataHost,
  resolveOmniboxInput,
  resolveSearchBang,
  stripTrackingParams,
} from '../../utils/url';
import { findShortcutActionForEvent } from '../../utils/shortcuts';
import { applyAppearanceToDocument } from '../../utils/themes';
import { BookmarkBarMenuState } from './BookmarkEditorPopover';
import { BrowserDrawer } from './BrowserDrawer';
import { ClearDataModal, ClearDataPayload } from './ClearDataModal';
import { DwokLogo } from './DiynoskLogo';
import { DownloadsView } from './DownloadsView';
import { FindInPageBar } from './FindInPageBar';
import { ActivePopover, OmniboxBar, PopoverAnchor } from './OmniboxBar';
import { OmniboxPopovers } from './OmniboxPopovers';
import { PeekOverlay } from './PeekOverlay';
import { QrCodeModal } from './QrCodeModal';
import { SessionsModal } from './SessionsModal';
import { SettingsView } from './SettingsView';
import { TabContextMenu, TabContextMenuState } from './TabContextMenu';
import { TabSearchModal } from './TabSearchModal';
import { TabSidebar } from './TabSidebar';
import { WebContentView } from './WebContentView';
import { WebPanelDrawer } from './WebPanelDrawer';
import { WindowChrome } from './WindowChrome';

interface PreviewNavStack {
  entries: string[];
  index: number;
}

function loadPreviewStore(): BrowserStore {
  try {
    const raw = window.localStorage.getItem(WEB_PREVIEW_STORAGE_KEY);
    if (!raw) return createDefaultStore();
    const parsed = JSON.parse(raw) as Partial<BrowserStore>;
    const defaults = createDefaultStore();
    const baseStore: BrowserStore = {
      bookmarks: Array.isArray(parsed.bookmarks) ? parsed.bookmarks : defaults.bookmarks,
      readingList: Array.isArray(parsed.readingList)
        ? parsed.readingList
        : defaults.readingList,
      history: Array.isArray(parsed.history) ? parsed.history : defaults.history,
      pinnedSites: Array.isArray(parsed.pinnedSites)
        ? parsed.pinnedSites
        : defaults.pinnedSites,
      settings: {
        ...defaults.settings,
        ...(parsed.settings ?? {}),
      },
      totalBlocked:
        typeof parsed.totalBlocked === 'number'
          ? parsed.totalBlocked
          : defaults.totalBlocked,
      sitePermissions: Array.isArray(parsed.sitePermissions)
        ? parsed.sitePermissions
        : defaults.sitePermissions,
      extensions: Array.isArray(parsed.extensions)
        ? parsed.extensions.filter((ext) => ext && ext.source !== 'builtin')
        : [],
    };

    if (!window.localStorage.getItem(LEGACY_SEED_CLEAN_KEY)) {
      const cleaned = stripLegacySeedData(baseStore);
      window.localStorage.setItem(LEGACY_SEED_CLEAN_KEY, '1');
      window.localStorage.setItem(WEB_PREVIEW_STORAGE_KEY, JSON.stringify(cleaned));
      return cleaned;
    }

    return baseStore;
  } catch {
    return createDefaultStore();
  }
}

function createPreviewTab(
  url: string = NEWTAB_URL,
  isPrivate = false,
  spaceId: string = 'personal'
): TabMeta {
  const id = `tab-${Math.random().toString(36).slice(2, 10)}`;
  const isInternal = url === NEWTAB_URL;
  return {
    id,
    webviewLabel: id,
    title: isInternal ? (isPrivate ? 'Private Tab' : 'New Tab') : getDisplayHost(url),
    url,
    favicon: null,
    isLoading: false,
    isInternal,
    blockedCount: 0,
    isPinned: false,
    isMuted: false,
    isPrivate,
    zoomLevel: 1,
    groupId: null,
    isSleeping: false,
    spaceId: sanitizeSpaceId(spaceId),
  };
}

function loadInitialPreviewSession(store: BrowserStore): {
  tabs: TabMeta[];
  activeTabId: string | null;
  groups: TabGroup[];
  activeSpaceId?: string | null;
} {
  if (store.settings.startupBehavior === 'restore') {
    try {
      const raw = window.localStorage.getItem(WEB_PREVIEW_SESSION_KEY);
      if (raw) {
        const sanitized = sanitizeRestoredSession(JSON.parse(raw));
        if (sanitized && sanitized.tabs.length > 0) {
          return sanitized;
        }
      }
    } catch {
      // Fallback to fresh tab
    }
  }
  const initialUrl =
    store.settings.startupBehavior === 'homepage' && store.settings.homepage
      ? resolveOmniboxInput(
          store.settings.homepage,
          store.settings.searchEngine,
          store.settings.httpsUpgrade
        )
      : NEWTAB_URL;
  const first = createPreviewTab(initialUrl);
  return { tabs: [first], activeTabId: first.id, groups: [] };
}

function triggerFileDownload(content: string, fileName: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}

export function BrowserShell() {
  const isDesktop = useMemo(() => isTauriRuntime(), []);
  const omniboxRef = useRef<HTMLInputElement>(null);
  const findInputRef = useRef<HTMLInputElement>(null);

  const [version, setVersion] = useState(APP_VERSION);
  const [store, setStore] = useState<BrowserStore>(() =>
    isDesktop ? createDefaultStore() : loadPreviewStore()
  );
  const initialSession = useMemo(
    () => (isDesktop ? { tabs: [], activeTabId: null, groups: [] } : loadInitialPreviewSession(store)),
    // Run strictly once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );
  const [tabs, setTabs] = useState<TabMeta[]>(initialSession.tabs);
  const [groups, setGroups] = useState<TabGroup[]>(initialSession.groups);
  const [activeTabId, setActiveTabId] = useState<string | null>(initialSession.activeTabId);

  useEffect(() => {
    if (isDesktop || !initialSession.activeSpaceId) return;
    setStore((prev) =>
      prev.settings.activeSpaceId === initialSession.activeSpaceId
        ? prev
        : {
            ...prev,
            settings: {
              ...prev.settings,
              activeSpaceId: initialSession.activeSpaceId!,
            },
          }
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [splitTabId, setSplitTabId] = useState<string | null>(null);
  const [windowClosed, setWindowClosed] = useState(false);
  const [recentlyClosed, setRecentlyClosed] = useState<ClosedTabEntry[]>([]);
  const [blockedLogs, setBlockedLogs] = useState<BlockedRequestLog[]>([]);
  const [downloads, setDownloads] = useState<DownloadItem[]>(() =>
    isDesktop ? [] : loadPreviewDownloads()
  );
  const downloadTickRef = useRef(0);
  const [drawer, setDrawer] = useState<DrawerTab>(null);
  const [activePopover, setActivePopover] = useState<ActivePopover>(null);
  const [popoverAnchor, setPopoverAnchor] = useState<PopoverAnchor | null>(null);
  const [contextMenu, setContextMenu] = useState<TabContextMenuState | null>(null);
  const [bookmarkMenu, setBookmarkMenu] = useState<BookmarkBarMenuState | null>(null);
  const [bookmarkEditor, setBookmarkEditor] = useState<{
    mode: 'create' | 'edit';
    bookmarkId?: string;
    title: string;
    url: string;
    folder?: string;
  } | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [downloadsOpen, setDownloadsOpen] = useState(false);
  const [settingsSection, setSettingsSection] = useState<SettingsSection>('appearance');
  const [tabSearchOpen, setTabSearchOpen] = useState(false);
  const [clearDataOpen, setClearDataOpen] = useState(false);
  const [findOpen, setFindOpen] = useState(false);
  const [findQuery, setFindQuery] = useState('');
  const [findMatchCase, setFindMatchCase] = useState(false);
  const [findWholeWord, setFindWholeWord] = useState(false);
  const [findActiveIndex, setFindActiveIndex] = useState(0);
  const [sessionsOpen, setSessionsOpen] = useState(false);
  const [savedSessions, setSavedSessions] = useState<SavedSession[]>(() => {
    try {
      const raw = window.localStorage.getItem(SAVED_SESSIONS_KEY);
      return raw ? sanitizeSavedSessions(JSON.parse(raw)) : [];
    } catch {
      return [];
    }
  });
  const [isOffline, setIsOffline] = useState(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );
  const [autoReloadMap, setAutoReloadMap] = useState<Record<string, number>>({});
  const [readerMode, setReaderMode] = useState(false);
  const [readerPrefs, setReaderPrefs] = useState<ReaderPrefs>({
    theme: 'auto',
    font: 'serif',
    fontSize: 16,
  });
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [panelOpen, setPanelOpen] = useState(false);
  const [activePanelId, setActivePanelId] = useState<string | null>(
    () => DEFAULT_WEB_PANELS[0]?.id ?? null
  );
  const [peekUrl, setPeekUrl] = useState<string | null>(null);
  const [qrUrl, setQrUrl] = useState<string | null>(null);
  const lastActiveAtRef = useRef<Record<string, number>>({});
  const [addressValue, setAddressValue] = useState('');
  const [updateState, setUpdateState] = useState<UpdateCheckState>({ status: 'idle' });
  const [notice, setNotice] = useState<string | null>(null);
  const [maxButtonHovered, setMaxButtonHovered] = useState(false);

  useEffect(() => {
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(SAVED_SESSIONS_KEY, JSON.stringify(savedSessions));
    } catch {
      // Ignore storage errors
    }
  }, [savedSessions]);
  const [navStacks, setNavStacks] = useState<Record<string, PreviewNavStack>>(() => {
    const init: Record<string, PreviewNavStack> = {};
    for (const tab of initialSession.tabs) {
      init[tab.id] = { entries: [tab.url], index: 0 };
    }
    return init;
  });
  const [vaultStatus, setVaultStatus] = useState<VaultStatus>({
    available: false,
    entryCount: 0,
    backend: isDesktop ? 'Windows Credential Manager (DPAPI)' : 'Web preview (storage disabled)',
    error: null,
  });
  // Metadata only (`id`, `siteName`, `url`, `username`, `hasNotes`) — passwords are NEVER held in React state arrays
  const [vaultEntries, setVaultEntries] = useState<VaultEntryMetadata[]>([]);
  const vaultUnlocked = isDesktop && vaultStatus.available;
  const [googleUser, setGoogleUser] = useState<{
    email: string | null;
    displayName: string | null;
    photoURL: string | null;
  } | null>(null);
  const [googleSigningIn, setGoogleSigningIn] = useState(false);
  const [gmailSnapshot, setGmailSnapshot] = useState<GmailInboxSnapshot | null>(null);
  const [gmailLoading, setGmailLoading] = useState(false);
  const [gmailError, setGmailError] = useState<string | null>(null);

  // Fallback active tab guard if restored session filtered out private tabs
  useEffect(() => {
    if (!isDesktop && tabs.length === 0) {
      const fresh = createPreviewTab(NEWTAB_URL);
      setTabs([fresh]);
      setActiveTabId(fresh.id);
      setNavStacks({ [fresh.id]: { entries: [NEWTAB_URL], index: 0 } });
    } else if (!isDesktop && !activeTabId && tabs.length > 0) {
      setActiveTabId(tabs[0].id);
    }
  }, [isDesktop, activeTabId, tabs]);

  // Persist preview store to localStorage
  useEffect(() => {
    if (isDesktop) return;
    try {
      window.localStorage.setItem(WEB_PREVIEW_STORAGE_KEY, JSON.stringify(store));
    } catch {
      // Ignore storage quota issues
    }
  }, [isDesktop, store]);

  // Persist preview session tabs/groups/activeSpaceId for "Continue where you left off"
  useEffect(() => {
    if (isDesktop || windowClosed) return;
    try {
      const nonPrivate = tabs.filter((t) => !t.isPrivate);
      window.localStorage.setItem(
        WEB_PREVIEW_SESSION_KEY,
        JSON.stringify({
          tabs: nonPrivate,
          activeTabId,
          groups,
          activeSpaceId: sanitizeSpaceId(store.settings.activeSpaceId),
        })
      );
    } catch {
      // Ignore storage quota issues
    }
  }, [isDesktop, windowClosed, tabs, activeTabId, groups, store.settings.activeSpaceId]);

  // Persist preview downloads history to localStorage
  useEffect(() => {
    if (isDesktop) return;
    try {
      window.localStorage.setItem(WEB_PREVIEW_DOWNLOADS_KEY, JSON.stringify(downloads));
    } catch {
      // Ignore storage quota issues
    }
  }, [isDesktop, downloads]);

  // Drive live progress, speed, and ETA updates for active preview downloads
  const hasActiveDownloads = !isDesktop && downloads.some((d) => d.status === 'downloading');
  useEffect(() => {
    if (!hasActiveDownloads) return;
    const timer = window.setInterval(() => {
      downloadTickRef.current += 1;
      const seed = downloadTickRef.current;
      setDownloads((prev) => advanceDownloadTick(prev, 350, seed));
    }, 350);
    return () => window.clearInterval(timer);
  }, [hasActiveDownloads]);

  // Sync full theme palette, accent, typography, radius, density, NTP & custom CSS live
  useEffect(() => {
    applyAppearanceToDocument(
      store.settings.theme,
      store.settings.accentColor,
      store.settings.fontSizePreset ?? 'medium',
      Boolean(store.settings.reduceMotion),
      store.settings.appearance
    );
  }, [
    store.settings.theme,
    store.settings.accentColor,
    store.settings.reduceMotion,
    store.settings.fontSizePreset,
    store.settings.appearance,
  ]);

  // Bootstrap and subscribe to Tauri v2 backend events when running on Windows desktop
  useEffect(() => {
    if (!isDesktop) return;
    let mounted = true;
    const unlisteners: Array<() => void> = [];

    desktopBridge
      .getBootstrapState()
      .then((data) => {
        if (!mounted) return;
        setVersion(data.version);
        setStore(data.store);
        setTabs(data.tabs);
        setActiveTabId(data.activeTabId);
        setDownloads(data.downloads);
        setRecentlyClosed(data.recentlyClosed ?? []);
        setBlockedLogs(data.blockedLogs ?? []);
      })
      .catch(() => {});

    Promise.all([
      desktopBridge.subscribeTabs(
        ({ tabs: nextTabs, activeTabId: nextActive, recentlyClosed: nextClosed }) => {
          setTabs(nextTabs);
          setActiveTabId(nextActive);
          if (Array.isArray(nextClosed)) {
            setRecentlyClosed(nextClosed);
          }
        }
      ),
      desktopBridge.subscribeDownloads((items) => setDownloads(items)),
      desktopBridge.subscribeBlocked(({ domain, totalBlocked, log }) => {
        setStore((prev) => ({ ...prev, totalBlocked }));
        if (log) {
          setBlockedLogs((prev) => [log, ...prev].slice(0, 150));
        }
        setNotice(`Shields blocked ${domain}`);
      }),
      desktopBridge.subscribeMaxButtonHover((hovered) => {
        setMaxButtonHovered(hovered);
      }),
    ]).then((fns) => {
      if (!mounted) {
        fns.forEach((fn) => fn());
      } else {
        unlisteners.push(...fns);
      }
    });

    return () => {
      mounted = false;
      unlisteners.forEach((fn) => fn());
    };
  }, [isDesktop]);

  // Critical HWND airspace rule: hide native WebView2 child whenever ANY React overlay opens
  useEffect(() => {
    if (!isDesktop) return;
    const overlayActive =
      drawer !== null ||
      activePopover !== null ||
      settingsOpen ||
      downloadsOpen ||
      bookmarkMenu !== null ||
      tabSearchOpen ||
      clearDataOpen ||
      findOpen ||
      peekUrl !== null ||
      contextMenu !== null;
    desktopBridge.setOverlayOpen(overlayActive).catch(() => {});
  }, [
    isDesktop,
    drawer,
    activePopover,
    settingsOpen,
    downloadsOpen,
    bookmarkMenu,
    tabSearchOpen,
    clearDataOpen,
    findOpen,
    peekUrl,
    contextMenu,
  ]);

  // Auto-dismiss quiet status toast
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 2600);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const activeSpaceId = sanitizeSpaceId(store.settings.activeSpaceId);
  const spaces = DEFAULT_SPACES;
  const webPanels = store.settings.webPanels ?? DEFAULT_WEB_PANELS;

  const spaceTabs = useMemo(
    () => tabs.filter((t) => sanitizeSpaceId(t.spaceId) === activeSpaceId),
    [tabs, activeSpaceId]
  );

  const orderedTabs = useMemo(() => sortTabsPinnedFirst(spaceTabs), [spaceTabs]);

  const activeTab = useMemo(
    () =>
      spaceTabs.find((t) => t.id === activeTabId) ??
      spaceTabs[0] ??
      tabs.find((t) => t.id === activeTabId) ??
      tabs[0] ??
      null,
    [spaceTabs, tabs, activeTabId]
  );

  // Track last-active timestamps so idle tab sleeping skips recently used tabs
  useEffect(() => {
    const now = Date.now();
    if (activeTabId) {
      lastActiveAtRef.current[activeTabId] = now;
    }
    for (const tab of tabs) {
      if (lastActiveAtRef.current[tab.id] === undefined) {
        lastActiveAtRef.current[tab.id] = now;
      }
    }
  }, [activeTabId, tabs]);

  // Smart automatic idle tab sleeping (web preview; desktop WebView2 lowers background memory target automatically)
  useEffect(() => {
    if (isDesktop || store.settings.memorySaverEnabled === false) return;
    const idleMinutes = Math.max(1, store.settings.memorySaverIdleMinutes ?? 15);
    const idleMs = idleMinutes * 60_000;
    const keepHosts = (store.settings.memorySaverKeepActiveHosts ?? []).map((h) =>
      h.toLowerCase()
    );

    const timer = window.setInterval(() => {
      const now = Date.now();
      setTabs((prev) => {
        let changed = false;
        const next = prev.map((t) => {
          if (
            t.id === activeTabId ||
            t.id === splitTabId ||
            t.isInternal ||
            t.isPinned ||
            t.isSleeping
          ) {
            return t;
          }
          const lastUsed = lastActiveAtRef.current[t.id] ?? now;
          if (now - lastUsed < idleMs) return t;
          const host = normalizeHost(t.url).toLowerCase();
          if (keepHosts.some((k) => host === k || host.endsWith(`.${k}`))) {
            return t;
          }
          changed = true;
          return { ...t, isSleeping: true };
        });
        return changed ? next : prev;
      });
    }, 60_000);

    return () => window.clearInterval(timer);
  }, [
    activeTabId,
    isDesktop,
    splitTabId,
    store.settings.memorySaverEnabled,
    store.settings.memorySaverIdleMinutes,
    store.settings.memorySaverKeepActiveHosts,
  ]);

  const splitTab = useMemo(
    () => (splitTabId ? tabs.find((t) => t.id === splitTabId) ?? null : null),
    [tabs, splitTabId]
  );

  // Sync omnibox text when switching active tab or URL updates
  useEffect(() => {
    setAddressValue(formatOmniboxDisplay(activeTab?.url ?? NEWTAB_URL));
  }, [activeTab?.id, activeTab?.url]);

  const isBookmarked = useMemo(
    () => Boolean(activeTab && store.bookmarks.some((b) => b.url === activeTab.url)),
    [activeTab, store.bookmarks]
  );

  const vaultMatchCount = useMemo(() => {
    if (!vaultUnlocked || !activeTab || activeTab.isInternal) return 0;
    if (store.settings.passwordAutofillEnabled === false) return 0;
    return findVaultEntriesForUrl(vaultEntries, activeTab.url).length;
  }, [activeTab, store.settings.passwordAutofillEnabled, vaultEntries, vaultUnlocked]);

  const existingFolders = useMemo(
    () =>
      Array.from(
        new Set(
          store.bookmarks
            .map((b) => b.folder?.trim())
            .filter((f): f is string => Boolean(f))
        )
      ).sort(),
    [store.bookmarks]
  );

  const readingList = store.readingList ?? [];
  const isInReadingList = useMemo(
    () => Boolean(activeTab && readingList.some((r) => r.url === activeTab.url)),
    [activeTab, readingList]
  );

  const activeHost =
    activeTab && !activeTab.isInternal ? normalizeHost(activeTab.url) : '';
  const siteShieldsPaused = activeHost
    ? isHostPaused(activeHost, store.settings.shieldsPausedHosts ?? [])
    : false;

  const findMatchCount = useMemo(() => {
    if (!findOpen || !findQuery.trim() || !activeTab || activeTab.isInternal || isDesktop) {
      return 0;
    }
    const page = getPreviewPageContent(activeTab.url);
    const fullText = [
      page.title,
      page.subtitle,
      ...page.sections.flatMap((s) => [s.heading, s.body]),
    ].join(' ');
    return countFindMatches(fullText, findQuery, {
      matchCase: findMatchCase,
      wholeWord: findWholeWord,
    });
  }, [findOpen, findQuery, findMatchCase, findWholeWord, activeTab, isDesktop]);

  useEffect(() => {
    setFindActiveIndex(0);
  }, [findQuery, findMatchCase, findWholeWord, activeTab?.id]);

  const duplicateTabIds = useMemo(
    () => findDuplicateTabIds(tabs, activeTabId),
    [tabs, activeTabId]
  );

  const hasAnyMutedTabs = useMemo(() => tabs.some((t) => t.isMuted), [tabs]);

  const previewStack = activeTab ? navStacks[activeTab.id] : undefined;
  const canGoBack = isDesktop
    ? Boolean(activeTab && !activeTab.isInternal)
    : Boolean(previewStack && previewStack.index > 0);
  const canGoForward = isDesktop
    ? Boolean(activeTab && !activeTab.isInternal)
    : Boolean(previewStack && previewStack.index < previewStack.entries.length - 1);

  const handleNewTab = useCallback(
    (isPrivate = false, targetUrl: string = NEWTAB_URL, spaceIdOverride?: string) => {
      const targetSpace = sanitizeSpaceId(spaceIdOverride ?? activeSpaceId);
      if (isDesktop) {
        desktopBridge.createTab(targetUrl, isPrivate, targetSpace).catch(() => {});
        return;
      }
      const defaultZoom = clampZoom((store.settings.defaultZoomPercent ?? 100) / 100);
      const created = {
        ...createPreviewTab(targetUrl, isPrivate, targetSpace),
        zoomLevel: defaultZoom,
      };
      setTabs((prev) => [...prev, created]);
      setActiveTabId(created.id);
      lastActiveAtRef.current[created.id] = Date.now();
      setNavStacks((prev) => ({
        ...prev,
        [created.id]: { entries: [targetUrl], index: 0 },
      }));
      setDrawer(null);
      setActivePopover(null);
      if (targetUrl === NEWTAB_URL) {
        window.setTimeout(() => omniboxRef.current?.focus(), 0);
      }
    },
    [activeSpaceId, isDesktop, store.settings.defaultZoomPercent]
  );

  const handleNavigate = useCallback(
    (rawInput: string, targetTabId?: string) => {
      const tabId = targetTabId ?? activeTab?.id;
      if (!tabId) return;

      if (isDesktop) {
        desktopBridge.navigateTab(tabId, rawInput).catch(() => {});
        return;
      }

      const targetTab = tabs.find((t) => t.id === tabId);
      const isPrivate = Boolean(targetTab?.isPrivate);

      const bangMatch = resolveSearchBang(
        rawInput,
        store.settings.customSearchShortcuts ?? []
      );
      const preliminaryUrl = bangMatch
        ? bangMatch.url
        : resolveOmniboxInput(
            rawInput,
            store.settings.searchEngine,
            store.settings.httpsUpgrade
          );

      const siteRule = resolveSiteRule(store.settings.siteRules ?? [], preliminaryUrl);
      const globalHttpsEnabled =
        (store.settings.httpsUpgradeMode ??
          (store.settings.httpsUpgrade ? 'standard' : 'off')) !== 'off';
      const effectiveHttpsUpgrade = siteRule
        ? siteRule.httpsUpgrade
        : globalHttpsEnabled;
      const effectiveShieldsEnabled = siteRule
        ? siteRule.shieldsEnabled
        : store.settings.adblockEnabled;

      const resolvedRaw = bangMatch
        ? bangMatch.url
        : resolveOmniboxInput(
            rawInput,
            store.settings.searchEngine,
            effectiveHttpsUpgrade
          );
      const { url: deAmped, rewritten: wasDeAmped } = deAmpUrl(
        resolvedRaw,
        store.settings.deAmpEnabled !== false
      );
      const { url: resolved, strippedCount } = stripTrackingParams(
        deAmped,
        store.settings.stripTrackingParams !== false
      );

      if (store.settings.blockPrivateNetworks && isPrivateOrMetadataHost(resolved)) {
        const blk: BlockedRequestLog = {
          id: `blk-ssrf-${Date.now()}`,
          tabId,
          domain: getDisplayHost(resolved),
          resourceType: 'ssrf-guard',
          timestamp: Date.now(),
        };
        setBlockedLogs((prev) => [blk, ...prev].slice(0, 150));
        setNotice(`Blocked private/metadata host: ${getDisplayHost(resolved)}`);
        return;
      }

      const evalResult = evaluateUrlShields(
        resolved,
        effectiveShieldsEnabled,
        store.settings.customBlockedDomains,
        resolved,
        store.settings.shieldsPausedHosts ?? [],
        {
          enabledFilterLists: store.settings.enabledFilterLists,
          shieldsMode: store.settings.shieldsMode,
        }
      );

      if (evalResult.matchedDomain) {
        const blk: BlockedRequestLog = {
          id: `blk-${Date.now()}`,
          tabId,
          domain: evalResult.matchedDomain,
          resourceType: 'document',
          timestamp: Date.now(),
        };
        setBlockedLogs((prev) => [blk, ...prev].slice(0, 150));
        setTabs((prev) =>
          prev.map((tab) =>
            tab.id === tabId ? { ...tab, blockedCount: tab.blockedCount + 1 } : tab
          )
        );
        setStore((prev) => ({ ...prev, totalBlocked: prev.totalBlocked + 1 }));
        setNotice(`Shields blocked navigation to ${evalResult.matchedDomain}`);
        return;
      }

      const isInternal = resolved === NEWTAB_URL;
      const title = isInternal
        ? isPrivate
          ? 'Private Tab'
          : 'New Tab'
        : getDisplayHost(resolved);

      setTabs((prev) =>
        prev.map((tab) =>
          tab.id === tabId
            ? {
                ...tab,
                url: resolved,
                title,
                isInternal,
                isSleeping: false,
                isLoading: !isInternal,
                blockedCount: isInternal ? 0 : strippedCount,
              }
            : tab
        )
      );

      if (!isInternal) {
        setNavStacks((prev) => {
          const existing = prev[tabId] ?? { entries: [NEWTAB_URL], index: 0 };
          const sliced = existing.entries.slice(0, existing.index + 1);
          sliced.push(resolved);
          return {
            ...prev,
            [tabId]: { entries: sliced, index: sliced.length - 1 },
          };
        });

        if (wasDeAmped && strippedCount > 0) {
          setNotice(
            `Opened direct URL and stripped ${strippedCount} tracking parameter${strippedCount === 1 ? '' : 's'}`
          );
        } else if (wasDeAmped) {
          setNotice('Opened direct page (bypassed AMP wrapper)');
        } else if (strippedCount > 0) {
          setNotice(
            `Stripped ${strippedCount} tracking parameter${strippedCount === 1 ? '' : 's'}`
          );
        }

        const targetHost = normalizeHost(resolved);
        const speedreaderExcluded = (store.settings.speedreaderExcludedHosts ?? []).includes(
          targetHost
        );
        if (
          store.settings.speedreaderAutoEnabled &&
          !speedreaderExcluded &&
          isLikelyArticleUrl(resolved)
        ) {
          setReaderMode(true);
        }

        setStore((prev) => {
          const nextHistory = isPrivate
            ? prev.history
            : [
                {
                  id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                  title,
                  url: resolved,
                  visitedAt: Date.now(),
                },
                ...prev.history.filter((h) => h.url !== resolved),
              ].slice(0, 300);
          return {
            ...prev,
            history: nextHistory,
            totalBlocked: prev.totalBlocked + strippedCount,
          };
        });

        window.setTimeout(() => {
          setTabs((prev) =>
            prev.map((tab) =>
              tab.id === tabId ? { ...tab, isLoading: false } : tab
            )
          );
        }, 200);
      }
    },
    [
      activeTab?.id,
      isDesktop,
      tabs,
      store.settings.searchEngine,
      store.settings.httpsUpgrade,
      store.settings.httpsUpgradeMode,
      store.settings.stripTrackingParams,
      store.settings.adblockEnabled,
      store.settings.shieldsMode,
      store.settings.enabledFilterLists,
      store.settings.customBlockedDomains,
      store.settings.shieldsPausedHosts,
      store.settings.customSearchShortcuts,
      store.settings.siteRules,
      store.settings.blockPrivateNetworks,
      store.settings.deAmpEnabled,
      store.settings.speedreaderAutoEnabled,
      store.settings.speedreaderExcludedHosts,
    ]
  );

  const handleCloseTab = useCallback(
    (tabId: string) => {
      if (splitTabId === tabId) {
        setSplitTabId(null);
      }
      if (isDesktop) {
        desktopBridge.closeTab(tabId).catch(() => {});
        return;
      }
      setTabs((prev) => {
        const idx = prev.findIndex((t) => t.id === tabId);
        if (idx === -1) return prev;
        const removed = prev[idx];
        if (!removed.isPrivate && !removed.isInternal) {
          setRecentlyClosed((closed) =>
            [
              {
                title: removed.title,
                url: removed.url,
                isPrivate: removed.isPrivate,
                closedAt: Date.now(),
              },
              ...closed,
            ].slice(0, 20)
          );
        }
        const next = prev.filter((t) => t.id !== tabId);

        // Forgetful Browsing: clear site permissions & history when closing the last tab for a host.
        if (!removed.isPrivate && !removed.isInternal) {
          const closedHost = normalizeHost(removed.url);
          const closedOrigin = (() => {
            try {
              return new URL(removed.url).origin;
            } catch {
              return '';
            }
          })();
          const hasSameHostOpen = next.some(
            (t) => !t.isInternal && normalizeHost(t.url) === closedHost
          );
          const shouldForget =
            closedHost &&
            !hasSameHostOpen &&
            (Boolean(store.settings.forgetfulBrowsing) ||
              (store.settings.forgetfulHosts ?? []).includes(closedHost));
          if (shouldForget) {
            setStore((prevStore) => ({
              ...prevStore,
              history: prevStore.history.filter(
                (h) => normalizeHost(h.url) !== closedHost
              ),
              sitePermissions: prevStore.sitePermissions.filter(
                (rule) => rule.origin !== closedOrigin
              ),
            }));
            setNotice(`Forgot site data for ${closedHost}`);
          }
        }

        // Brave behavior: closing the last tab exits the window cleanly instead of spawning a blank tab.
        if (next.length === 0 && store.settings.closeWindowOnLastTab !== false) {
          setActiveTabId(null);
          setWindowClosed(true);
          try {
            window.localStorage.removeItem(WEB_PREVIEW_SESSION_KEY);
          } catch {
            // Ignore storage errors
          }
          return [];
        }

        const nextSpaceTabs = next.filter(
          (t) => sanitizeSpaceId(t.spaceId) === activeSpaceId
        );
        if (nextSpaceTabs.length === 0) {
          const fallback = createPreviewTab(NEWTAB_URL, false, activeSpaceId);
          setActiveTabId(fallback.id);
          setNavStacks((stacks) => ({
            ...stacks,
            [fallback.id]: { entries: [NEWTAB_URL], index: 0 },
          }));
          return [...next, fallback];
        }
        if (tabId === activeTabId) {
          const target = nextSpaceTabs[Math.min(idx, nextSpaceTabs.length - 1)];
          setActiveTabId(target.id);
        }
        return next;
      });
    },
    [
      isDesktop,
      activeTabId,
      activeSpaceId,
      splitTabId,
      store.settings.closeWindowOnLastTab,
      store.settings.forgetfulBrowsing,
      store.settings.forgetfulHosts,
    ]
  );

  const handleRestoreClosedTab = useCallback(
    (index: number = 0) => {
      if (isDesktop) {
        desktopBridge.restoreClosedTab(index).catch(() => {});
        return;
      }
      if (recentlyClosed.length === 0) {
        setNotice('No recently closed tabs');
        return;
      }
      const safeIdx = Math.max(0, Math.min(index, recentlyClosed.length - 1));
      const target = recentlyClosed[safeIdx];
      setRecentlyClosed((prev) => prev.filter((_, i) => i !== safeIdx));
      const reopened = createPreviewTab(target.url, target.isPrivate, activeSpaceId);
      reopened.title = target.title;
      setTabs((prev) => [...prev, reopened]);
      setActiveTabId(reopened.id);
      setNavStacks((prev) => ({
        ...prev,
        [reopened.id]: { entries: [target.url], index: 0 },
      }));
    },
    [activeSpaceId, isDesktop, recentlyClosed]
  );

  const handleSelectTab = useCallback(
    (tabId: string) => {
      if (isDesktop) {
        desktopBridge.switchTab(tabId).catch(() => {});
        return;
      }
      // Waking a sleeping tab automatically when selected
      setTabs((prev) =>
        prev.map((t) => (t.id === tabId && t.isSleeping ? { ...t, isSleeping: false } : t))
      );
      setActiveTabId(tabId);
    },
    [isDesktop]
  );

  const handleTogglePinTab = useCallback(
    (tabId: string) => {
      if (isDesktop) {
        desktopBridge.togglePinTab(tabId).catch(() => {});
        return;
      }
      setTabs((prev) =>
        sortTabsPinnedFirst(
          prev.map((t) => (t.id === tabId ? { ...t, isPinned: !t.isPinned } : t))
        )
      );
    },
    [isDesktop]
  );

  const handleToggleMuteTab = useCallback(
    (tabId: string) => {
      if (isDesktop) {
        desktopBridge.toggleMuteTab(tabId).catch(() => {});
        return;
      }
      setTabs((prev) =>
        prev.map((t) => (t.id === tabId ? { ...t, isMuted: !t.isMuted } : t))
      );
    },
    [isDesktop]
  );

  const handleDuplicateTab = useCallback(
    (tabId: string) => {
      const source = tabs.find((t) => t.id === tabId);
      if (!source) return;
      const targetSpace = sanitizeSpaceId(source.spaceId ?? activeSpaceId);
      if (isDesktop) {
        desktopBridge.createTab(source.url, source.isPrivate, targetSpace).catch(() => {});
        return;
      }
      const copy: TabMeta = {
        ...createPreviewTab(source.url, source.isPrivate, targetSpace),
        title: source.title,
        groupId: source.groupId ?? null,
      };
      setTabs((prev) => {
        const idx = prev.findIndex((t) => t.id === tabId);
        if (idx === -1) return [...prev, copy];
        const next = [...prev];
        next.splice(idx + 1, 0, copy);
        return next;
      });
      setActiveTabId(copy.id);
      setNavStacks((prev) => ({
        ...prev,
        [copy.id]: { entries: [source.url], index: 0 },
      }));
    },
    [activeSpaceId, isDesktop, tabs]
  );

  const handleToggleSleepTab = useCallback((tabId: string) => {
    setTabs((prev) =>
      prev.map((t) =>
        t.id === tabId && !t.isInternal ? { ...t, isSleeping: !t.isSleeping } : t
      )
    );
  }, []);

  const handleSleepInactiveTabs = useCallback(() => {
    const keepHosts = (store.settings.memorySaverKeepActiveHosts ?? []).map((h) =>
      h.toLowerCase()
    );
    let slept = 0;
    setTabs((prev) =>
      prev.map((t) => {
        if (t.id === activeTabId || t.isInternal || t.isPinned || t.isSleeping) {
          return t;
        }
        const host = normalizeHost(t.url).toLowerCase();
        if (keepHosts.some((k) => host === k || host.endsWith(`.${k}`))) {
          return t;
        }
        slept += 1;
        return { ...t, isSleeping: true };
      })
    );
    setNotice(
      slept > 0
        ? `Put ${slept} inactive tab${slept === 1 ? '' : 's'} to sleep`
        : 'No eligible inactive tabs to sleep'
    );
  }, [activeTabId, store.settings.memorySaverKeepActiveHosts]);

  const handleReorderTab = useCallback((sourceId: string, targetId: string) => {
    setTabs((prev) => reorderTabs(prev, sourceId, targetId));
  }, []);

  const handleCreateGroupWithTab = useCallback(
    (tabId: string, name: string, color: TabGroupColor) => {
      const grp: TabGroup = {
        id: `grp-${Date.now()}`,
        name,
        color,
        collapsed: false,
      };
      setGroups((prev) => [...prev, grp]);
      setTabs((prev) =>
        prev.map((t) => (t.id === tabId ? { ...t, groupId: grp.id } : t))
      );
    },
    []
  );

  const handleAssignGroup = useCallback((tabId: string, groupId: string | null) => {
    setTabs((prev) => prev.map((t) => (t.id === tabId ? { ...t, groupId } : t)));
  }, []);

  const handleToggleGroupCollapse = useCallback((groupId: string) => {
    setGroups((prev) =>
      prev.map((g) => (g.id === groupId ? { ...g, collapsed: !g.collapsed } : g))
    );
  }, []);

  const handleRenameGroup = useCallback((groupId: string, name: string) => {
    const cleaned = name.trim().slice(0, 40);
    if (!cleaned) return;
    setGroups((prev) =>
      prev.map((g) => (g.id === groupId ? { ...g, name: cleaned } : g))
    );
    setNotice(`Renamed group to "${cleaned}"`);
  }, []);

  const handleRecolorGroup = useCallback((groupId: string, color: TabGroupColor) => {
    setGroups((prev) =>
      prev.map((g) => (g.id === groupId ? { ...g, color } : g))
    );
  }, []);

  const handleUngroupAll = useCallback((groupId: string) => {
    setTabs((prev) =>
      prev.map((t) => (t.groupId === groupId ? { ...t, groupId: null } : t))
    );
    setGroups((prev) => prev.filter((g) => g.id !== groupId));
    setNotice('Ungrouped all tabs');
  }, []);

  const handleMuteOtherTabs = useCallback(
    (keepTabId: string) => {
      if (isDesktop) {
        tabs.forEach((t) => {
          if (t.id !== keepTabId && !t.isMuted && !t.isInternal) {
            desktopBridge.toggleMuteTab(t.id).catch(() => {});
          }
        });
      }
      setTabs((prev) =>
        prev.map((t) =>
          t.id === keepTabId || t.isInternal ? t : { ...t, isMuted: true }
        )
      );
      setNotice('Muted other tabs');
    },
    [isDesktop, tabs]
  );

  const handleUnmuteAllTabs = useCallback(() => {
    if (isDesktop) {
      tabs.forEach((t) => {
        if (t.isMuted) {
          desktopBridge.toggleMuteTab(t.id).catch(() => {});
        }
      });
    }
    setTabs((prev) => prev.map((t) => (t.isMuted ? { ...t, isMuted: false } : t)));
    setNotice('Unmuted all tabs');
  }, [isDesktop, tabs]);

  const handleCloseDuplicateTabs = useCallback(() => {
    const dupes = findDuplicateTabIds(tabs, activeTabId);
    if (dupes.length === 0) return;
    if (isDesktop) {
      dupes.forEach((id) => desktopBridge.closeTab(id).catch(() => {}));
      setNotice(`Closed ${dupes.length} duplicate ${dupes.length === 1 ? 'tab' : 'tabs'}`);
      return;
    }
    const dupeSet = new Set(dupes);
    setTabs((prev) => prev.filter((t) => !dupeSet.has(t.id)));
    if (splitTabId && dupeSet.has(splitTabId)) {
      setSplitTabId(null);
    }
    setNotice(`Closed ${dupes.length} duplicate ${dupes.length === 1 ? 'tab' : 'tabs'}`);
  }, [tabs, activeTabId, isDesktop, splitTabId]);

  const handleCopyAllTabUrls = useCallback(() => {
    const formatted = formatAllTabUrls(tabs, getCleanUrl);
    if (!formatted) {
      setNotice('No open web tabs to copy');
      return;
    }
    navigator.clipboard?.writeText(formatted).catch(() => {});
    const count = formatted.split('\n').length;
    setNotice(`Copied ${count} tab ${count === 1 ? 'URL' : 'URLs'}`);
  }, [tabs]);

  const handleSaveSession = useCallback(
    (name: string) => {
      const webTabs = tabs
        .filter((t) => !t.isInternal && !t.isPrivate && /^https?:\/\//i.test(t.url))
        .map((t) => ({
          title: t.title,
          url: t.url,
          spaceId: sanitizeSpaceId(t.spaceId),
        }));
      if (webTabs.length === 0) return;
      const entry: SavedSession = {
        id: `sess-${Date.now()}`,
        name: name.trim().slice(0, 60) || `Session ${savedSessions.length + 1}`,
        createdAt: Date.now(),
        tabs: webTabs,
      };
      setSavedSessions((prev) => [entry, ...prev].slice(0, 30));
      setNotice(
        `Saved session "${entry.name}" (${webTabs.length} ${webTabs.length === 1 ? 'tab' : 'tabs'})`
      );
    },
    [tabs, savedSessions.length]
  );

  const handleRestoreSession = useCallback(
    (session: SavedSession, replaceCurrent: boolean) => {
      if (session.tabs.length === 0) return;
      if (isDesktop) {
        session.tabs.forEach((t) => {
          desktopBridge
            .createTab(t.url, false, sanitizeSpaceId(t.spaceId ?? activeSpaceId))
            .catch(() => {});
        });
        setSessionsOpen(false);
        setNotice(`Opened session "${session.name}"`);
        return;
      }
      const created = session.tabs.map((t) => {
        const next = createPreviewTab(t.url, false, sanitizeSpaceId(t.spaceId ?? activeSpaceId));
        next.title = t.title || getDisplayHost(t.url);
        return next;
      });
      setNavStacks((prev) => {
        const nextStacks = replaceCurrent ? {} : { ...prev };
        created.forEach((c) => {
          nextStacks[c.id] = { entries: [c.url], index: 0 };
        });
        return nextStacks;
      });
      if (replaceCurrent) {
        setTabs(created);
        setSplitTabId(null);
      } else {
        setTabs((prev) => [...prev, ...created]);
      }
      setActiveTabId(created[0].id);
      const nextSpaceId = sanitizeSpaceId(created[0].spaceId);
      setStore((prev) => ({
        ...prev,
        settings: { ...prev.settings, activeSpaceId: nextSpaceId },
      }));
      setSessionsOpen(false);
      setNotice(
        `Restored "${session.name}" (${created.length} ${created.length === 1 ? 'tab' : 'tabs'})`
      );
    },
    [isDesktop, activeSpaceId]
  );

  const handleDeleteSession = useCallback((id: string) => {
    setSavedSessions((prev) => prev.filter((s) => s.id !== id));
  }, []);

  const handleCloseGroup = useCallback(
    (groupId: string) => {
      const targets = tabs.filter((t) => t.groupId === groupId && !t.isPinned);
      if (targets.length === 0) return;
      if (isDesktop) {
        targets.forEach((t) => desktopBridge.closeTab(t.id).catch(() => {}));
        setGroups((prev) => prev.filter((g) => g.id !== groupId));
        return;
      }
      const targetIds = new Set(targets.map((t) => t.id));
      const closedEntries: ClosedTabEntry[] = targets
        .filter((t) => !t.isInternal && !t.isPrivate)
        .map((t) => ({
          title: t.title,
          url: t.url,
          isPrivate: t.isPrivate,
          closedAt: Date.now(),
        }));
      if (closedEntries.length > 0) {
        setRecentlyClosed((prev) => [...closedEntries, ...prev].slice(0, 20));
      }
      if (splitTabId && targetIds.has(splitTabId)) {
        setSplitTabId(null);
      }
      setGroups((prev) => prev.filter((g) => g.id !== groupId));
      setTabs((prev) => {
        const next = prev.filter((t) => !targetIds.has(t.id));
        if (next.length === 0 && store.settings.closeWindowOnLastTab !== false) {
          setActiveTabId(null);
          setWindowClosed(true);
          try {
            window.localStorage.removeItem(WEB_PREVIEW_SESSION_KEY);
          } catch {
            // Ignore storage errors
          }
          return [];
        }
        const nextSpaceTabs = next.filter(
          (t) => sanitizeSpaceId(t.spaceId) === activeSpaceId
        );
        if (nextSpaceTabs.length === 0) {
          const fallback = createPreviewTab(NEWTAB_URL, false, activeSpaceId);
          setActiveTabId(fallback.id);
          setNavStacks((stacks) => ({
            ...stacks,
            [fallback.id]: { entries: [NEWTAB_URL], index: 0 },
          }));
          return [...next, fallback];
        }
        if (activeTabId && targetIds.has(activeTabId)) {
          setActiveTabId(nextSpaceTabs[0].id);
        }
        return next;
      });
      setNotice(`Closed ${targets.length} tab${targets.length === 1 ? '' : 's'} in group`);
    },
    [activeSpaceId, activeTabId, isDesktop, splitTabId, store.settings.closeWindowOnLastTab, tabs]
  );

  const handleMoveTabToSpace = useCallback(
    (tabId: string, spaceId: string) => {
      const safeSpace = sanitizeSpaceId(spaceId);
      setTabs((prev) =>
        prev.map((t) => (t.id === tabId ? { ...t, spaceId: safeSpace } : t))
      );
      if (tabId === splitTabId && safeSpace !== activeSpaceId) {
        setSplitTabId(null);
      }
      const spaceLabel = spaces.find((s) => s.id === safeSpace)?.name ?? safeSpace;
      setNotice(`Moved tab to ${spaceLabel}`);
    },
    [activeSpaceId, spaces, splitTabId]
  );

  const handleCloseOtherTabs = useCallback(
    (keepTabId: string) => {
      if (isDesktop) {
        tabs
          .filter((t) => t.id !== keepTabId && !t.isPinned)
          .forEach((t) => desktopBridge.closeTab(t.id).catch(() => {}));
        return;
      }
      setTabs((prev) => closeOtherTabs(prev, keepTabId));
      setActiveTabId(keepTabId);
    },
    [isDesktop, tabs]
  );

  const handleCloseTabsToLeft = useCallback(
    (pivotTabId: string) => {
      if (isDesktop) {
        const idx = orderedTabs.findIndex((t) => t.id === pivotTabId);
        if (idx <= 0) return;
        orderedTabs
          .slice(0, idx)
          .filter((t) => !t.isPinned)
          .forEach((t) => desktopBridge.closeTab(t.id).catch(() => {}));
        return;
      }
      setTabs((prev) => {
        const next = closeTabsToLeft(prev, pivotTabId);
        if (!next.some((t) => t.id === activeTabId)) {
          setActiveTabId(pivotTabId);
        }
        return next;
      });
    },
    [isDesktop, activeTabId, orderedTabs]
  );

  const handleCloseTabsToRight = useCallback(
    (pivotTabId: string) => {
      if (isDesktop) {
        const idx = orderedTabs.findIndex((t) => t.id === pivotTabId);
        if (idx === -1) return;
        orderedTabs
          .slice(idx + 1)
          .filter((t) => !t.isPinned)
          .forEach((t) => desktopBridge.closeTab(t.id).catch(() => {}));
        return;
      }
      setTabs((prev) => {
        const next = closeTabsToRight(prev, pivotTabId);
        if (!next.some((t) => t.id === activeTabId)) {
          setActiveTabId(pivotTabId);
        }
        return next;
      });
    },
    [isDesktop, activeTabId, orderedTabs]
  );

  const handleSortTabsByDomain = useCallback(() => {
    setTabs((prev) => sortTabsByDomain(prev));
    setNotice('Sorted tabs by domain');
  }, []);

  const handleReloadAllTabs = useCallback(() => {
    const webTabs = tabs.filter((t) => !t.isInternal);
    if (isDesktop) {
      webTabs.forEach((t) => desktopBridge.reload(t.id).catch(() => {}));
    }
    setNotice(
      webTabs.length > 0
        ? `Reloaded ${webTabs.length} ${webTabs.length === 1 ? 'tab' : 'tabs'}`
        : 'No web tabs to reload'
    );
  }, [isDesktop, tabs]);

  const handleSetAutoReload = useCallback((tabId: string, seconds: number) => {
    setAutoReloadMap((prev) => {
      const next = { ...prev };
      if (seconds <= 0) delete next[tabId];
      else next[tabId] = seconds;
      return next;
    });
    if (seconds <= 0) {
      setNotice('Auto-reload turned off');
    } else {
      const label = seconds >= 60 ? `${seconds / 60}m` : `${seconds}s`;
      setNotice(`Auto-reload set to every ${label}`);
    }
  }, []);

  useEffect(() => {
    const entries = Object.entries(autoReloadMap).filter(([, sec]) => sec > 0);
    if (entries.length === 0) return;
    const ids = entries.map(([tabId, sec]) =>
      window.setInterval(() => {
        if (isDesktop) {
          desktopBridge.reload(tabId).catch(() => {});
        }
      }, sec * 1000)
    );
    return () => {
      ids.forEach((id) => window.clearInterval(id));
    };
  }, [autoReloadMap, isDesktop]);

  const handleBookmarkAllTabs = useCallback(() => {
    const candidates = collectUniqueBookmarkableTabs(tabs, store.bookmarks, getCleanUrl);
    if (candidates.length === 0) {
      setNotice('All open web tabs are already bookmarked');
      return;
    }
    const folder = `Open Tabs (${new Date().toISOString().slice(0, 10)})`;
    const createdAt = Date.now();
    const added = candidates.map((c, idx) => ({
      id: `bm-batch-${createdAt}-${idx}`,
      title: c.title,
      url: c.url,
      folder,
      createdAt,
    }));
    setStore((prev) => ({ ...prev, bookmarks: [...added, ...prev.bookmarks] }));
    setNotice(
      `Bookmarked ${added.length} ${added.length === 1 ? 'tab' : 'tabs'} to "${folder}"`
    );
  }, [tabs, store.bookmarks]);

  const handleCopyMarkdownLink = useCallback(
    (title: string, url: string) => {
      const md = formatMarkdownLink(title, url, getCleanUrl);
      navigator.clipboard?.writeText(md).catch(() => {});
      setNotice('Copied link as Markdown');
    },
    []
  );

  const handleOpenAllBookmarks = useCallback(
    (urls: string[]) => {
      const valid = urls.filter((u) => /^https?:\/\//i.test(u));
      if (valid.length === 0) return;
      if (isDesktop) {
        valid.forEach((u) => desktopBridge.createTab(u, false, activeSpaceId).catch(() => {}));
        setNotice(`Opened ${valid.length} bookmarks`);
        return;
      }
      const created = valid.map((u) => createPreviewTab(u, false, activeSpaceId));
      setNavStacks((prev) => {
        const next = { ...prev };
        created.forEach((c) => {
          next[c.id] = { entries: [c.url], index: 0 };
        });
        return next;
      });
      setTabs((prev) => [...prev, ...created]);
      setActiveTabId(created[0].id);
      setNotice(`Opened ${created.length} bookmarks`);
    },
    [isDesktop, activeSpaceId]
  );

  const handleSetZoom = useCallback(
    (nextZoom: number) => {
      if (!activeTab) return;
      const clamped = clampZoom(nextZoom);
      if (isDesktop) {
        desktopBridge.setTabZoom(activeTab.id, clamped).catch(() => {});
        return;
      }
      setTabs((prev) =>
        prev.map((t) => (t.id === activeTab.id ? { ...t, zoomLevel: clamped } : t))
      );
    },
    [activeTab, isDesktop]
  );

  const handleToggleSplit = useCallback(() => {
    if (isDesktop) {
      setNotice('Split view preview runs side-by-side in Web mode');
      return;
    }
    if (splitTabId) {
      setSplitTabId(null);
      return;
    }
    const secondary = spaceTabs.find((t) => t.id !== activeTab?.id);
    if (secondary) {
      setSplitTabId(secondary.id);
    } else {
      const created = createPreviewTab('https://v2.tauri.app/', false, activeSpaceId);
      setTabs((prev) => [...prev, created]);
      setNavStacks((prev) => ({
        ...prev,
        [created.id]: { entries: ['https://v2.tauri.app/'], index: 0 },
      }));
      setSplitTabId(created.id);
    }
  }, [activeSpaceId, activeTab?.id, isDesktop, spaceTabs, splitTabId]);

  const handleToggleReaderMode = useCallback(() => {
    const next = !readerMode;
    setReaderMode(next);
    if (isDesktop && activeTab) {
      desktopBridge.applyReaderMode(activeTab.id, next).catch(() => {});
    }
  }, [activeTab, isDesktop, readerMode]);

  const handleGoBack = useCallback(() => {
    if (!activeTab) return;
    if (isDesktop) {
      desktopBridge.goBack(activeTab.id).catch(() => {});
      return;
    }
    const stack = navStacks[activeTab.id];
    if (!stack || stack.index <= 0) return;
    const nextIdx = stack.index - 1;
    const nextUrl = stack.entries[nextIdx];
    const isInternal = nextUrl === NEWTAB_URL;
    setNavStacks((prev) => ({
      ...prev,
      [activeTab.id]: { ...stack, index: nextIdx },
    }));
    setTabs((prev) =>
      prev.map((t) =>
        t.id === activeTab.id
          ? {
              ...t,
              url: nextUrl,
              title: isInternal ? (t.isPrivate ? 'Private Tab' : 'New Tab') : getDisplayHost(nextUrl),
              isInternal,
            }
          : t
      )
    );
  }, [activeTab, isDesktop, navStacks]);

  const handleGoForward = useCallback(() => {
    if (!activeTab) return;
    if (isDesktop) {
      desktopBridge.goForward(activeTab.id).catch(() => {});
      return;
    }
    const stack = navStacks[activeTab.id];
    if (!stack || stack.index >= stack.entries.length - 1) return;
    const nextIdx = stack.index + 1;
    const nextUrl = stack.entries[nextIdx];
    const isInternal = nextUrl === NEWTAB_URL;
    setNavStacks((prev) => ({
      ...prev,
      [activeTab.id]: { ...stack, index: nextIdx },
    }));
    setTabs((prev) =>
      prev.map((t) =>
        t.id === activeTab.id
          ? {
              ...t,
              url: nextUrl,
              title: isInternal ? (t.isPrivate ? 'Private Tab' : 'New Tab') : getDisplayHost(nextUrl),
              isInternal,
            }
          : t
      )
    );
  }, [activeTab, isDesktop, navStacks]);

  const handleJumpToHistoryIndex = useCallback(
    (targetIdx: number) => {
      if (!activeTab || isDesktop) return;
      const stack = navStacks[activeTab.id];
      if (!stack || targetIdx < 0 || targetIdx >= stack.entries.length) return;
      const nextUrl = stack.entries[targetIdx];
      const isInternal = nextUrl === NEWTAB_URL;
      setNavStacks((prev) => ({
        ...prev,
        [activeTab.id]: { ...stack, index: targetIdx },
      }));
      setTabs((prev) =>
        prev.map((t) =>
          t.id === activeTab.id
            ? {
                ...t,
                url: nextUrl,
                title: isInternal
                  ? t.isPrivate
                    ? 'Private Tab'
                    : 'New Tab'
                  : getDisplayHost(nextUrl),
                isInternal,
              }
            : t
        )
      );
    },
    [activeTab, isDesktop, navStacks]
  );

  const handleReload = useCallback(() => {
    if (!activeTab) return;
    if (isDesktop) {
      desktopBridge.reload(activeTab.id).catch(() => {});
      return;
    }
    if (activeTab.isInternal) return;
    setTabs((prev) =>
      prev.map((t) => (t.id === activeTab.id ? { ...t, isLoading: true } : t))
    );
    window.setTimeout(() => {
      setTabs((prev) =>
        prev.map((t) => (t.id === activeTab.id ? { ...t, isLoading: false } : t))
      );
    }, 220);
  }, [activeTab, isDesktop]);

  const handleGoHome = useCallback(() => {
    if (!activeTab) return;
    if (isDesktop) {
      desktopBridge.goHome(activeTab.id).catch(() => {});
      return;
    }
    handleNavigate(store.settings.homepage || NEWTAB_URL, activeTab.id);
  }, [activeTab, isDesktop, handleNavigate, store.settings.homepage]);

  const handleOpenSettings = useCallback((section: SettingsSection = 'appearance') => {
    setActivePopover(null);
    setBookmarkMenu(null);
    setDrawer(null);
    setDownloadsOpen(false);
    setSettingsSection(section);
    setSettingsOpen(true);
  }, []);

  const handleOpenDownloads = useCallback(() => {
    setActivePopover(null);
    setBookmarkMenu(null);
    setDrawer(null);
    setSettingsOpen(false);
    setDownloadsOpen(true);
  }, []);

  const handleToggleBookmark = useCallback(
    (anchor?: PopoverAnchor) => {
      if (!activeTab || activeTab.isInternal) return;
      const existing = store.bookmarks.find((b) => b.url === activeTab.url);
      if (existing) {
        setBookmarkEditor({
          mode: 'edit',
          bookmarkId: existing.id,
          title: existing.title,
          url: existing.url,
          folder: existing.folder,
        });
        setPopoverAnchor(anchor ?? null);
        setActivePopover('bookmark');
        return;
      }
      if (isDesktop) {
        desktopBridge
          .addBookmark(activeTab.title, activeTab.url)
          .then((nextStore) => {
            setStore(nextStore);
            const created = nextStore.bookmarks.find((b) => b.url === activeTab.url);
            setBookmarkEditor({
              mode: 'edit',
              bookmarkId: created?.id,
              title: created?.title ?? activeTab.title,
              url: created?.url ?? activeTab.url,
              folder: created?.folder,
            });
            setPopoverAnchor(anchor ?? null);
            setActivePopover('bookmark');
          })
          .catch(() => {});
        return;
      }
      const newId = `bm-${Date.now()}`;
      setStore((prev) => ({
        ...prev,
        bookmarks: [
          {
            id: newId,
            title: activeTab.title,
            url: activeTab.url,
            createdAt: Date.now(),
          },
          ...prev.bookmarks,
        ],
      }));
      setBookmarkEditor({
        mode: 'edit',
        bookmarkId: newId,
        title: activeTab.title,
        url: activeTab.url,
      });
      setPopoverAnchor(anchor ?? null);
      setActivePopover('bookmark');
      setNotice('Saved to Bookmarks');
    },
    [activeTab, isDesktop, store.bookmarks]
  );

  const handleAddBookmarkFromBar = useCallback((anchor?: PopoverAnchor) => {
    setBookmarkEditor({
      mode: 'create',
      title: '',
      url: 'https://',
    });
    setPopoverAnchor(anchor ?? null);
    setActivePopover('bookmark');
  }, []);

  const handleRemoveBookmarkById = useCallback(
    (id: string) => {
      if (isDesktop) {
        desktopBridge.removeBookmark(id).then(setStore).catch(() => {});
      } else {
        setStore((prev) => ({
          ...prev,
          bookmarks: prev.bookmarks.filter((b) => b.id !== id),
        }));
      }
      setNotice('Bookmark removed');
    },
    [isDesktop]
  );

  const handleReorderBookmark = useCallback((sourceId: string, targetId: string) => {
    setStore((prev) => ({
      ...prev,
      bookmarks: reorderBookmarks(prev.bookmarks, sourceId, targetId),
    }));
  }, []);

  const handleSaveBookmark = useCallback(
    (data: { title: string; url: string; folder?: string }) => {
      const normalizedUrl = data.url.includes('://') ? data.url : `https://${data.url}`;
      if (bookmarkEditor?.mode === 'edit' && bookmarkEditor.bookmarkId) {
        const targetId = bookmarkEditor.bookmarkId;
        setStore((prev) => ({
          ...prev,
          bookmarks: prev.bookmarks.map((bm) =>
            bm.id === targetId
              ? {
                  ...bm,
                  title: data.title.trim() || bm.title,
                  url: normalizedUrl,
                  folder: data.folder?.trim() || undefined,
                }
              : bm
          ),
        }));
        setNotice('Bookmark updated');
        return;
      }
      if (isDesktop) {
        desktopBridge
          .addBookmark(data.title, normalizedUrl)
          .then(setStore)
          .catch(() => {});
      } else {
        setStore((prev) => ({
          ...prev,
          bookmarks: [
            {
              id: `bm-${Date.now()}`,
              title: data.title.trim() || normalizedUrl,
              url: normalizedUrl,
              createdAt: Date.now(),
              folder: data.folder?.trim() || undefined,
            },
            ...prev.bookmarks,
          ],
        }));
      }
      setNotice('Bookmark added');
    },
    [bookmarkEditor, isDesktop]
  );

  const handleCreateBookmarkDirect = useCallback(
    (data: { title: string; url: string; folder?: string }) => {
      const normalizedUrl = data.url.includes('://') ? data.url : `https://${data.url}`;
      if (isDesktop) {
        desktopBridge.addBookmark(data.title, normalizedUrl).then(setStore).catch(() => {});
      } else {
        setStore((prev) => ({
          ...prev,
          bookmarks: [
            {
              id: `bm-${Date.now()}`,
              title: data.title.trim() || normalizedUrl,
              url: normalizedUrl,
              createdAt: Date.now(),
              folder: data.folder?.trim() || undefined,
            },
            ...prev.bookmarks,
          ],
        }));
      }
      setNotice('Bookmark added');
    },
    [isDesktop]
  );

  const handleUpdateBookmark = useCallback(
    (id: string, title: string, folder?: string, url?: string) => {
      setStore((prev) => ({
        ...prev,
        bookmarks: prev.bookmarks.map((bm) =>
          bm.id === id
            ? {
                ...bm,
                title: title.trim() || bm.title,
                url: url?.trim()
                  ? url.trim().includes('://')
                    ? url.trim()
                    : `https://${url.trim()}`
                  : bm.url,
                folder: folder?.trim() || undefined,
              }
            : bm
        ),
      }));
      setNotice('Bookmark updated');
    },
    []
  );

  const handleExportBookmarks = useCallback(
    (format: 'html' | 'json') => {
      const fileName =
        format === 'html' ? 'diynosk-bookmarks.html' : 'diynosk-bookmarks.json';
      const content =
        format === 'html'
          ? exportBookmarksToNetscapeHtml(store.bookmarks)
          : exportBookmarksToJson(store.bookmarks);
      const mime = format === 'html' ? 'text/html' : 'application/json';
      triggerFileDownload(content, fileName, mime);
      const byteSize = new Blob([content]).size;
      setDownloads((prev) => [
        createTrackedDownload({
          url: `diynosk://export/${fileName}`,
          fileName,
          totalBytes: byteSize,
          mimeType: mime,
          sourceLabel: 'Export',
          status: 'completed',
        }),
        ...prev,
      ]);
      setNotice(`Exported ${store.bookmarks.length} bookmarks to ${fileName}`);
    },
    [store.bookmarks]
  );

  const handleImportBookmarks = useCallback(
    (rawContent: string, fileName: string) => {
      const imported = parseImportedBookmarks(rawContent);
      if (imported.length === 0) {
        setNotice(`No valid bookmarks found in ${fileName}`);
        return;
      }
      setStore((prev) => {
        const existing = new Set(prev.bookmarks.map((b) => b.url));
        const fresh = imported.filter((b) => !existing.has(b.url));
        return { ...prev, bookmarks: [...fresh, ...prev.bookmarks] };
      });
      setNotice(`Imported bookmarks from ${fileName}`);
    },
    []
  );

  const handleSaveToReadingList = useCallback(() => {
    if (!activeTab || activeTab.isInternal) return;
    setStore((prev) => {
      const list = prev.readingList ?? [];
      if (list.some((r) => r.url === activeTab.url)) {
        setNotice('Already in Reading List');
        return prev;
      }
      setNotice('Saved to Reading List');
      return {
        ...prev,
        readingList: [
          {
            id: `rl-${Date.now()}`,
            title: activeTab.title,
            url: activeTab.url,
            addedAt: Date.now(),
            isRead: false,
          },
          ...list,
        ],
      };
    });
  }, [activeTab]);

  const handleToggleReadingListCurrent = useCallback(() => {
    if (!activeTab || activeTab.isInternal) return;
    setStore((prev) => {
      const list = prev.readingList ?? [];
      if (list.some((r) => r.url === activeTab.url)) {
        setNotice('Removed from Reading List');
        return {
          ...prev,
          readingList: list.filter((r) => r.url !== activeTab.url),
        };
      }
      setNotice('Saved to Reading List');
      return {
        ...prev,
        readingList: [
          {
            id: `rl-${Date.now()}`,
            title: activeTab.title,
            url: activeTab.url,
            addedAt: Date.now(),
            isRead: false,
          },
          ...list,
        ],
      };
    });
  }, [activeTab]);

  const handleDeleteHistoryByHost = useCallback((rawHost: string) => {
    const cleanHost = normalizeHost(rawHost);
    if (!cleanHost) return;
    setStore((prev) => {
      const nextHistory = prev.history.filter((h) => {
        const host = normalizeHost(h.url);
        return host !== cleanHost && !host.endsWith(`.${cleanHost}`);
      });
      const removed = prev.history.length - nextHistory.length;
      setNotice(
        removed > 0
          ? `Deleted ${removed} history entr${removed === 1 ? 'y' : 'ies'} from ${cleanHost}`
          : `No history entries found for ${cleanHost}`
      );
      return { ...prev, history: nextHistory };
    });
  }, []);

  const handleUpdateSettings = useCallback(
    (patch: Partial<BrowserSettings>) => {
      const nextSettings: BrowserSettings = { ...store.settings, ...patch };
      setStore((prev) => ({ ...prev, settings: nextSettings }));
      if (isDesktop) {
        desktopBridge
          .updateSettings(nextSettings)
          .then((nextStore) => setStore(nextStore))
          .catch(() => {});
      }
    },
    [isDesktop, store.settings]
  );

  const handleSelectSpace = useCallback(
    (nextSpaceId: string) => {
      const safeSpace = sanitizeSpaceId(nextSpaceId);
      if (safeSpace === activeSpaceId) return;
      handleUpdateSettings({ activeSpaceId: safeSpace });
      if (splitTabId) {
        const currentSplit = tabs.find((t) => t.id === splitTabId);
        if (!currentSplit || sanitizeSpaceId(currentSplit.spaceId) !== safeSpace) {
          setSplitTabId(null);
        }
      }
      const existing = tabs.find((t) => sanitizeSpaceId(t.spaceId) === safeSpace);
      if (existing) {
        handleSelectTab(existing.id);
      } else {
        handleNewTab(false, NEWTAB_URL, safeSpace);
      }
      const label = spaces.find((s) => s.id === safeSpace)?.name ?? safeSpace;
      setNotice(
        isDesktop
          ? `Switched to ${label} Space (isolated profile)`
          : `Switched to ${label} Space`
      );
    },
    [activeSpaceId, handleNewTab, handleSelectTab, handleUpdateSettings, isDesktop, spaces, splitTabId, tabs]
  );

  const handleOpenPanel = useCallback(
    (panelId: string) => {
      if (panelOpen && activePanelId === panelId) {
        setPanelOpen(false);
        return;
      }
      setActivePanelId(panelId);
      setPanelOpen(true);
    },
    [activePanelId, panelOpen]
  );

  const handleAddWebPanel = useCallback(
    (panel: WebPanelItem) => {
      const current = store.settings.webPanels ?? DEFAULT_WEB_PANELS;
      handleUpdateSettings({ webPanels: [...current, panel] });
      setNotice(`Pinned ${panel.title} to side panel`);
    },
    [handleUpdateSettings, store.settings.webPanels]
  );

  const handleRemoveWebPanel = useCallback(
    (panelId: string) => {
      const current = store.settings.webPanels ?? DEFAULT_WEB_PANELS;
      const next = current.filter((p) => p.id !== panelId);
      handleUpdateSettings({ webPanels: next });
      if (activePanelId === panelId) {
        setActivePanelId(next[0]?.id ?? null);
      }
    },
    [activePanelId, handleUpdateSettings, store.settings.webPanels]
  );

  const handleOpenPeekInSplit = useCallback(
    (url: string) => {
      if (isDesktop) {
        handleNewTab(false, url);
        return;
      }
      const created = createPreviewTab(url, false, activeSpaceId);
      setTabs((prev) => [...prev, created]);
      setNavStacks((prev) => ({
        ...prev,
        [created.id]: { entries: [url], index: 0 },
      }));
      setSplitTabId(created.id);
    },
    [activeSpaceId, handleNewTab, isDesktop]
  );

  const handleAddExtension = useCallback(
    (ext: BrowserExtensionItem) => {
      setStore((prev) => ({
        ...prev,
        extensions: [...(prev.extensions ?? []), ext],
      }));
      setNotice(`Loaded extension: ${ext.name} v${ext.version}`);
    },
    []
  );

  const handleToggleExtension = useCallback(
    (id: string) => {
      const currentList = store.extensions ?? [];
      const target = currentList.find((ext) => ext.id === id);
      const nextList = toggleExtensionById(currentList, id);
      const willEnable = target ? !target.enabled : false;

      if (isDesktop && target && target.source !== 'builtin') {
        desktopBridge.toggleExtension(id).then(setStore).catch(() => {});
      }

      setStore((prev) => {
        let nextSettings = prev.settings;
        if (target?.effectKey === 'cookie-reject') {
          const lists = prev.settings.enabledFilterLists ?? [
            'easylist-ads' as const,
            'easyprivacy-trackers' as const,
            'social-trackers' as const,
            'annoyances-cookies' as const,
          ];
          const updatedLists = willEnable
            ? lists.includes('annoyances-cookies')
              ? lists
              : [...lists, 'annoyances-cookies' as const]
            : lists.filter((item) => item !== 'annoyances-cookies');
          nextSettings = { ...prev.settings, enabledFilterLists: updatedLists };
        }
        return { ...prev, extensions: nextList, settings: nextSettings };
      });

      if (target) {
        setNotice(`${target.name} ${willEnable ? 'enabled' : 'disabled'}`);
      }
    },
    [isDesktop, store.extensions]
  );

  const handleToggleExtensionPin = useCallback(
    (id: string) => {
      const currentList = store.extensions ?? [];
      const target = currentList.find((ext) => ext.id === id);
      if (isDesktop && target && target.source !== 'builtin') {
        desktopBridge.toggleExtensionPin(id).then(setStore).catch(() => {});
      }
      setStore((prev) => ({
        ...prev,
        extensions: toggleExtensionPinById(prev.extensions ?? [], id),
      }));
    },
    [isDesktop, store.extensions]
  );

  const handleRemoveExtension = useCallback(
    (id: string) => {
      const currentList = store.extensions ?? [];
      const target = currentList.find((ext) => ext.id === id);
      if (!target || target.source === 'builtin') return;
      if (isDesktop) {
        desktopBridge.removeExtension(id).then(setStore).catch(() => {});
      }
      setStore((prev) => ({
        ...prev,
        extensions: removeExtensionById(prev.extensions ?? [], id),
      }));
      setNotice(`Removed extension: ${target.name}`);
    },
    [isDesktop, store.extensions]
  );

  const handleInstallChromeExtension = useCallback(
    (
      rawInput: string,
      meta?: Partial<FeaturedChromeExtension>
    ): { error: string | null; fileName: string | null } => {
      const { extension, crxUrl, fileName, error } = createWebStoreExtensionItem(rawInput, meta);
      if (error || !extension || !crxUrl || !fileName) {
        return { error: error ?? 'Invalid Chrome Web Store URL or extension ID.', fileName: null };
      }

      if (isDesktop) {
        desktopBridge
          .installChromeExtension(rawInput, meta?.name)
          .then((nextStore) => {
            setStore(nextStore);
            setNotice(`Queued ${extension.name} from Chrome Web Store`);
          })
          .catch(() => {
            setNotice(`Could not queue Chrome Web Store download for ${extension.name}`);
          });
      }

      setStore((prev) => {
        const list = prev.extensions ?? [];
        const exists = list.some((item) => item.id === extension.id);
        return {
          ...prev,
          extensions: exists
            ? list.map((item) => (item.id === extension.id ? { ...item, ...extension } : item))
            : [...list, extension],
        };
      });

      if (!isDesktop) {
        setDownloads((prev) => [
          createTrackedDownload({
            url: crxUrl,
            fileName,
            totalBytes: meta?.estimatedBytes ?? 4_200_000,
            mimeType: 'application/x-chrome-extension',
            sourceLabel: 'Chrome Web Store',
            status: 'downloading',
          }),
          ...prev,
        ]);
      }

      setNotice(`Downloading ${extension.name} from Chrome Web Store…`);
      return { error: null, fileName };
    },
    [isDesktop]
  );

  const handleStartDownloadUrl = useCallback(
    (rawUrl: string) => {
      if (extractChromeExtensionId(rawUrl)) {
        handleInstallChromeExtension(rawUrl);
        return;
      }
      const host = getDisplayHost(rawUrl);
      const tracked = createTrackedDownload({
        url: rawUrl,
        sourceLabel: host || 'Web',
        totalBytes: 14_500_000,
        status: 'downloading',
      });
      setDownloads((prev) => [tracked, ...prev]);
      setNotice(`Started downloading ${tracked.fileName}`);
    },
    [handleInstallChromeExtension]
  );

  const handlePauseDownload = useCallback(
    (id: string) => {
      setDownloads((prev) => pauseDownloadById(prev, id));
      if (isDesktop) {
        desktopBridge.updateDownloadStatus(id, 'paused').catch(() => {});
      }
    },
    [isDesktop]
  );

  const handleResumeDownload = useCallback(
    (id: string) => {
      setDownloads((prev) => resumeDownloadById(prev, id));
      if (isDesktop) {
        desktopBridge.updateDownloadStatus(id, 'downloading').catch(() => {});
      }
    },
    [isDesktop]
  );

  const handleCancelDownload = useCallback(
    (id: string) => {
      setDownloads((prev) => cancelDownloadById(prev, id));
      if (isDesktop) {
        desktopBridge.updateDownloadStatus(id, 'canceled').catch(() => {});
      }
    },
    [isDesktop]
  );

  const handleRetryDownload = useCallback(
    (id: string) => {
      setDownloads((prev) => retryDownloadById(prev, id));
      if (isDesktop) {
        desktopBridge.updateDownloadStatus(id, 'downloading').catch(() => {});
      }
    },
    [isDesktop]
  );

  const handlePauseAllDownloads = useCallback(() => {
    setDownloads((prev) =>
      prev.map((item) =>
        item.status === 'downloading' ? { ...item, status: 'paused', speedBytesPerSec: 0 } : item
      )
    );
    setNotice('Paused active downloads');
  }, []);

  const handleResumeAllDownloads = useCallback(() => {
    setDownloads((prev) =>
      prev.map((item) =>
        item.status === 'paused' ? { ...item, status: 'downloading', error: undefined } : item
      )
    );
    setNotice('Resumed paused downloads');
  }, []);

  const handleClearCompletedDownloads = useCallback(() => {
    setDownloads((prev) => clearCompletedDownloads(prev));
    setNotice('Cleared finished downloads');
  }, []);

  const handleClearAllDownloads = useCallback(() => {
    if (isDesktop) {
      desktopBridge.clearDownloads().then(() => setDownloads([])).catch(() => {});
    } else {
      setDownloads([]);
    }
    setNotice('Cleared download history');
  }, [isDesktop]);

  const handleRemoveDownload = useCallback(
    (id: string) => {
      setDownloads((prev) => prev.filter((dl) => dl.id !== id));
      if (isDesktop) {
        desktopBridge.removeDownload(id).catch(() => {});
      }
    },
    [isDesktop]
  );

  const handleToggleSiteShieldsPause = useCallback(
    (host: string) => {
      const current = store.settings.shieldsPausedHosts ?? [];
      const paused = isHostPaused(host, current);
      const next = paused
        ? current.filter((h) => h !== host)
        : [...current, host];
      handleUpdateSettings({ shieldsPausedHosts: next });
      setNotice(
        paused
          ? `Shields resumed for ${host}`
          : `Shields paused for ${host}`
      );
    },
    [handleUpdateSettings, store.settings.shieldsPausedHosts]
  );

  const handleUpdateSitePermission = useCallback(
    (rule: SitePermissionRule) => {
      if (isDesktop) {
        desktopBridge.updateSitePermission(rule).then(setStore).catch(() => {});
        return;
      }
      setStore((prev) => ({
        ...prev,
        sitePermissions: [
          ...prev.sitePermissions.filter((r) => r.origin !== rule.origin),
          rule,
        ],
      }));
    },
    [isDesktop]
  );

  const handleRemoveSitePermission = useCallback((origin: string) => {
    setStore((prev) => ({
      ...prev,
      sitePermissions: prev.sitePermissions.filter((r) => r.origin !== origin),
    }));
    setNotice('Reset site permissions');
  }, []);

  const handleConfirmClearData = useCallback(
    (payload: ClearDataPayload) => {
      const cutoff = filterCutoffForTimeRange(payload.timeRange);
      if (isDesktop && payload.timeRange === 'all') {
        desktopBridge
          .clearBrowsingData({
            clearHistory: payload.clearHistory,
            clearDownloads: payload.clearDownloads,
            clearPermissions: payload.clearPermissions,
            clearClosedTabs: payload.clearClosedTabs,
          })
          .then(setStore)
          .catch(() => {});
        if (payload.clearDownloads) setDownloads([]);
        if (payload.clearReadingList) {
          setStore((prev) => ({ ...prev, readingList: [] }));
        }
        setNotice('Selected browsing data cleared');
        return;
      }

      setStore((prev) => ({
        ...prev,
        history: payload.clearHistory
          ? cutoff === 0
            ? []
            : prev.history.filter((h) => h.visitedAt < cutoff)
          : prev.history,
        sitePermissions: payload.clearPermissions ? [] : prev.sitePermissions,
        readingList: payload.clearReadingList
          ? cutoff === 0
            ? []
            : (prev.readingList ?? []).filter((r) => r.addedAt < cutoff)
          : prev.readingList,
      }));
      if (payload.clearDownloads) {
        setDownloads((prev) =>
          cutoff === 0 ? [] : prev.filter((d) => d.startedAt < cutoff)
        );
      }
      if (payload.clearClosedTabs) {
        setRecentlyClosed((prev) =>
          cutoff === 0 ? [] : prev.filter((c) => c.closedAt < cutoff)
        );
      }
      setNotice('Selected browsing data cleared');
    },
    [isDesktop]
  );

  const handleAddPin = useCallback(
    (title: string, rawUrl: string, accent: string) => {
      if (isDesktop) {
        desktopBridge
          .savePinnedSite(title, rawUrl, accent)
          .then((nextStore) => setStore(nextStore))
          .catch(() => {});
        return;
      }
      const resolved = resolveOmniboxInput(rawUrl, store.settings.searchEngine);
      if (resolved === NEWTAB_URL) {
        setNotice('Shortcut URL must use http or https');
        return;
      }
      setStore((prev) => ({
        ...prev,
        pinnedSites: [
          ...prev.pinnedSites,
          { id: `pin-${Date.now()}`, title, url: resolved, accent },
        ],
      }));
    },
    [isDesktop, store.settings.searchEngine]
  );

  const handleUpdatePin = useCallback(
    (id: string, title: string, rawUrl: string, accent: string) => {
      const resolved = resolveOmniboxInput(rawUrl, store.settings.searchEngine);
      if (resolved === NEWTAB_URL) {
        setNotice('Shortcut URL must use http or https');
        return;
      }
      setStore((prev) => ({
        ...prev,
        pinnedSites: prev.pinnedSites.map((p) =>
          p.id === id ? { ...p, title: title.trim() || p.title, url: resolved, accent } : p
        ),
      }));
      setNotice('Shortcut updated');
    },
    [store.settings.searchEngine]
  );

  const handleRemovePin = useCallback(
    (id: string) => {
      if (isDesktop) {
        desktopBridge
          .removePinnedSite(id)
          .then((nextStore) => setStore(nextStore))
          .catch(() => {});
        return;
      }
      setStore((prev) => ({
        ...prev,
        pinnedSites: prev.pinnedSites.filter((p) => p.id !== id),
      }));
    },
    [isDesktop]
  );

  const handleCopyText = useCallback((text: string, label: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setNotice(label);
  }, []);

  const refreshVaultState = useCallback(async () => {
    if (!isDesktop) {
      setVaultStatus({
        available: false,
        entryCount: 0,
        backend: 'Web preview (storage disabled)',
        error: null,
      });
      setVaultEntries([]);
      return;
    }
    try {
      const status = await desktopBridge.vaultStatus();
      setVaultStatus(status);
      if (status.available) {
        const meta = await desktopBridge.vaultListMetadata();
        setVaultEntries(meta);
      } else {
        setVaultEntries([]);
      }
    } catch {
      setVaultStatus({
        available: false,
        entryCount: 0,
        backend: 'Windows Credential Manager (DPAPI)',
        error: 'Unable to query OS credential store.',
      });
      setVaultEntries([]);
    }
  }, [isDesktop]);

  // Purge any legacy localStorage/sessionStorage vault keys on startup and load desktop vault metadata
  useEffect(() => {
    purgeLegacyVaultStorage();
    void refreshVaultState();
  }, [refreshVaultState]);

  const handleSaveVaultEntry = useCallback(
    async (entry: VaultEntryInput) => {
      if (!isDesktop || !vaultStatus.available) {
        throw new Error('OS credential store vault is unavailable.');
      }
      await desktopBridge.vaultSaveEntry(entry);
      await refreshVaultState();
      setNotice(entry.id ? 'Login updated in OS vault' : 'Login saved to OS vault');
    },
    [isDesktop, refreshVaultState, vaultStatus.available]
  );

  const handleDeleteVaultEntry = useCallback(
    async (id: string) => {
      if (!isDesktop || !vaultStatus.available) {
        throw new Error('OS credential store vault is unavailable.');
      }
      await desktopBridge.vaultDeleteEntry(id);
      await refreshVaultState();
      setNotice('Login removed from vault');
    },
    [isDesktop, refreshVaultState, vaultStatus.available]
  );

  const handleRevealVaultPassword = useCallback(
    async (id: string) => {
      if (!isDesktop || !vaultStatus.available) {
        throw new Error('OS credential store vault is unavailable.');
      }
      return desktopBridge.vaultRevealPassword(id);
    },
    [isDesktop, vaultStatus.available]
  );

  const handleCopyVaultPassword = useCallback(
    async (id: string) => {
      const secret = await handleRevealVaultPassword(id);
      navigator.clipboard?.writeText(secret).catch(() => {});
      setNotice('Password copied to clipboard');
    },
    [handleRevealVaultPassword]
  );

  const handleImportPasswordsCsv = useCallback(
    async (rawCsv: string) => {
      if (!isDesktop || !vaultStatus.available) {
        throw new Error('Import requires the Windows desktop app with OS credential store.');
      }
      const result = await desktopBridge.vaultImportCsv(rawCsv);
      await refreshVaultState();
      setNotice(
        result.added > 0
          ? `Imported ${result.added} ${result.added === 1 ? 'login' : 'logins'}`
          : 'No new logins to import'
      );
      return result;
    },
    [isDesktop, refreshVaultState, vaultStatus.available]
  );

  const handleWipeVault = useCallback(async () => {
    if (!isDesktop) return;
    await desktopBridge.vaultWipe();
    await refreshVaultState();
    setNotice('Encrypted password vault erased');
  }, [isDesktop, refreshVaultState]);

  const loadGmailInbox = useCallback(async (tokenOverride?: string | null) => {
    const token = tokenOverride ?? getGoogleAccessToken();
    if (!token) {
      setGmailSnapshot(null);
      setGmailError('Session expired. Sign in again.');
      return;
    }
    setGmailLoading(true);
    setGmailError(null);
    try {
      const snapshot = await fetchGmailInboxSnapshot(token);
      setGmailSnapshot(snapshot);
    } catch (err) {
      const status = (err as { status?: number })?.status;
      if (status === 401) {
        setGmailSnapshot(null);
        setGmailError('Gmail session expired. Sign in again.');
      } else {
        setGmailError(err instanceof Error ? err.message : 'Unable to load Gmail inbox.');
      }
    } finally {
      setGmailLoading(false);
    }
  }, []);

  useEffect(() => {
    return initGoogleAuth(
      (user, token) => {
        setGoogleUser({
          email: user.email,
          displayName: user.displayName,
          photoURL: user.photoURL,
        });
        loadGmailInbox(token).catch(() => {});
      },
      () => {
        setGoogleUser(null);
        setGmailSnapshot(null);
        setGmailError(null);
      }
    );
  }, [loadGmailInbox]);

  const handleGoogleSignIn = useCallback(async () => {
    setGoogleSigningIn(true);
    setGmailError(null);
    try {
      const { user, accessToken } = await signInWithGoogleAccount();
      setGoogleUser({
        email: user.email,
        displayName: user.displayName,
        photoURL: user.photoURL,
      });
      setNotice(user.email ? `Signed in as ${user.email}` : 'Signed in with Google');
      await loadGmailInbox(accessToken);
    } catch (err) {
      const msg = formatGoogleAuthError(err);
      setGmailError(msg);
      setNotice(msg);
    } finally {
      setGoogleSigningIn(false);
    }
  }, [loadGmailInbox]);

  const handleGoogleSignOut = useCallback(async () => {
    await signOutGoogleAccount().catch(() => {});
    setGoogleUser(null);
    setGmailSnapshot(null);
    setGmailError(null);
    setNotice('Signed out of Google');
  }, []);

  const handleAutofillEntry = useCallback(
    async (entry: VaultEntryMetadata) => {
      const secret = await handleRevealVaultPassword(entry.id);
      navigator.clipboard?.writeText(secret).catch(() => {});
      setNotice(`Ready to fill ${entry.siteName} — password copied`);
    },
    [handleRevealVaultPassword]
  );

  const handleToggleFullscreen = useCallback(() => {
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else {
      document.documentElement.requestFullscreen?.().catch(() => {
        setNotice('Fullscreen is blocked by the current preview frame');
      });
    }
  }, []);

  const handleCopyCleanUrl = useCallback(() => {
    if (!activeTab || activeTab.isInternal) return;
    const clean = getCleanUrl(activeTab.url);
    navigator.clipboard?.writeText(clean).catch(() => {});
    setNotice(
      clean !== activeTab.url
        ? 'Copied clean link (tracking params stripped)'
        : 'Copied page link'
    );
  }, [activeTab]);

  const handlePasteAndGo = useCallback(async () => {
    try {
      const raw = await navigator.clipboard?.readText();
      const trimmed = raw?.trim();
      if (!trimmed) {
        setNotice('Clipboard is empty');
        return;
      }
      handleNavigate(trimmed);
    } catch {
      omniboxRef.current?.focus();
      setNotice('Clipboard access blocked — press Ctrl+V in the address bar');
    }
  }, [handleNavigate]);

  const handleExportSettingsBackup = useCallback(() => {
    const payload = buildSettingsBackupPayload(store);
    const json = JSON.stringify(payload, null, 2);
    const stamp = new Date().toISOString().slice(0, 10);
    triggerFileDownload(json, `dwok-settings-backup-${stamp}.json`, 'application/json');
    setNotice('Exported settings backup (.json)');
  }, [store]);

  const handleImportSettingsBackup = useCallback(
    (rawJson: string, fileName: string) => {
      try {
        const parsed = JSON.parse(rawJson);
        const result = sanitizeSettingsBackup(parsed);
        if (!result) {
          setNotice('Invalid Dwok backup file');
          return;
        }
        setStore((prev) => ({
          ...prev,
          settings: result.settings
            ? { ...prev.settings, ...result.settings }
            : prev.settings,
          bookmarks: result.bookmarks ?? prev.bookmarks,
        }));
        setNotice(`Restored settings from ${fileName}`);
      } catch {
        setNotice('Could not read backup JSON file');
      }
    },
    []
  );

  const handlePrintPage = useCallback(() => {
    if (!activeTab || activeTab.isInternal) return;
    if (isDesktop) {
      desktopBridge.printTab(activeTab.id).catch(() => {});
      return;
    }
    window.print();
  }, [activeTab, isDesktop]);

  const handleExportPage = useCallback(
    (format: PageExportFormat) => {
      if (!activeTab || activeTab.isInternal) return;
      const slug = getDisplayHost(activeTab.url).replace(/[^a-zA-Z0-9.-]/g, '_') || 'page';
      const { content, ext, mime } = exportPageContent(activeTab.url, format);
      const fileName = `diynosk-${slug}-${format}.${ext}`;
      triggerFileDownload(content, fileName, mime);
      setDownloads((prev) => [
        createTrackedDownload({
          url: activeTab.url,
          fileName,
          totalBytes: new Blob([content]).size,
          mimeType: mime,
          sourceLabel: 'Export',
          status: 'completed',
        }),
        ...prev,
      ]);
      setNotice(`Exported page to ${fileName}`);
    },
    [activeTab]
  );

  const handleExportHistory = useCallback(
    (format: 'json' | 'csv') => {
      const fileName = `diynosk-history.${format}`;
      const content =
        format === 'json'
          ? exportHistoryToJson(store.history)
          : exportHistoryToCsv(store.history);
      const mime = format === 'json' ? 'application/json' : 'text/csv;charset=utf-8';
      triggerFileDownload(content, fileName, mime);
      setDownloads((prev) => [
        createTrackedDownload({
          url: `diynosk://export/${fileName}`,
          fileName,
          totalBytes: new Blob([content]).size,
          mimeType: mime,
          sourceLabel: 'Export',
          status: 'completed',
        }),
        ...prev,
      ]);
      setNotice(`Exported ${store.history.length} history entries to ${fileName}`);
    },
    [store.history]
  );

  const handleExportBlockedLogs = useCallback(() => {
    const fileName = 'diynosk-blocked-requests.json';
    const content = JSON.stringify(blockedLogs, null, 2);
    triggerFileDownload(content, fileName, 'application/json');
    setDownloads((prev) => [
      createTrackedDownload({
        url: `diynosk://export/${fileName}`,
        fileName,
        totalBytes: new Blob([content]).size,
        mimeType: 'application/json',
        sourceLabel: 'Export',
        status: 'completed',
      }),
      ...prev,
    ]);
    setNotice(`Exported ${blockedLogs.length} blocked request logs`);
  }, [blockedLogs]);

  const handleClearOriginData = useCallback(
    (origin: string, host: string) => {
      setStore((prev) => ({
        ...prev,
        sitePermissions: prev.sitePermissions.filter((r) => r.origin !== origin),
        history: prev.history.filter((h) => !h.url.startsWith(origin)),
        settings: {
          ...prev.settings,
          shieldsPausedHosts: (prev.settings.shieldsPausedHosts ?? []).filter(
            (h) => h !== host
          ),
          siteRules: (prev.settings.siteRules ?? []).filter((r) => r.host !== host),
        },
      }));
      setNotice(`Reset data and permissions for ${host}`);
    },
    []
  );

  const handleShredHost = useCallback(
    (rawHost: string) => {
      const cleanHost = normalizeHost(rawHost);
      if (!cleanHost) return;
      const matchesHost = (url: string) => {
        const h = normalizeHost(url);
        return h === cleanHost || h.endsWith(`.${cleanHost}`);
      };

      setStore((prev) => ({
        ...prev,
        history: prev.history.filter((h) => !matchesHost(h.url)),
        sitePermissions: prev.sitePermissions.filter((r) => !matchesHost(r.origin)),
        settings: {
          ...prev.settings,
          shieldsPausedHosts: (prev.settings.shieldsPausedHosts ?? []).filter(
            (h) => normalizeHost(h) !== cleanHost
          ),
          siteRules: (prev.settings.siteRules ?? []).filter(
            (r) => normalizeHost(r.host) !== cleanHost
          ),
        },
      }));

      setRecentlyClosed((prev) => prev.filter((item) => !matchesHost(item.url)));

      const matchingTabs = tabs.filter((t) => !t.isInternal && matchesHost(t.url));
      if (isDesktop) {
        matchingTabs.forEach((t) => desktopBridge.closeTab(t.id).catch(() => {}));
      } else if (matchingTabs.length > 0) {
        const killIds = new Set(matchingTabs.map((t) => t.id));
        if (splitTabId && killIds.has(splitTabId)) {
          setSplitTabId(null);
        }
        setTabs((prev) => {
          const next = prev.filter((t) => !killIds.has(t.id));
          if (next.length === 0 && store.settings.closeWindowOnLastTab !== false) {
            setActiveTabId(null);
            setWindowClosed(true);
            try {
              window.localStorage.removeItem(WEB_PREVIEW_SESSION_KEY);
            } catch {
              // Ignore storage errors
            }
            return [];
          }
          const nextSpaceTabs = next.filter(
            (t) => sanitizeSpaceId(t.spaceId) === activeSpaceId
          );
          if (nextSpaceTabs.length === 0) {
            const fallback = createPreviewTab(NEWTAB_URL, false, activeSpaceId);
            setActiveTabId(fallback.id);
            setNavStacks((stacks) => ({
              ...stacks,
              [fallback.id]: { entries: [NEWTAB_URL], index: 0 },
            }));
            return [...next, fallback];
          }
          if (activeTabId && killIds.has(activeTabId)) {
            setActiveTabId(nextSpaceTabs[0].id);
          }
          return next;
        });
      }

      setActivePopover(null);
      setNotice(
        matchingTabs.length > 0
          ? `Shredded ${cleanHost} data & closed ${matchingTabs.length} tab${matchingTabs.length === 1 ? '' : 's'}`
          : `Shredded data for ${cleanHost}`
      );
    },
    [activeSpaceId, activeTabId, isDesktop, splitTabId, store.settings.closeWindowOnLastTab, tabs]
  );

  const handleToggleSpeedreaderExcludedHost = useCallback((rawHost: string) => {
    const cleanHost = normalizeHost(rawHost);
    if (!cleanHost) return;
    setStore((prev) => {
      const current = prev.settings.speedreaderExcludedHosts ?? [];
      const exists = current.includes(cleanHost);
      const next = toggleHostInList(current, cleanHost);
      setNotice(
        exists
          ? `Speedreader auto-distill re-enabled for ${cleanHost}`
          : `Skipped Speedreader auto-distill for ${cleanHost}`
      );
      return {
        ...prev,
        settings: {
          ...prev.settings,
          speedreaderExcludedHosts: next,
        },
      };
    });
  }, []);

  const handleSaveSiteRuleForHost = useCallback(
    (host: string) => {
      const clean = normalizeHost(host);
      if (!clean) return;
      const rule: SiteRule = {
        host: clean,
        shieldsEnabled: store.settings.adblockEnabled,
        blockScripts: store.settings.blockScripts,
        fingerprintMode: store.settings.fingerprintProtection,
        httpsUpgrade: store.settings.httpsUpgrade,
      };
      handleUpdateSettings({
        siteRules: [
          ...(store.settings.siteRules ?? []).filter((r) => r.host !== clean),
          rule,
        ],
      });
      setNotice(`Saved custom rule for ${clean}`);
    },
    [
      handleUpdateSettings,
      store.settings.adblockEnabled,
      store.settings.blockScripts,
      store.settings.fingerprintProtection,
      store.settings.httpsUpgrade,
      store.settings.siteRules,
    ]
  );

  const handleRemoveSiteRuleForHost = useCallback(
    (host: string) => {
      handleUpdateSettings({
        siteRules: (store.settings.siteRules ?? []).filter((r) => r.host !== host),
      });
      setNotice(`Removed custom rule for ${host}`);
    },
    [handleUpdateSettings, store.settings.siteRules]
  );

  const handleResetBrowser = useCallback(() => {
    const fresh = createDefaultStore();
    setStore(fresh);
    setDownloads([]);
    setRecentlyClosed([]);
    setBlockedLogs([]);
    setGroups([]);
    if (isDesktop) {
      desktopBridge.updateSettings(fresh.settings).catch(() => {});
    } else {
      try {
        window.localStorage.removeItem(WEB_PREVIEW_STORAGE_KEY);
        window.localStorage.removeItem(WEB_PREVIEW_SESSION_KEY);
        window.localStorage.removeItem(WEB_PREVIEW_DOWNLOADS_KEY);
      } catch {
        // Ignore storage errors
      }
      const tab = createPreviewTab(NEWTAB_URL);
      setTabs([tab]);
      setActiveTabId(tab.id);
      setNavStacks({ [tab.id]: { entries: [NEWTAB_URL], index: 0 } });
    }
    setNotice('Browser reset to default settings');
  }, [isDesktop]);

  const storageUsageBytes = useMemo(() => {
    if (isDesktop) return JSON.stringify(store).length;
    try {
      const a = window.localStorage.getItem(WEB_PREVIEW_STORAGE_KEY)?.length ?? 0;
      const b = window.localStorage.getItem(WEB_PREVIEW_SESSION_KEY)?.length ?? 0;
      return a + b;
    } catch {
      return 0;
    }
  }, [isDesktop, store]);

  const handleSyncBounds = useCallback(
    (bounds: ContentBounds) => {
      if (!isDesktop) return;
      desktopBridge.syncContentBounds(bounds).catch(() => {});
    },
    [isDesktop]
  );

  const handleCheckUpdates = useCallback(async () => {
    setUpdateState({ status: 'checking' });
    const result = await checkForAppUpdates();
    setUpdateState(result);
  }, []);

  const handleInstallUpdate = useCallback(async () => {
    setUpdateState({ status: 'installing', message: 'Downloading signed update…' });
    const result = await installPendingUpdate();
    setUpdateState(result);
  }, []);

  const handleSyncMaxButtonRect = useCallback(
    (rect: ButtonRect | null) => {
      if (!isDesktop) return;
      desktopBridge.syncMaximizeButtonRect(rect).catch(() => {});
    },
    [isDesktop]
  );

  const runShortcut = useCallback(
    (action: ShortcutAction) => {
      switch (action) {
        case 'new-tab':
          handleNewTab(false);
          break;
        case 'new-private-tab':
          handleNewTab(true);
          break;
        case 'restore-tab':
          handleRestoreClosedTab(0);
          break;
        case 'close-tab':
          if (activeTabId) handleCloseTab(activeTabId);
          break;
        case 'focus-omnibox':
          omniboxRef.current?.focus();
          omniboxRef.current?.select();
          break;
        case 'reload':
          handleReload();
          break;
        case 'go-back':
          handleGoBack();
          break;
        case 'go-forward':
          handleGoForward();
          break;
        case 'toggle-sidebar':
          setSidebarOpen((prev) => !prev);
          break;
        case 'toggle-bookmarks-bar':
          handleUpdateSettings({
            bookmarksBarVisible: !store.settings.bookmarksBarVisible,
          });
          break;
        case 'toggle-history':
          setDrawer((prev) => (prev === 'history' ? null : 'history'));
          break;
        case 'toggle-downloads':
          setActivePopover(null);
          setBookmarkMenu(null);
          setDrawer(null);
          setSettingsOpen(false);
          setDownloadsOpen((prev) => !prev);
          break;
        case 'toggle-bookmark':
          handleToggleBookmark();
          break;
        case 'bookmark-all':
          handleBookmarkAllTabs();
          break;
        case 'tab-search':
          setTabSearchOpen((prev) => !prev);
          break;
        case 'find-in-page':
          setFindOpen(true);
          window.setTimeout(() => findInputRef.current?.focus(), 0);
          break;
        case 'clear-data':
          setClearDataOpen(true);
          break;
        case 'zoom-in':
          handleSetZoom(stepZoom(activeTab?.zoomLevel ?? 1, 1));
          break;
        case 'zoom-out':
          handleSetZoom(stepZoom(activeTab?.zoomLevel ?? 1, -1));
          break;
        case 'zoom-reset':
          handleSetZoom(1.0);
          break;
        case 'toggle-split':
          handleToggleSplit();
          break;
        case 'toggle-panel':
          setPanelOpen((prev) => !prev);
          break;
        case 'toggle-devtools':
          setDrawer((prev) => (prev === 'devtools' ? null : 'devtools'));
          break;
        case 'next-tab': {
          const nextId = cycleTabId(spaceTabs, activeTabId, 1);
          if (nextId) handleSelectTab(nextId);
          break;
        }
        case 'prev-tab': {
          const nextId = cycleTabId(spaceTabs, activeTabId, -1);
          if (nextId) handleSelectTab(nextId);
          break;
        }
        case 'print-page':
          handlePrintPage();
          break;
        case 'copy-clean-url':
          handleCopyCleanUrl();
          break;
        case 'open-settings':
          handleOpenSettings('appearance');
          break;
        case 'open-extensions':
          handleOpenSettings('extensions');
          break;
        case 'open-homepage':
          handleGoHome();
          break;
        case 'hard-reload':
          handleReload();
          setNotice('Reloaded page (bypass cache)');
          break;
        case 'open-bookmarks':
          handleOpenSettings('bookmarks');
          break;
        case 'open-passwords':
          handleOpenSettings('passwords');
          break;
        case 'save-page':
          handleExportPage('markdown');
          break;
        case 'toggle-fullscreen':
          handleToggleFullscreen();
          break;
        case 'open-shortcuts':
          setSettingsOpen(false);
          setDownloadsOpen(false);
          setDrawer('shortcuts');
          break;
        case 'open-profile':
          handleOpenSettings('profiles');
          break;
        case 'open-menu':
          setActivePopover((prev) => (prev === 'menu' ? null : 'menu'));
          break;
      }
    },
    [
      activeTab?.zoomLevel,
      activeTabId,
      handleBookmarkAllTabs,
      handleCloseTab,
      handleCopyCleanUrl,
      handleExportPage,
      handleGoBack,
      handleGoForward,
      handleGoHome,
      handleNewTab,
      handleOpenSettings,
      handlePrintPage,
      handleReload,
      handleRestoreClosedTab,
      handleSelectTab,
      handleSetZoom,
      handleToggleBookmark,
      handleToggleFullscreen,
      handleToggleSplit,
      handleUpdateSettings,
      spaceTabs,
      store.settings.bookmarksBarVisible,
    ]
  );

  const handleRunCommand = useCallback(
    (commandId: string) => {
      switch (commandId) {
        case 'cmd-new-private':
          handleNewTab(true);
          break;
        case 'cmd-sleep-inactive':
          handleSleepInactiveTabs();
          break;
        case 'cmd-bookmark-all':
          handleBookmarkAllTabs();
          break;
        case 'cmd-toggle-sidebar':
          setSidebarOpen((prev) => !prev);
          break;
        case 'cmd-toggle-panel':
          setPanelOpen((prev) => !prev);
          break;
        case 'cmd-toggle-reader':
          handleToggleReaderMode();
          break;
        case 'cmd-theme-light':
          handleUpdateSettings({ theme: 'light' });
          break;
        case 'cmd-theme-dark':
          handleUpdateSettings({ theme: 'diynosk-crimson', accentColor: '#C81E45' });
          break;
        case 'cmd-open-extensions':
          handleOpenSettings('extensions');
          break;
        case 'cmd-copy-clean-url':
          handleCopyCleanUrl();
          break;
        case 'cmd-export-md':
          handleExportPage('markdown');
          break;
        case 'cmd-export-txt':
          handleExportPage('text');
          break;
        case 'cmd-print-page':
          handlePrintPage();
          break;
        case 'cmd-open-inspector':
          setDrawer('devtools');
          break;
        case 'cmd-open-settings':
          handleOpenSettings('appearance');
          break;
        case 'cmd-open-passwords':
          handleOpenSettings('passwords');
          break;
        case 'cmd-open-bookmarks':
          handleOpenSettings('bookmarks');
          break;
        case 'cmd-open-shortcuts':
          setSettingsOpen(false);
          setDownloadsOpen(false);
          setDrawer('shortcuts');
          break;
        case 'cmd-toggle-fullscreen':
          handleToggleFullscreen();
          break;
        case 'cmd-clear-data':
          setClearDataOpen(true);
          break;
      }
    },
    [
      handleBookmarkAllTabs,
      handleCopyCleanUrl,
      handleExportPage,
      handleNewTab,
      handleOpenSettings,
      handlePrintPage,
      handleSleepInactiveTabs,
      handleToggleFullscreen,
      handleToggleReaderMode,
      handleUpdateSettings,
    ]
  );

  // Forwarded shortcuts emitted from Windows WebView2 child tabs
  useEffect(() => {
    if (!isDesktop) return;
    let mounted = true;
    let unlisten: (() => void) | undefined;
    desktopBridge
      .subscribeShortcut(({ action }) => runShortcut(action))
      .then((fn) => {
        if (mounted) {
          unlisten = fn;
        } else {
          fn();
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
      unlisten?.();
    };
  }, [isDesktop, runShortcut]);

  // Global keyboard shortcuts when the shell webview has focus
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const mod = event.ctrlKey || event.metaKey;
      const key = event.key.toLowerCase();

      if (key === 'escape') {
        if (peekUrl) {
          setPeekUrl(null);
          return;
        }
        if (bookmarkMenu) {
          setBookmarkMenu(null);
          return;
        }
        if (contextMenu) {
          setContextMenu(null);
          return;
        }
        if (activePopover) {
          setActivePopover(null);
          return;
        }
        if (settingsOpen) {
          setSettingsOpen(false);
          return;
        }
        if (downloadsOpen) {
          setDownloadsOpen(false);
          return;
        }
        if (clearDataOpen) {
          setClearDataOpen(false);
          return;
        }
        if (tabSearchOpen) {
          setTabSearchOpen(false);
          return;
        }
        if (findOpen) {
          setFindOpen(false);
          return;
        }
        if (drawer) {
          setDrawer(null);
          return;
        }
        if (panelOpen) {
          setPanelOpen(false);
          return;
        }
      }

      // Check user-customized keyboard shortcuts first (skip while editing bindings)
      if (!(settingsOpen && settingsSection === 'shortcuts')) {
        const customAction = findShortcutActionForEvent(
          event,
          store.settings.customShortcuts
        );
        if (customAction) {
          event.preventDefault();
          runShortcut(customAction);
          return;
        }
      }

      if (event.key === 'F1') {
        event.preventDefault();
        runShortcut('open-shortcuts');
        return;
      }

      if (event.key === 'F3') {
        event.preventDefault();
        runShortcut('find-in-page');
        return;
      }

      if (event.key === 'F6') {
        event.preventDefault();
        runShortcut('focus-omnibox');
        return;
      }

      if (event.key === 'F11') {
        event.preventDefault();
        runShortcut('toggle-fullscreen');
        return;
      }

      if (event.key === 'F12') {
        event.preventDefault();
        runShortcut('toggle-devtools');
        return;
      }

      if (event.key === 'F5') {
        event.preventDefault();
        runShortcut(mod || event.shiftKey ? 'hard-reload' : 'reload');
        return;
      }

      if (event.altKey && !mod) {
        if (event.key === 'ArrowLeft') {
          event.preventDefault();
          runShortcut('go-back');
          return;
        }
        if (event.key === 'ArrowRight') {
          event.preventDefault();
          runShortcut('go-forward');
          return;
        }
        if (event.key === 'Home') {
          event.preventDefault();
          runShortcut('open-homepage');
          return;
        }
        if (key === 'd') {
          event.preventDefault();
          runShortcut('focus-omnibox');
          return;
        }
        if (key === 'f' || key === 'e') {
          event.preventDefault();
          runShortcut('open-menu');
          return;
        }
      }

      if (!mod) return;

      // Chrome/Brave Ctrl+1..8 jumps to Nth tab, Ctrl+9 jumps to last tab
      if (!event.shiftKey && /^[1-9]$/.test(event.key) && orderedTabs.length > 0) {
        event.preventDefault();
        const num = Number(event.key);
        const target =
          num === 9
            ? orderedTabs[orderedTabs.length - 1]
            : orderedTabs[num - 1];
        if (target) handleSelectTab(target.id);
        return;
      }

      if (key === 't' && event.shiftKey) {
        event.preventDefault();
        runShortcut('restore-tab');
      } else if (key === 't') {
        event.preventDefault();
        runShortcut('new-tab');
      } else if (key === 'n' && event.shiftKey) {
        event.preventDefault();
        runShortcut('new-private-tab');
      } else if ((key === 'a' && event.shiftKey) || key === 'k') {
        event.preventDefault();
        runShortcut('tab-search');
      } else if (key === 'w' || event.key === 'F4') {
        event.preventDefault();
        runShortcut('close-tab');
      } else if (key === 'l') {
        event.preventDefault();
        runShortcut('focus-omnibox');
      } else if (key === 'r' && event.shiftKey) {
        event.preventDefault();
        runShortcut('hard-reload');
      } else if (key === 'r') {
        event.preventDefault();
        runShortcut('reload');
      } else if (key === 'b' && event.shiftKey) {
        event.preventDefault();
        runShortcut('toggle-bookmarks-bar');
      } else if (key === 'b') {
        event.preventDefault();
        runShortcut('toggle-sidebar');
      } else if (key === 'o' && event.shiftKey) {
        event.preventDefault();
        runShortcut('open-bookmarks');
      } else if (key === 'i' && event.shiftKey) {
        event.preventDefault();
        runShortcut('toggle-devtools');
      } else if (key === 'p' && event.shiftKey) {
        event.preventDefault();
        runShortcut('open-passwords');
      } else if (key === 'm' && event.shiftKey) {
        event.preventDefault();
        runShortcut('open-profile');
      } else if (key === 'h') {
        event.preventDefault();
        runShortcut('toggle-history');
      } else if (key === 'j') {
        event.preventDefault();
        runShortcut('toggle-downloads');
      } else if (key === 'd' && event.shiftKey) {
        event.preventDefault();
        runShortcut('bookmark-all');
      } else if (key === 'd') {
        event.preventDefault();
        runShortcut('toggle-bookmark');
      } else if (key === 's' && !event.shiftKey) {
        event.preventDefault();
        runShortcut('save-page');
      } else if (key === 'e' && !event.shiftKey) {
        event.preventDefault();
        runShortcut('toggle-panel');
      } else if (key === 'f' && !settingsOpen) {
        event.preventDefault();
        runShortcut('find-in-page');
      } else if (key === 'p') {
        event.preventDefault();
        runShortcut('print-page');
      } else if (key === 'c' && event.shiftKey) {
        event.preventDefault();
        runShortcut('copy-clean-url');
      } else if ((event.key === 'Delete' || event.key === 'Backspace') && event.shiftKey) {
        event.preventDefault();
        runShortcut('clear-data');
      } else if (key === '\\') {
        event.preventDefault();
        runShortcut('toggle-split');
      } else if (key === '=' || key === '+') {
        event.preventDefault();
        runShortcut('zoom-in');
      } else if (key === '-') {
        event.preventDefault();
        runShortcut('zoom-out');
      } else if (key === '0') {
        event.preventDefault();
        runShortcut('zoom-reset');
      } else if (key === ',') {
        event.preventDefault();
        runShortcut('open-settings');
      } else if (event.key === 'PageDown') {
        event.preventDefault();
        runShortcut('next-tab');
      } else if (event.key === 'PageUp') {
        event.preventDefault();
        runShortcut('prev-tab');
      } else if (event.key === 'Tab') {
        event.preventDefault();
        runShortcut(event.shiftKey ? 'prev-tab' : 'next-tab');
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activePopover,
    bookmarkMenu,
    clearDataOpen,
    contextMenu,
    drawer,
    downloadsOpen,
    findOpen,
    handleSelectTab,
    orderedTabs,
    panelOpen,
    peekUrl,
    runShortcut,
    settingsOpen,
    settingsSection,
    store.settings.customShortcuts,
    tabSearchOpen,
  ]);

  const contextTab = contextMenu
    ? tabs.find((t) => t.id === contextMenu.tabId) ?? null
    : null;
  const contextIdx = contextTab
    ? orderedTabs.findIndex((t) => t.id === contextTab.id)
    : -1;

  if (windowClosed && !isDesktop) {
    return (
      <div className="flex h-screen w-screen flex-col items-center justify-center bg-[var(--diynosk-bg)] px-6 text-center text-[var(--diynosk-text)]">
        <DwokLogo size={48} accentColor={store.settings.accentColor} className="mb-4" />
        <h1 className="text-lg font-semibold tracking-tight">Dwok window closed</h1>
        <p className="mt-1.5 max-w-xs text-xs text-[var(--diynosk-muted)]">
          Closing the last tab exits the window, just like Brave. Open a fresh window or reopen your last tab.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              const first = createPreviewTab(NEWTAB_URL, false, activeSpaceId);
              setTabs([first]);
              setActiveTabId(first.id);
              setNavStacks({ [first.id]: { entries: [NEWTAB_URL], index: 0 } });
              setWindowClosed(false);
            }}
            className="h-9 rounded-lg px-4 text-xs font-semibold text-white transition-opacity hover:opacity-90"
            style={{ backgroundColor: store.settings.accentColor }}
          >
            Open new window
          </button>
          {recentlyClosed.length > 0 && (
            <button
              type="button"
              onClick={() => {
                const target = recentlyClosed[0];
                setRecentlyClosed((prev) => prev.slice(1));
                const reopened = createPreviewTab(
                  target.url,
                  target.isPrivate,
                  activeSpaceId
                );
                reopened.title = target.title;
                setTabs([reopened]);
                setActiveTabId(reopened.id);
                setNavStacks({ [reopened.id]: { entries: [target.url], index: 0 } });
                setWindowClosed(false);
              }}
              className="h-9 rounded-lg border border-[var(--diynosk-border)] px-4 text-xs font-medium text-[var(--diynosk-text)] transition-colors hover:bg-[var(--diynosk-hover)]"
            >
              Reopen last tab
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-[var(--diynosk-bg)] text-[var(--diynosk-text)]">
      <WindowChrome
        tabs={spaceTabs}
        groups={groups}
        activeTabId={activeTabId}
        tabLayout={store.settings.tabLayout}
        sidebarOpen={sidebarOpen}
        accentColor={store.settings.accentColor}
        isDesktop={isDesktop}
        maxButtonHovered={maxButtonHovered}
        onSyncMaxButtonRect={handleSyncMaxButtonRect}
        onToggleSidebar={() => setSidebarOpen((prev) => !prev)}
        onSelectTab={handleSelectTab}
        onCloseTab={handleCloseTab}
        onTogglePinTab={handleTogglePinTab}
        onToggleMuteTab={handleToggleMuteTab}
        onReorderTab={handleReorderTab}
        onToggleGroupCollapse={handleToggleGroupCollapse}
        onTabContextMenu={(tabId, x, y) => setContextMenu({ tabId, x, y })}
        onNewTab={(isPrivate) => handleNewTab(isPrivate)}
        onOpenTabSearch={() => setTabSearchOpen(true)}
        onMinimize={() =>
          isDesktop
            ? desktopBridge.minimizeWindow().catch(() => {})
            : setNotice('Window controls run natively on Windows')
        }
        onToggleMaximize={() =>
          isDesktop
            ? desktopBridge.toggleMaximizeWindow().catch(() => {})
            : setNotice('Window controls run natively on Windows')
        }
        onCloseWindow={() =>
          isDesktop
            ? desktopBridge.closeWindow().catch(() => {})
            : setNotice('Window controls run natively on Windows')
        }
      />

      {isOffline && (
        <div
          role="status"
          aria-live="polite"
          className="flex shrink-0 items-center justify-center gap-2 border-b border-[#F59E0B]/30 bg-[#F59E0B]/15 px-3 py-1 text-[11px] font-medium text-[#FBBF24]"
        >
          <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>You&apos;re offline — showing cached and internal pages.</span>
        </div>
      )}

      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {store.settings.tabLayout === 'sidebar' && sidebarOpen && (
          <TabSidebar
            tabs={spaceTabs}
            groups={groups}
            spaces={spaces}
            activeSpaceId={activeSpaceId}
            collapsed={Boolean(store.settings.sidebarCollapsed)}
            webPanels={webPanels}
            activePanelId={activePanelId}
            panelOpen={panelOpen}
            activeTabId={activeTabId}
            activeDrawer={downloadsOpen ? 'downloads' : drawer}
            accentColor={store.settings.accentColor}
            downloadsCount={downloads.length}
            onSelectSpace={handleSelectSpace}
            onToggleCollapsed={() =>
              handleUpdateSettings({
                sidebarCollapsed: !store.settings.sidebarCollapsed,
              })
            }
            onOpenPanel={handleOpenPanel}
            onSleepIdleTabs={handleSleepInactiveTabs}
            onSelectTab={handleSelectTab}
            onCloseTab={handleCloseTab}
            onToggleMuteTab={handleToggleMuteTab}
            onReorderTab={handleReorderTab}
            onTabContextMenu={(tabId, x, y) => setContextMenu({ tabId, x, y })}
            onNewTab={(isPrivate) => handleNewTab(isPrivate)}
            onOpenDrawer={(d) => {
              if (d === 'settings') {
                handleOpenSettings('appearance');
                return;
              }
              if (d === 'downloads') {
                handleOpenDownloads();
                return;
              }
              setDownloadsOpen(false);
              setDrawer(d);
            }}
          />
        )}

        <main className="relative flex min-w-0 flex-1 flex-col overflow-hidden">
          <OmniboxBar
            activeTab={activeTab}
            tabs={tabs}
            addressValue={addressValue}
            searchEngine={store.settings.searchEngine}
            adblockEnabled={store.settings.adblockEnabled}
            siteShieldsPaused={siteShieldsPaused}
            isBookmarked={isBookmarked}
            canGoBack={canGoBack}
            canGoForward={canGoForward}
            bookmarksBarVisible={store.settings.bookmarksBarVisible}
            showHomeButton={store.settings.showHomeButton !== false}
            showDownloadsButton={store.settings.showDownloadsButton === true}
            showSplitButton={store.settings.showSplitButton === true}
            showPasswordsButton={store.settings.showPasswordsButton === true}
            showProfileButton={store.settings.showProfileButton === true}
            bookmarks={store.bookmarks}
            history={store.history}
            customSearchShortcuts={store.settings.customSearchShortcuts ?? []}
            splitActive={Boolean(splitTab)}
            sidebarActive={store.settings.tabLayout === 'sidebar' && sidebarOpen}
            readerMode={readerMode}
            activeProfile={store.settings.activeProfile}
            extensions={store.extensions ?? []}
            downloads={downloads}
            vaultUnlocked={vaultUnlocked}
            vaultMatchCount={vaultMatchCount}
            activePopover={activePopover}
            accentColor={store.settings.accentColor}
            inputRef={omniboxRef}
            onAddressChange={setAddressValue}
            onSubmitAddress={(raw, openInNewTab) => {
              if (openInNewTab) {
                const resolved =
                  resolveSearchBang(raw, store.settings.customSearchShortcuts ?? [])?.url ??
                  resolveOmniboxInput(
                    raw,
                    store.settings.searchEngine,
                    store.settings.httpsUpgrade
                  );
                handleNewTab(false, resolved);
              } else {
                handleNavigate(raw);
              }
            }}
            onSelectTab={handleSelectTab}
            onGoBack={handleGoBack}
            onGoForward={handleGoForward}
            navHistoryEntries={isDesktop ? [] : previewStack?.entries ?? []}
            navHistoryIndex={isDesktop ? -1 : previewStack?.index ?? -1}
            onJumpToHistoryIndex={isDesktop ? undefined : handleJumpToHistoryIndex}
            onCopyCalcResult={(formatted) => {
              navigator.clipboard?.writeText(formatted).catch(() => {});
              setNotice(`Copied result: ${formatted}`);
            }}
            onOpenAllBookmarks={handleOpenAllBookmarks}
            onReload={handleReload}
            onGoHome={handleGoHome}
            onToggleBookmark={(anchor) => handleToggleBookmark(anchor)}
            onToggleSplit={handleToggleSplit}
            onToggleSidebar={() => {
              if (store.settings.tabLayout === 'sidebar' && sidebarOpen) {
                handleUpdateSettings({ tabLayout: 'topbar' });
              } else {
                handleUpdateSettings({ tabLayout: 'sidebar' });
                setSidebarOpen(true);
              }
            }}
            onToggleReaderMode={handleToggleReaderMode}
            onTogglePopover={(pop, anchor) => {
              setActivePopover((prev) => {
                if (prev === pop) return null;
                setPopoverAnchor(anchor ?? null);
                return pop;
              });
            }}
            onNavigateBookmark={(url, newTab) =>
              newTab ? handleNewTab(false, url) : handleNavigate(url)
            }
            onReorderBookmark={handleReorderBookmark}
            onBookmarkContextMenu={(bookmark, x, y) =>
              setBookmarkMenu({ bookmark, x, y })
            }
            onAddBookmarkFromBar={handleAddBookmarkFromBar}
          />

          <div className="relative flex min-h-0 flex-1 overflow-hidden">
            <FindInPageBar
              open={findOpen}
              query={findQuery}
              matchCount={findMatchCount}
              activeMatchIndex={findActiveIndex}
              matchCase={findMatchCase}
              wholeWord={findWholeWord}
              inputRef={findInputRef}
              onQueryChange={(q) => {
                setFindQuery(q);
                setFindActiveIndex(0);
                if (isDesktop && activeTab && q.trim()) {
                  desktopBridge.findInPage(activeTab.id, q, false).catch(() => {});
                }
              }}
              onToggleMatchCase={() => setFindMatchCase((prev) => !prev)}
              onToggleWholeWord={() => setFindWholeWord((prev) => !prev)}
              onFindStep={(backwards) => {
                if (findMatchCount > 0) {
                  setFindActiveIndex((prev) =>
                    backwards
                      ? (prev - 1 + findMatchCount) % findMatchCount
                      : (prev + 1) % findMatchCount
                  );
                }
                if (isDesktop && activeTab && findQuery.trim()) {
                  desktopBridge
                    .findInPage(activeTab.id, findQuery, backwards)
                    .catch(() => {});
                }
              }}
              onClose={() => {
                setFindOpen(false);
                setFindQuery('');
                setFindActiveIndex(0);
              }}
            />

            <WebContentView
              activeTab={activeTab}
              splitTab={splitTab}
              isDesktop={isDesktop}
              pinnedSites={store.pinnedSites}
              history={store.history}
              searchEngine={store.settings.searchEngine}
              theme={store.settings.theme}
              accentColor={store.settings.accentColor}
              appearance={store.settings.appearance}
              totalBlocked={store.totalBlocked}
              adblockEnabled={store.settings.adblockEnabled}
              fingerprintProtection={store.settings.fingerprintProtection}
              readerMode={readerMode}
              readerPrefs={readerPrefs}
              readingListCount={readingList.filter((r) => !r.isRead).length}
              extensions={store.extensions ?? []}
              findQuery={findOpen ? findQuery : ''}
              findMatchCase={findMatchCase}
              findWholeWord={findWholeWord}
              onSyncBounds={handleSyncBounds}
              onNavigate={handleNavigate}
              onNewPrivateTab={() => handleNewTab(true)}
              onOpenReadingList={() => setDrawer('reading-list')}
              onUpdateReaderPrefs={(patch) =>
                setReaderPrefs((prev) => ({ ...prev, ...patch }))
              }
              onExitReaderMode={() => setReaderMode(false)}
              onPrintPage={handlePrintPage}
              speedreaderExcludedHosts={store.settings.speedreaderExcludedHosts ?? []}
              onToggleSpeedreaderExcludedHost={handleToggleSpeedreaderExcludedHost}
              onExportPage={handleExportPage}
              onAddPin={handleAddPin}
              onUpdatePin={handleUpdatePin}
              onRemovePin={handleRemovePin}
              onChangeSearchEngine={(searchEngine) =>
                handleUpdateSettings({ searchEngine })
              }
              onOpenCustomize={() => {
                setSettingsSection('appearance');
                setSettingsOpen(true);
              }}
              onSwapSplit={() => {
                if (!activeTabId || !splitTabId || activeTabId === splitTabId) return;
                const previousActive = activeTabId;
                setActiveTabId(splitTabId);
                setSplitTabId(previousActive);
              }}
              onCloseSplit={() => setSplitTabId(null)}
              onPeekUrl={(url) => setPeekUrl(url)}
            />
          </div>
        </main>

        <WebPanelDrawer
          open={panelOpen}
          panels={webPanels}
          activePanelId={activePanelId}
          isDesktop={isDesktop}
          accentColor={store.settings.accentColor}
          onSelectPanel={setActivePanelId}
          onAddPanel={handleAddWebPanel}
          onRemovePanel={handleRemoveWebPanel}
          onOpenInTab={(url) => {
            handleNewTab(false, url);
            setPanelOpen(false);
          }}
          onClose={() => setPanelOpen(false)}
        />

        <BrowserDrawer
          drawer={drawer}
          store={store}
          activeTab={activeTab}
          downloads={downloads}
          blockedLogs={blockedLogs}
          version={version}
          updateState={updateState}
          onClose={() => setDrawer(null)}
          onNavigate={(url) => handleNavigate(url)}
          onOpenInReader={(url) => {
            handleNavigate(url);
            setReaderMode(true);
          }}
          onAddBookmarkCurrent={handleToggleBookmark}
          onUpdateBookmark={handleUpdateBookmark}
          onRemoveBookmark={(id) => {
            if (isDesktop) {
              desktopBridge.removeBookmark(id).then(setStore).catch(() => {});
            } else {
              setStore((prev) => ({
                ...prev,
                bookmarks: prev.bookmarks.filter((b) => b.id !== id),
              }));
            }
          }}
          onExportBookmarks={handleExportBookmarks}
          onImportBookmarks={handleImportBookmarks}
          onAddReadingListCurrent={handleSaveToReadingList}
          onToggleReadingListRead={(id) =>
            setStore((prev) => ({
              ...prev,
              readingList: (prev.readingList ?? []).map((item) =>
                item.id === id ? { ...item, isRead: !item.isRead } : item
              ),
            }))
          }
          onRemoveReadingListItem={(id) =>
            setStore((prev) => ({
              ...prev,
              readingList: (prev.readingList ?? []).filter((item) => item.id !== id),
            }))
          }
          onDeleteHistoryEntry={(id) => {
            if (isDesktop) {
              desktopBridge.deleteHistoryEntry(id).then(setStore).catch(() => {});
            } else {
              setStore((prev) => ({
                ...prev,
                history: prev.history.filter((h) => h.id !== id),
              }));
            }
          }}
          onDeleteHistoryByHost={isDesktop ? undefined : handleDeleteHistoryByHost}
          onClearHistory={() => {
            if (isDesktop) {
              desktopBridge.clearHistory().then(setStore).catch(() => {});
            } else {
              setStore((prev) => ({ ...prev, history: [] }));
            }
          }}
          onExportHistory={handleExportHistory}
          onExportBlockedLogs={handleExportBlockedLogs}
          onRemoveDownload={handleRemoveDownload}
          onClearDownloads={handleClearAllDownloads}
          onStartDownloadUrl={handleStartDownloadUrl}
          onPauseDownload={handlePauseDownload}
          onResumeDownload={handleResumeDownload}
          onCancelDownload={handleCancelDownload}
          onRetryDownload={handleRetryDownload}
          onPauseAllDownloads={handlePauseAllDownloads}
          onResumeAllDownloads={handleResumeAllDownloads}
          onClearCompletedDownloads={handleClearCompletedDownloads}
          onCopyText={handleCopyText}
          onOpenClearData={() => setClearDataOpen(true)}
          onResetBrowser={handleResetBrowser}
          storageUsageBytes={storageUsageBytes}
          onUpdateSettings={handleUpdateSettings}
          onCheckUpdates={handleCheckUpdates}
          onInstallUpdate={handleInstallUpdate}
        />

        <OmniboxPopovers
          activePopover={activePopover}
          popoverAnchor={popoverAnchor}
          activeTab={activeTab}
          settings={store.settings}
          totalBlocked={store.totalBlocked}
          blockedLogs={blockedLogs}
          sitePermissions={store.sitePermissions}
          recentlyClosedCount={recentlyClosed.length}
          bookmarkEditor={bookmarkEditor}
          existingFolders={existingFolders}
          onClosePopover={() => setActivePopover(null)}
          onUpdateSettings={handleUpdateSettings}
          onUpdateSitePermission={handleUpdateSitePermission}
          onToggleSiteShieldsPause={handleToggleSiteShieldsPause}
          onSaveBookmark={handleSaveBookmark}
          onRemoveBookmarkById={handleRemoveBookmarkById}
          onSetZoom={handleSetZoom}
          onNewTab={(isPrivate) => handleNewTab(isPrivate)}
          onRestoreClosedTab={() => handleRestoreClosedTab(0)}
          onSleepInactiveTabs={handleSleepInactiveTabs}
          onOpenFind={() => {
            setFindOpen(true);
            window.setTimeout(() => findInputRef.current?.focus(), 0);
          }}
          onToggleSplit={handleToggleSplit}
          onOpenDrawer={(d) => {
            if (d === 'settings') {
              handleOpenSettings('appearance');
              return;
            }
            if (d === 'downloads') {
              handleOpenDownloads();
              return;
            }
            setDownloadsOpen(false);
            setDrawer(d);
          }}
          onOpenSettingsSection={handleOpenSettings}
          onOpenClearData={() => setClearDataOpen(true)}
          onCopyCleanUrl={handleCopyCleanUrl}
          onPrintPage={handlePrintPage}
          onExportPage={handleExportPage}
          onClearOriginData={handleClearOriginData}
          onShredHost={handleShredHost}
          recentlyClosedItems={recentlyClosed}
          onRestoreClosedTabAt={(index) => handleRestoreClosedTab(index)}
          onOpenQrCode={(url) => setQrUrl(url)}
          isInReadingList={isInReadingList}
          onToggleReadingListCurrent={handleToggleReadingListCurrent}
          duplicateCount={duplicateTabIds.length}
          onPasteAndGo={() => {
            handlePasteAndGo().catch(() => {});
          }}
          onOpenSessions={() => setSessionsOpen(true)}
          onCopyAllTabUrls={handleCopyAllTabUrls}
          onCloseDuplicateTabs={handleCloseDuplicateTabs}
          onBookmarkAllTabs={handleBookmarkAllTabs}
          onReloadAllTabs={handleReloadAllTabs}
          onSortTabsByDomain={handleSortTabsByDomain}
          onCopyMarkdownLink={() => {
            if (!activeTab || activeTab.isInternal) return;
            handleCopyMarkdownLink(activeTab.title, activeTab.url);
          }}
          extensions={store.extensions ?? []}
          onToggleExtension={handleToggleExtension}
          onToggleExtensionPin={handleToggleExtensionPin}
          onRemoveExtension={handleRemoveExtension}
          downloads={downloads}
          onPauseDownload={handlePauseDownload}
          onResumeDownload={handleResumeDownload}
          onCancelDownload={handleCancelDownload}
          onRetryDownload={handleRetryDownload}
          onSaveSiteRuleForHost={handleSaveSiteRuleForHost}
          onRemoveSiteRuleForHost={handleRemoveSiteRuleForHost}
          isDesktop={isDesktop}
          vaultStatus={vaultStatus}
          vaultEntries={vaultEntries}
          onCopyText={handleCopyText}
          onCopyVaultPassword={handleCopyVaultPassword}
          onAutofillEntry={handleAutofillEntry}
          googleEmail={googleUser?.email ?? null}
          gmailUnreadCount={gmailSnapshot ? gmailSnapshot.unreadCount : null}
        />

        {bookmarkMenu && (
          <div
            className="fixed inset-0 z-50"
            onClick={() => setBookmarkMenu(null)}
            onContextMenu={(e) => {
              e.preventDefault();
              setBookmarkMenu(null);
            }}
          >
            <div
              role="menu"
              aria-label="Bookmark options"
              onClick={(e) => e.stopPropagation()}
              style={{
                top: Math.min(bookmarkMenu.y, window.innerHeight - 200),
                left: Math.min(bookmarkMenu.x, window.innerWidth - 200),
              }}
              className="fixed w-48 rounded-xl border border-[var(--diynosk-border)] bg-[var(--diynosk-surface-elevated)] p-1.5 text-xs text-[var(--diynosk-text)] shadow-2xl"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  handleNavigate(bookmarkMenu.bookmark.url);
                  setBookmarkMenu(null);
                }}
                className="flex w-full rounded-lg px-2.5 py-1.5 text-left hover:bg-[var(--diynosk-hover)]"
              >
                Open
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  handleNewTab(false, bookmarkMenu.bookmark.url);
                  setBookmarkMenu(null);
                }}
                className="flex w-full rounded-lg px-2.5 py-1.5 text-left hover:bg-[var(--diynosk-hover)]"
              >
                Open in new tab
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  const bm = bookmarkMenu.bookmark;
                  setBookmarkEditor({
                    mode: 'edit',
                    bookmarkId: bm.id,
                    title: bm.title,
                    url: bm.url,
                    folder: bm.folder,
                  });
                  setPopoverAnchor({
                    top: Math.max(8, Math.min(bookmarkMenu.y - 24, window.innerHeight - 280)),
                    left: Math.min(bookmarkMenu.x, window.innerWidth - 330),
                    right: Math.min(bookmarkMenu.x + 180, window.innerWidth - 10),
                    bottom: Math.min(bookmarkMenu.y, window.innerHeight - 260),
                  });
                  setActivePopover('bookmark');
                  setBookmarkMenu(null);
                }}
                className="flex w-full rounded-lg px-2.5 py-1.5 text-left hover:bg-[var(--diynosk-hover)]"
              >
                Edit…
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  handleCopyText(bookmarkMenu.bookmark.url, 'Bookmark URL copied');
                  setBookmarkMenu(null);
                }}
                className="flex w-full rounded-lg px-2.5 py-1.5 text-left hover:bg-[var(--diynosk-hover)]"
              >
                Copy URL
              </button>
              <div className="my-1 border-t border-[var(--diynosk-border)]" />
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  handleRemoveBookmarkById(bookmarkMenu.bookmark.id);
                  setBookmarkMenu(null);
                }}
                className="flex w-full rounded-lg px-2.5 py-1.5 text-left text-[#F87171] hover:bg-[var(--diynosk-hover)]"
              >
                Delete
              </button>
            </div>
          </div>
        )}

        <SettingsView
          open={settingsOpen}
          section={settingsSection}
          store={store}
          version={version}
          updateState={updateState}
          storageUsageBytes={storageUsageBytes}
          onChangeSection={setSettingsSection}
          onClose={() => setSettingsOpen(false)}
          onUpdateSettings={handleUpdateSettings}
          onUpdateSitePermission={handleUpdateSitePermission}
          onRemoveSitePermission={handleRemoveSitePermission}
          onAddBookmark={handleCreateBookmarkDirect}
          onUpdateBookmark={(id, title, url, folder) =>
            handleUpdateBookmark(id, title, folder, url)
          }
          onRemoveBookmark={handleRemoveBookmarkById}
          onExportBookmarks={handleExportBookmarks}
          onImportBookmarks={handleImportBookmarks}
          onNavigate={(url) => handleNavigate(url)}
          onOpenClearData={() => setClearDataOpen(true)}
          onResetBrowser={handleResetBrowser}
          onCheckUpdates={handleCheckUpdates}
          onInstallUpdate={handleInstallUpdate}
          onAddExtension={handleAddExtension}
          onInstallChromeExtension={handleInstallChromeExtension}
          onOpenDownloads={handleOpenDownloads}
          onOpenShortcuts={() => {
            setSettingsOpen(false);
            setDrawer('shortcuts');
          }}
          onToggleExtension={handleToggleExtension}
          onToggleExtensionPin={handleToggleExtensionPin}
          onRemoveExtension={handleRemoveExtension}
          isDesktop={isDesktop}
          vaultStatus={vaultStatus}
          vaultEntries={vaultEntries}
          onSaveVaultEntry={handleSaveVaultEntry}
          onDeleteVaultEntry={handleDeleteVaultEntry}
          onRevealVaultPassword={handleRevealVaultPassword}
          onImportPasswordsCsv={handleImportPasswordsCsv}
          onWipeVault={handleWipeVault}
          onCopyText={handleCopyText}
          googleUser={googleUser}
          googleSigningIn={googleSigningIn}
          gmailSnapshot={gmailSnapshot}
          gmailLoading={gmailLoading}
          gmailError={gmailError}
          onGoogleSignIn={handleGoogleSignIn}
          onGoogleSignOut={handleGoogleSignOut}
          onRefreshGmail={() => {
            loadGmailInbox().catch(() => {});
          }}
          onExportSettingsBackup={handleExportSettingsBackup}
          onImportSettingsBackup={handleImportSettingsBackup}
        />

        <DownloadsView
          open={downloadsOpen}
          downloads={downloads}
          accentColor={store.settings.accentColor}
          onClose={() => setDownloadsOpen(false)}
          onStartDownloadUrl={handleStartDownloadUrl}
          onPauseDownload={handlePauseDownload}
          onResumeDownload={handleResumeDownload}
          onCancelDownload={handleCancelDownload}
          onRetryDownload={handleRetryDownload}
          onPauseAllDownloads={handlePauseAllDownloads}
          onResumeAllDownloads={handleResumeAllDownloads}
          onClearAllDownloads={handleClearAllDownloads}
          onRemoveDownload={handleRemoveDownload}
          onCopyText={handleCopyText}
        />

        <TabContextMenu
          menu={contextMenu}
          tab={contextTab}
          groups={groups}
          canCloseOthers={tabs.some(
            (t) => contextTab && t.id !== contextTab.id && !t.isPinned
          )}
          canCloseLeft={
            contextIdx > 0 &&
            orderedTabs.slice(0, contextIdx).some((t) => !t.isPinned)
          }
          canCloseRight={
            contextIdx >= 0 &&
            orderedTabs.slice(contextIdx + 1).some((t) => !t.isPinned)
          }
          canReopenClosed={recentlyClosed.length > 0}
          onClose={() => setContextMenu(null)}
          onDuplicate={handleDuplicateTab}
          onTogglePin={handleTogglePinTab}
          onToggleMute={handleToggleMuteTab}
          onToggleSleep={handleToggleSleepTab}
          onAssignGroup={handleAssignGroup}
          onCreateGroupWithTab={handleCreateGroupWithTab}
          onCloseTab={handleCloseTab}
          onCloseOtherTabs={handleCloseOtherTabs}
          onCloseTabsToLeft={handleCloseTabsToLeft}
          onCloseTabsToRight={handleCloseTabsToRight}
          onReopenClosed={() => handleRestoreClosedTab(0)}
          onPeekTab={(url) => setPeekUrl(url)}
          onCopyCleanUrl={(url) => {
            const clean = getCleanUrl(url);
            navigator.clipboard?.writeText(clean).catch(() => {});
            setNotice(
              clean !== url
                ? 'Copied clean link (tracking params stripped)'
                : 'Copied page link'
            );
          }}
          onCopyMarkdownLink={handleCopyMarkdownLink}
          onOpenInPrivate={(url) => handleNewTab(true, url)}
          onSortTabsByDomain={handleSortTabsByDomain}
          onReloadAllTabs={handleReloadAllTabs}
          autoReloadSeconds={contextTab ? autoReloadMap[contextTab.id] ?? 0 : 0}
          onSetAutoReload={handleSetAutoReload}
          onShredHost={handleShredHost}
          onCloseGroup={handleCloseGroup}
          onRenameGroup={handleRenameGroup}
          onRecolorGroup={handleRecolorGroup}
          onUngroupAll={handleUngroupAll}
          duplicateCount={duplicateTabIds.length}
          onCloseDuplicateTabs={handleCloseDuplicateTabs}
          hasAnyMutedTabs={hasAnyMutedTabs}
          onMuteOtherTabs={handleMuteOtherTabs}
          onUnmuteAllTabs={handleUnmuteAllTabs}
          spaces={spaces}
          onMoveTabToSpace={handleMoveTabToSpace}
        />

        <TabSearchModal
          open={tabSearchOpen}
          tabs={tabs}
          activeTabId={activeTabId}
          recentlyClosed={recentlyClosed}
          bookmarks={store.bookmarks}
          accentColor={store.settings.accentColor}
          onSelectTab={handleSelectTab}
          onRestoreClosedTab={(idx) => handleRestoreClosedTab(idx)}
          onOpenUrl={(url) => handleNavigate(url)}
          onRunCommand={handleRunCommand}
          onClose={() => setTabSearchOpen(false)}
        />

        <ClearDataModal
          open={clearDataOpen}
          accentColor={store.settings.accentColor}
          historyCount={store.history.length}
          downloadsCount={downloads.length}
          closedCount={recentlyClosed.length}
          permissionsCount={store.sitePermissions.length}
          readingListCount={readingList.length}
          onConfirm={handleConfirmClearData}
          onClose={() => setClearDataOpen(false)}
        />

        <PeekOverlay
          url={peekUrl}
          isDesktop={isDesktop}
          accentColor={store.settings.accentColor}
          onClose={() => setPeekUrl(null)}
          onOpenInTab={(url) => handleNewTab(false, url)}
          onOpenInSplit={handleOpenPeekInSplit}
        />

        <QrCodeModal
          url={qrUrl}
          accentColor={store.settings.accentColor}
          onCopyText={handleCopyText}
          onClose={() => setQrUrl(null)}
        />

        <SessionsModal
          open={sessionsOpen}
          sessions={savedSessions}
          openWebTabCount={tabs.filter((t) => !t.isInternal && !t.isPrivate && /^https?:\/\//i.test(t.url)).length}
          accentColor={store.settings.accentColor}
          onClose={() => setSessionsOpen(false)}
          onSaveSession={handleSaveSession}
          onRestoreSession={handleRestoreSession}
          onDeleteSession={handleDeleteSession}
        />

        {notice && (
          <div
            role="status"
            aria-live="polite"
            className="pointer-events-none fixed bottom-4 left-1/2 z-50 -translate-x-1/2 rounded-lg border border-[var(--diynosk-border)] bg-[var(--diynosk-surface-elevated)] px-4 py-2 text-xs font-medium text-[var(--diynosk-text)] shadow-lg"
          >
            {notice}
          </div>
        )}
      </div>
    </div>
  );
}
