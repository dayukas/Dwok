import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BlockedRequestLog,
  BrowserSettings,
  BrowserStore,
  ButtonRect,
  ClosedTabEntry,
  ContentBounds,
  DownloadItem,
  DrawerTab,
  NEWTAB_URL,
  ShortcutAction,
  SitePermissionRule,
  TabMeta,
  UpdateCheckState,
} from '../../types/browser';
import {
  checkForAppUpdates,
  desktopBridge,
  installPendingUpdate,
  isTauriRuntime,
} from '../../lib/browserBridge';
import { getBlockedDomainForUrl } from '../../utils/adblock';
import {
  APP_VERSION,
  clampZoom,
  countFindMatches,
  createDefaultStore,
  cycleTabId,
  getPreviewPageContent,
  stepZoom,
  WEB_PREVIEW_STORAGE_KEY,
} from '../../utils/browserState';
import {
  formatOmniboxDisplay,
  getDisplayHost,
  resolveOmniboxInput,
} from '../../utils/url';
import { BrowserDrawer } from './BrowserDrawer';
import { FindInPageBar } from './FindInPageBar';
import { OmniboxBar, ActivePopover } from './OmniboxBar';
import { OmniboxPopovers } from './OmniboxPopovers';
import { TabSearchModal } from './TabSearchModal';
import { TabSidebar } from './TabSidebar';
import { WebContentView } from './WebContentView';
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
    return {
      bookmarks: Array.isArray(parsed.bookmarks) ? parsed.bookmarks : defaults.bookmarks,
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
    };
  } catch {
    return createDefaultStore();
  }
}

function createPreviewTab(url: string = NEWTAB_URL, isPrivate = false): TabMeta {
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
  };
}

export function BrowserShell() {
  const isDesktop = useMemo(() => isTauriRuntime(), []);
  const omniboxRef = useRef<HTMLInputElement>(null);
  const findInputRef = useRef<HTMLInputElement>(null);

  const [version, setVersion] = useState(APP_VERSION);
  const [store, setStore] = useState<BrowserStore>(() =>
    isDesktop ? createDefaultStore() : loadPreviewStore()
  );
  const [tabs, setTabs] = useState<TabMeta[]>(() =>
    isDesktop ? [] : [createPreviewTab(NEWTAB_URL)]
  );
  const [activeTabId, setActiveTabId] = useState<string | null>(null);
  const [splitTabId, setSplitTabId] = useState<string | null>(null);
  const [recentlyClosed, setRecentlyClosed] = useState<ClosedTabEntry[]>([]);
  const [blockedLogs, setBlockedLogs] = useState<BlockedRequestLog[]>([]);
  const [downloads, setDownloads] = useState<DownloadItem[]>([]);
  const [drawer, setDrawer] = useState<DrawerTab>(null);
  const [activePopover, setActivePopover] = useState<ActivePopover>(null);
  const [tabSearchOpen, setTabSearchOpen] = useState(false);
  const [findOpen, setFindOpen] = useState(false);
  const [findQuery, setFindQuery] = useState('');
  const [readerMode, setReaderMode] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [addressValue, setAddressValue] = useState('');
  const [updateState, setUpdateState] = useState<UpdateCheckState>({ status: 'idle' });
  const [notice, setNotice] = useState<string | null>(null);
  const [maxButtonHovered, setMaxButtonHovered] = useState(false);
  const [navStacks, setNavStacks] = useState<Record<string, PreviewNavStack>>({});

  // Initialize activeTabId for preview tab
  useEffect(() => {
    if (!isDesktop && !activeTabId && tabs.length > 0) {
      const first = tabs[0];
      setActiveTabId(first.id);
      setNavStacks({ [first.id]: { entries: [first.url], index: 0 } });
    }
  }, [isDesktop, activeTabId, tabs]);

  // Persist preview store cleanly to localStorage when not running on desktop Rust backend
  useEffect(() => {
    if (isDesktop) return;
    try {
      window.localStorage.setItem(WEB_PREVIEW_STORAGE_KEY, JSON.stringify(store));
    } catch {
      // Ignore storage quota issues
    }
  }, [isDesktop, store]);

  // Sync theme (`chrome-dark` | `obsidian` | `pure-black` | `light`) and accent CSS vars
  useEffect(() => {
    document.documentElement.dataset.theme = store.settings.theme;
    document.documentElement.classList.toggle('dark', store.settings.theme !== 'light');
    document.documentElement.style.setProperty(
      '--diynosk-accent',
      store.settings.accentColor
    );
  }, [store.settings.theme, store.settings.accentColor]);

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
        setNotice(`Shields blocked tracker: ${domain}`);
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
      drawer !== null || activePopover !== null || tabSearchOpen || findOpen;
    desktopBridge.setOverlayOpen(overlayActive).catch(() => {});
  }, [isDesktop, drawer, activePopover, tabSearchOpen, findOpen]);

  // Auto-dismiss quiet status toast
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 2600);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const activeTab = useMemo(
    () => tabs.find((t) => t.id === activeTabId) ?? tabs[0] ?? null,
    [tabs, activeTabId]
  );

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
    return countFindMatches(fullText, findQuery);
  }, [findOpen, findQuery, activeTab, isDesktop]);

  const previewStack = activeTab ? navStacks[activeTab.id] : undefined;
  const canGoBack = isDesktop
    ? Boolean(activeTab && !activeTab.isInternal)
    : Boolean(previewStack && previewStack.index > 0);
  const canGoForward = isDesktop
    ? Boolean(activeTab && !activeTab.isInternal)
    : Boolean(previewStack && previewStack.index < previewStack.entries.length - 1);

  const handleNewTab = useCallback(
    (isPrivate = false) => {
      if (isDesktop) {
        desktopBridge.createTab(NEWTAB_URL, isPrivate).catch(() => {});
        return;
      }
      const created = createPreviewTab(NEWTAB_URL, isPrivate);
      setTabs((prev) => [...prev, created]);
      setActiveTabId(created.id);
      setNavStacks((prev) => ({
        ...prev,
        [created.id]: { entries: [NEWTAB_URL], index: 0 },
      }));
      setDrawer(null);
      setActivePopover(null);
      window.setTimeout(() => omniboxRef.current?.focus(), 0);
    },
    [isDesktop]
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

      const resolved = resolveOmniboxInput(
        rawInput,
        store.settings.searchEngine,
        store.settings.httpsUpgrade
      );
      const blocked = getBlockedDomainForUrl(
        resolved,
        store.settings.adblockEnabled,
        store.settings.customBlockedDomains
      );

      if (blocked) {
        const blk: BlockedRequestLog = {
          id: `blk-${Date.now()}`,
          tabId,
          domain: blocked,
          resourceType: 'document',
          timestamp: Date.now(),
        };
        setBlockedLogs((prev) => [blk, ...prev].slice(0, 150));
        setStore((prev) => ({ ...prev, totalBlocked: prev.totalBlocked + 1 }));
        setNotice(`Shields blocked navigation to ${blocked}`);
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
            ? { ...tab, url: resolved, title, isInternal, isLoading: !isInternal }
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

        const trackers = store.settings.adblockEnabled
          ? getPreviewPageContent(resolved).trackersBlocked
          : [];

        if (trackers.length > 0) {
          const newLogs: BlockedRequestLog[] = trackers.map((domain, idx) => ({
            id: `blk-${Date.now()}-${idx}`,
            tabId,
            domain,
            resourceType: 'script',
            timestamp: Date.now(),
          }));
          setBlockedLogs((prev) => [...newLogs, ...prev].slice(0, 150));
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
              ].slice(0, 200);
          return {
            ...prev,
            history: nextHistory,
            totalBlocked: prev.totalBlocked + trackers.length,
          };
        });

        window.setTimeout(() => {
          setTabs((prev) =>
            prev.map((tab) =>
              tab.id === tabId ? { ...tab, isLoading: false } : tab
            )
          );
        }, 240);
      }
    },
    [
      activeTab?.id,
      isDesktop,
      tabs,
      store.settings.searchEngine,
      store.settings.httpsUpgrade,
      store.settings.adblockEnabled,
      store.settings.customBlockedDomains,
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
        if (next.length === 0) {
          const fallback = createPreviewTab(NEWTAB_URL);
          setActiveTabId(fallback.id);
          setNavStacks({ [fallback.id]: { entries: [NEWTAB_URL], index: 0 } });
          return [fallback];
        }
        if (tabId === activeTabId) {
          const target = next[Math.min(idx, next.length - 1)];
          setActiveTabId(target.id);
        }
        return next;
      });
    },
    [isDesktop, activeTabId, splitTabId]
  );

  const handleRestoreClosedTab = useCallback(() => {
    if (isDesktop) {
      desktopBridge.restoreClosedTab().catch(() => {});
      return;
    }
    if (recentlyClosed.length === 0) {
      setNotice('No recently closed tabs');
      return;
    }
    const [latest, ...rest] = recentlyClosed;
    setRecentlyClosed(rest);
    const reopened = createPreviewTab(latest.url, latest.isPrivate);
    reopened.title = latest.title;
    setTabs((prev) => [...prev, reopened]);
    setActiveTabId(reopened.id);
    setNavStacks((prev) => ({
      ...prev,
      [reopened.id]: { entries: [latest.url], index: 0 },
    }));
  }, [isDesktop, recentlyClosed]);

  const handleSelectTab = useCallback(
    (tabId: string) => {
      if (isDesktop) {
        desktopBridge.switchTab(tabId).catch(() => {});
        return;
      }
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
        prev.map((t) => (t.id === tabId ? { ...t, isPinned: !t.isPinned } : t))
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
      setNotice('Split View preview runs side-by-side in Web mode; desktop uses native multi-tab switching');
      return;
    }
    if (splitTabId) {
      setSplitTabId(null);
      return;
    }
    const secondary = tabs.find((t) => t.id !== activeTab?.id);
    if (secondary) {
      setSplitTabId(secondary.id);
    } else {
      const created = createPreviewTab('https://v2.tauri.app/');
      setTabs((prev) => [...prev, created]);
      setNavStacks((prev) => ({
        ...prev,
        [created.id]: { entries: ['https://v2.tauri.app/'], index: 0 },
      }));
      setSplitTabId(created.id);
    }
  }, [activeTab?.id, isDesktop, splitTabId, tabs]);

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
    }, 240);
  }, [activeTab, isDesktop]);

  const handleGoHome = useCallback(() => {
    if (!activeTab) return;
    if (isDesktop) {
      desktopBridge.goHome(activeTab.id).catch(() => {});
      return;
    }
    handleNavigate(store.settings.homepage || NEWTAB_URL, activeTab.id);
  }, [activeTab, isDesktop, handleNavigate, store.settings.homepage]);

  const handleToggleBookmark = useCallback(() => {
    if (!activeTab || activeTab.isInternal) return;
    const existing = store.bookmarks.find((b) => b.url === activeTab.url);
    if (isDesktop) {
      const op = existing
        ? desktopBridge.removeBookmark(existing.id)
        : desktopBridge.addBookmark(activeTab.title, activeTab.url);
      op.then((nextStore) => setStore(nextStore)).catch(() => {});
      return;
    }
    if (existing) {
      setStore((prev) => ({
        ...prev,
        bookmarks: prev.bookmarks.filter((b) => b.id !== existing.id),
      }));
      setNotice('Bookmark removed');
    } else {
      setStore((prev) => ({
        ...prev,
        bookmarks: [
          {
            id: `bm-${Date.now()}`,
            title: activeTab.title,
            url: activeTab.url,
            createdAt: Date.now(),
          },
          ...prev.bookmarks,
        ],
      }));
      setNotice('Saved to Bookmarks');
    }
  }, [activeTab, isDesktop, store.bookmarks]);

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

  const handleClearBrowsingData = useCallback(
    (options: {
      clearHistory: boolean;
      clearDownloads: boolean;
      clearPermissions: boolean;
      clearClosedTabs: boolean;
    }) => {
      if (isDesktop) {
        desktopBridge.clearBrowsingData(options).then(setStore).catch(() => {});
        if (options.clearDownloads) setDownloads([]);
        setNotice('Selected browsing data cleared');
        return;
      }
      setStore((prev) => ({
        ...prev,
        history: options.clearHistory ? [] : prev.history,
        sitePermissions: options.clearPermissions ? [] : prev.sitePermissions,
      }));
      if (options.clearDownloads) setDownloads([]);
      if (options.clearClosedTabs) setRecentlyClosed([]);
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
          handleRestoreClosedTab();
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
        case 'toggle-bookmark':
          handleToggleBookmark();
          break;
        case 'tab-search':
          setTabSearchOpen((prev) => !prev);
          break;
        case 'find-in-page':
          setFindOpen(true);
          window.setTimeout(() => findInputRef.current?.focus(), 0);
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
        case 'toggle-devtools':
          setDrawer((prev) => (prev === 'devtools' ? null : 'devtools'));
          break;
        case 'next-tab': {
          const nextId = cycleTabId(tabs, activeTabId, 1);
          if (nextId) handleSelectTab(nextId);
          break;
        }
        case 'prev-tab': {
          const nextId = cycleTabId(tabs, activeTabId, -1);
          if (nextId) handleSelectTab(nextId);
          break;
        }
      }
    },
    [
      activeTab?.zoomLevel,
      activeTabId,
      handleCloseTab,
      handleNewTab,
      handleReload,
      handleRestoreClosedTab,
      handleSelectTab,
      handleSetZoom,
      handleToggleBookmark,
      handleToggleSplit,
      handleUpdateSettings,
      store.settings.bookmarksBarVisible,
      tabs,
    ]
  );

  // Forwarded shortcuts emitted from Windows WebView2 child tabs via AcceleratorKeyPressed.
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

  // Keyboard shortcuts when the shell webview itself has focus
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const mod = event.ctrlKey || event.metaKey;
      const key = event.key.toLowerCase();

      if (key === 'escape') {
        if (activePopover) {
          setActivePopover(null);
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
      }

      if (event.key === 'F12') {
        event.preventDefault();
        runShortcut('toggle-devtools');
        return;
      }

      if (!mod) return;

      if (key === 't' && event.shiftKey) {
        event.preventDefault();
        runShortcut('restore-tab');
      } else if (key === 't') {
        event.preventDefault();
        runShortcut('new-tab');
      } else if (key === 'n' && event.shiftKey) {
        event.preventDefault();
        runShortcut('new-private-tab');
      } else if (key === 'a' && event.shiftKey) {
        event.preventDefault();
        runShortcut('tab-search');
      } else if (key === 'w') {
        event.preventDefault();
        runShortcut('close-tab');
      } else if (key === 'l') {
        event.preventDefault();
        runShortcut('focus-omnibox');
      } else if (key === 'r') {
        event.preventDefault();
        runShortcut('reload');
      } else if (key === 'b' && event.shiftKey) {
        event.preventDefault();
        runShortcut('toggle-bookmarks-bar');
      } else if (key === 'b') {
        event.preventDefault();
        runShortcut('toggle-sidebar');
      } else if (key === 'h') {
        event.preventDefault();
        runShortcut('toggle-history');
      } else if (key === 'd') {
        event.preventDefault();
        runShortcut('toggle-bookmark');
      } else if (key === 'f') {
        event.preventDefault();
        runShortcut('find-in-page');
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
      } else if (event.key === 'Tab') {
        event.preventDefault();
        runShortcut(event.shiftKey ? 'prev-tab' : 'next-tab');
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activePopover, drawer, findOpen, runShortcut, tabSearchOpen]);

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-[var(--diynosk-bg)] text-[var(--diynosk-text)]">
      <WindowChrome
        tabs={tabs}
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
        onNewTab={handleNewTab}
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

      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {store.settings.tabLayout === 'sidebar' && sidebarOpen && (
          <TabSidebar
            tabs={tabs}
            activeTabId={activeTabId}
            activeDrawer={drawer}
            accentColor={store.settings.accentColor}
            downloadsCount={downloads.length}
            onSelectTab={handleSelectTab}
            onCloseTab={handleCloseTab}
            onToggleMuteTab={handleToggleMuteTab}
            onNewTab={handleNewTab}
            onOpenDrawer={setDrawer}
          />
        )}

        <main className="relative flex min-w-0 flex-1 flex-col overflow-hidden">
          <OmniboxBar
            activeTab={activeTab}
            addressValue={addressValue}
            adblockEnabled={store.settings.adblockEnabled}
            totalBlocked={store.totalBlocked}
            isBookmarked={isBookmarked}
            canGoBack={canGoBack}
            canGoForward={canGoForward}
            bookmarksBarVisible={store.settings.bookmarksBarVisible}
            bookmarks={store.bookmarks}
            splitActive={Boolean(splitTab)}
            readerMode={readerMode}
            activeProfile={store.settings.activeProfile}
            activePopover={activePopover}
            accentColor={store.settings.accentColor}
            inputRef={omniboxRef}
            onAddressChange={setAddressValue}
            onSubmitAddress={(raw) => handleNavigate(raw)}
            onGoBack={handleGoBack}
            onGoForward={handleGoForward}
            onReload={handleReload}
            onGoHome={handleGoHome}
            onToggleBookmark={handleToggleBookmark}
            onToggleSplit={handleToggleSplit}
            onToggleReaderMode={handleToggleReaderMode}
            onTogglePopover={(pop) =>
              setActivePopover((prev) => (prev === pop ? null : pop))
            }
            onOpenFind={() => {
              setFindOpen(true);
              window.setTimeout(() => findInputRef.current?.focus(), 0);
            }}
            onNavigateBookmark={(url) => handleNavigate(url)}
          />

          <div className="relative flex min-h-0 flex-1 overflow-hidden">
            <FindInPageBar
              open={findOpen}
              query={findQuery}
              matchCount={findMatchCount}
              inputRef={findInputRef}
              onQueryChange={(q) => {
                setFindQuery(q);
                if (isDesktop && activeTab && q.trim()) {
                  desktopBridge.findInPage(activeTab.id, q, false).catch(() => {});
                }
              }}
              onFindStep={(backwards) => {
                if (isDesktop && activeTab && findQuery.trim()) {
                  desktopBridge
                    .findInPage(activeTab.id, findQuery, backwards)
                    .catch(() => {});
                }
              }}
              onClose={() => {
                setFindOpen(false);
                setFindQuery('');
              }}
            />

            <WebContentView
              activeTab={activeTab}
              splitTab={splitTab}
              isDesktop={isDesktop}
              pinnedSites={store.pinnedSites}
              searchEngine={store.settings.searchEngine}
              theme={store.settings.theme}
              accentColor={store.settings.accentColor}
              totalBlocked={store.totalBlocked}
              adblockEnabled={store.settings.adblockEnabled}
              fingerprintProtection={store.settings.fingerprintProtection}
              readerMode={readerMode}
              findQuery={findOpen ? findQuery : ''}
              onSyncBounds={handleSyncBounds}
              onNavigate={handleNavigate}
              onNewPrivateTab={() => handleNewTab(true)}
              onAddPin={handleAddPin}
              onRemovePin={handleRemovePin}
              onChangeSearchEngine={(searchEngine) =>
                handleUpdateSettings({ searchEngine })
              }
              onChangeTheme={(theme) => handleUpdateSettings({ theme })}
              onChangeAccent={(hex) => handleUpdateSettings({ accentColor: hex })}
              onCloseSplit={() => setSplitTabId(null)}
            />
          </div>
        </main>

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
          onClearHistory={() => {
            if (isDesktop) {
              desktopBridge.clearHistory().then(setStore).catch(() => {});
            } else {
              setStore((prev) => ({ ...prev, history: [] }));
            }
          }}
          onClearDownloads={() => {
            if (isDesktop) {
              desktopBridge.clearDownloads().then(() => setDownloads([])).catch(() => {});
            } else {
              setDownloads([]);
            }
          }}
          onClearBrowsingData={handleClearBrowsingData}
          onUpdateSettings={handleUpdateSettings}
          onCheckUpdates={handleCheckUpdates}
          onInstallUpdate={handleInstallUpdate}
        />

        <OmniboxPopovers
          activePopover={activePopover}
          activeTab={activeTab}
          settings={store.settings}
          totalBlocked={store.totalBlocked}
          sitePermissions={store.sitePermissions}
          recentlyClosedCount={recentlyClosed.length}
          onClosePopover={() => setActivePopover(null)}
          onUpdateSettings={handleUpdateSettings}
          onUpdateSitePermission={handleUpdateSitePermission}
          onSetZoom={handleSetZoom}
          onNewTab={handleNewTab}
          onRestoreClosedTab={handleRestoreClosedTab}
          onOpenFind={() => {
            setFindOpen(true);
            window.setTimeout(() => findInputRef.current?.focus(), 0);
          }}
          onToggleSplit={handleToggleSplit}
          onOpenDrawer={(d) => setDrawer(d)}
          onClearRecentHistory={() => {
            setDrawer('settings');
          }}
        />

        <TabSearchModal
          open={tabSearchOpen}
          tabs={tabs}
          activeTabId={activeTabId}
          recentlyClosed={recentlyClosed}
          accentColor={store.settings.accentColor}
          onSelectTab={handleSelectTab}
          onRestoreClosedTab={handleRestoreClosedTab}
          onClose={() => setTabSearchOpen(false)}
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
