import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BrowserSettings,
  BrowserStore,
  ButtonRect,
  ContentBounds,
  DownloadItem,
  DrawerTab,
  NEWTAB_URL,
  ShortcutAction,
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
  createDefaultStore,
  cycleTabId,
  getPreviewPageContent,
  WEB_PREVIEW_STORAGE_KEY,
} from '../../utils/browserState';
import {
  formatOmniboxDisplay,
  getDisplayHost,
  resolveOmniboxInput,
} from '../../utils/url';
import { BrowserDrawer } from './BrowserDrawer';
import { OmniboxBar } from './OmniboxBar';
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
    };
  } catch {
    return createDefaultStore();
  }
}

function createPreviewTab(url: string = NEWTAB_URL): TabMeta {
  const id = `tab-${Math.random().toString(36).slice(2, 10)}`;
  const isInternal = url === NEWTAB_URL;
  return {
    id,
    webviewLabel: id,
    title: isInternal ? 'New Tab' : getDisplayHost(url),
    url,
    favicon: null,
    isLoading: false,
    isInternal,
    blockedCount: 0,
  };
}

export function BrowserShell() {
  const isDesktop = useMemo(() => isTauriRuntime(), []);
  const omniboxRef = useRef<HTMLInputElement>(null);

  const [version, setVersion] = useState(APP_VERSION);
  const [store, setStore] = useState<BrowserStore>(() =>
    isDesktop ? createDefaultStore() : loadPreviewStore()
  );
  const [tabs, setTabs] = useState<TabMeta[]>(() =>
    isDesktop ? [] : [createPreviewTab(NEWTAB_URL)]
  );
  const [activeTabId, setActiveTabId] = useState<string | null>(null);
  const [downloads, setDownloads] = useState<DownloadItem[]>([]);
  const [drawer, setDrawer] = useState<DrawerTab>(null);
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

  // Sync theme and accent color CSS custom properties on document root
  useEffect(() => {
    document.documentElement.dataset.theme = store.settings.theme;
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
      })
      .catch(() => {
        // Leave default state if bridge failed during hot reload
      });

    Promise.all([
      desktopBridge.subscribeTabs(({ tabs: nextTabs, activeTabId: nextActive }) => {
        setTabs(nextTabs);
        setActiveTabId(nextActive);
      }),
      desktopBridge.subscribeDownloads((items) => setDownloads(items)),
      desktopBridge.subscribeBlocked(({ domain, totalBlocked }) => {
        setStore((prev) => ({ ...prev, totalBlocked }));
        setNotice(`Blocked tracker: ${domain}`);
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

  // Hide native child WebView2 whenever a React overlay drawer is open
  useEffect(() => {
    if (!isDesktop) return;
    desktopBridge.setOverlayOpen(drawer !== null).catch(() => {});
  }, [isDesktop, drawer]);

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

  // Sync omnibox text when switching active tab or URL updates
  useEffect(() => {
    setAddressValue(formatOmniboxDisplay(activeTab?.url ?? NEWTAB_URL));
  }, [activeTab?.id, activeTab?.url]);

  const isBookmarked = useMemo(
    () => Boolean(activeTab && store.bookmarks.some((b) => b.url === activeTab.url)),
    [activeTab, store.bookmarks]
  );

  const previewStack = activeTab ? navStacks[activeTab.id] : undefined;
  const canGoBack = isDesktop
    ? Boolean(activeTab && !activeTab.isInternal)
    : Boolean(previewStack && previewStack.index > 0);
  const canGoForward = isDesktop
    ? Boolean(activeTab && !activeTab.isInternal)
    : Boolean(previewStack && previewStack.index < previewStack.entries.length - 1);

  const handleNewTab = useCallback(() => {
    if (isDesktop) {
      desktopBridge.createTab(NEWTAB_URL).catch(() => {});
      return;
    }
    const created = createPreviewTab(NEWTAB_URL);
    setTabs((prev) => [...prev, created]);
    setActiveTabId(created.id);
    setNavStacks((prev) => ({
      ...prev,
      [created.id]: { entries: [NEWTAB_URL], index: 0 },
    }));
    setDrawer(null);
    window.setTimeout(() => omniboxRef.current?.focus(), 0);
  }, [isDesktop]);

  const handleCloseTab = useCallback(
    (tabId: string) => {
      if (isDesktop) {
        desktopBridge.closeTab(tabId).catch(() => {});
        return;
      }
      setTabs((prev) => {
        const idx = prev.findIndex((t) => t.id === tabId);
        if (idx === -1) return prev;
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
    [isDesktop, activeTabId]
  );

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

  const handleNavigate = useCallback(
    (rawInput: string, targetTabId?: string) => {
      const tabId = targetTabId ?? activeTab?.id;
      if (!tabId) return;

      if (isDesktop) {
        desktopBridge.navigateTab(tabId, rawInput).catch(() => {});
        return;
      }

      const resolved = resolveOmniboxInput(rawInput, store.settings.searchEngine);
      const blocked = getBlockedDomainForUrl(
        resolved,
        store.settings.adblockEnabled,
        store.settings.customBlockedDomains
      );

      if (blocked) {
        setStore((prev) => ({ ...prev, totalBlocked: prev.totalBlocked + 1 }));
        setNotice(`Blocked navigation to ${blocked}`);
        return;
      }

      const isInternal = resolved === NEWTAB_URL;
      const title = isInternal ? 'New Tab' : getDisplayHost(resolved);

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

        setStore((prev) => {
          const nextHistory = [
            {
              id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              title,
              url: resolved,
              visitedAt: Date.now(),
            },
            ...prev.history.filter((h) => h.url !== resolved),
          ].slice(0, 200);
          const blockedDelta = prev.settings.adblockEnabled
            ? getPreviewPageContent(resolved).trackersBlocked.length
            : 0;
          return {
            ...prev,
            history: nextHistory,
            totalBlocked: prev.totalBlocked + blockedDelta,
          };
        });

        window.setTimeout(() => {
          setTabs((prev) =>
            prev.map((tab) =>
              tab.id === tabId ? { ...tab, isLoading: false } : tab
            )
          );
        }, 260);
      }
    },
    [
      activeTab?.id,
      isDesktop,
      store.settings.searchEngine,
      store.settings.adblockEnabled,
      store.settings.customBlockedDomains,
    ]
  );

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
              title: isInternal ? 'New Tab' : getDisplayHost(nextUrl),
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
              title: isInternal ? 'New Tab' : getDisplayHost(nextUrl),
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
    }, 280);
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
          handleNewTab();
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
        case 'toggle-history':
          setDrawer((prev) => (prev === 'history' ? null : 'history'));
          break;
        case 'toggle-bookmark':
          handleToggleBookmark();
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
      activeTabId,
      handleCloseTab,
      handleNewTab,
      handleReload,
      handleSelectTab,
      handleToggleBookmark,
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

      if (key === 'escape' && drawer) {
        setDrawer(null);
        return;
      }
      if (!mod) return;

      if (key === 't') {
        event.preventDefault();
        runShortcut('new-tab');
      } else if (key === 'w') {
        event.preventDefault();
        runShortcut('close-tab');
      } else if (key === 'l') {
        event.preventDefault();
        runShortcut('focus-omnibox');
      } else if (key === 'r') {
        event.preventDefault();
        runShortcut('reload');
      } else if (key === 'b') {
        event.preventDefault();
        runShortcut('toggle-sidebar');
      } else if (key === 'h') {
        event.preventDefault();
        runShortcut('toggle-history');
      } else if (key === 'd') {
        event.preventDefault();
        runShortcut('toggle-bookmark');
      } else if (event.key === 'Tab') {
        event.preventDefault();
        runShortcut(event.shiftKey ? 'prev-tab' : 'next-tab');
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawer, runShortcut]);

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-[var(--diynosk-bg)] text-[#ECEEF2]">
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
        onNewTab={handleNewTab}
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
            onNewTab={handleNewTab}
            onOpenDrawer={setDrawer}
          />
        )}

        <main className="flex min-w-0 flex-1 flex-col overflow-hidden">
          <OmniboxBar
            activeTab={activeTab}
            addressValue={addressValue}
            adblockEnabled={store.settings.adblockEnabled}
            totalBlocked={store.totalBlocked}
            isBookmarked={isBookmarked}
            canGoBack={canGoBack}
            canGoForward={canGoForward}
            tabLayout={store.settings.tabLayout}
            activeDrawer={drawer}
            accentColor={store.settings.accentColor}
            inputRef={omniboxRef}
            onAddressChange={setAddressValue}
            onSubmitAddress={(raw) => handleNavigate(raw)}
            onGoBack={handleGoBack}
            onGoForward={handleGoForward}
            onReload={handleReload}
            onGoHome={handleGoHome}
            onToggleBookmark={handleToggleBookmark}
            onToggleAdblock={() =>
              handleUpdateSettings({
                adblockEnabled: !store.settings.adblockEnabled,
              })
            }
            onOpenDrawer={setDrawer}
          />

          <WebContentView
            activeTab={activeTab}
            isDesktop={isDesktop}
            pinnedSites={store.pinnedSites}
            searchEngine={store.settings.searchEngine}
            accentColor={store.settings.accentColor}
            totalBlocked={store.totalBlocked}
            adblockEnabled={store.settings.adblockEnabled}
            onSyncBounds={handleSyncBounds}
            onNavigate={(raw) => handleNavigate(raw)}
            onAddPin={handleAddPin}
            onRemovePin={handleRemovePin}
            onChangeAccent={(hex) => handleUpdateSettings({ accentColor: hex })}
          />
        </main>

        <BrowserDrawer
          drawer={drawer}
          store={store}
          downloads={downloads}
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
          onUpdateSettings={handleUpdateSettings}
          onCheckUpdates={handleCheckUpdates}
          onInstallUpdate={handleInstallUpdate}
        />

        {notice && (
          <div
            role="status"
            aria-live="polite"
            className="pointer-events-none fixed bottom-4 left-1/2 z-50 -translate-x-1/2 rounded-lg border border-white/15 bg-[#171A22] px-4 py-2 text-xs font-medium text-[#ECEEF2] shadow-lg"
          >
            {notice}
          </div>
        )}
      </div>
    </div>
  );
}
