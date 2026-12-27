import {
  BlockedRequestLog,
  BootstrapPayload,
  BrowserSettings,
  BrowserStore,
  ButtonRect,
  ClosedTabEntry,
  ContentBounds,
  DownloadItem,
  NEWTAB_URL,
  PermissionRememberMode,
  PermissionRequestEvent,
  ShortcutAction,
  SitePermissionKind,
  SitePermissionRule,
  TabMeta,
  UpdateCheckState,
} from '../types/browser';
import { APP_VERSION } from '../utils/browserState';
import type {
  VaultEntryInput,
  VaultEntryMetadata,
  VaultImportResult,
  VaultStatus,
} from '../utils/passwordVault';

export type {
  VaultEntryInput,
  VaultEntryMetadata,
  VaultImportResult,
  VaultStatus,
};

declare global {
  interface Window {
    __TAURI_INTERNALS__?: unknown;
  }
}

export function isTauriRuntime(): boolean {
  return typeof window !== 'undefined' && Boolean(window.__TAURI_INTERNALS__);
}

export async function tauriInvoke<T>(
  command: string,
  args?: Record<string, unknown>
): Promise<T> {
  const { invoke } = await import('@tauri-apps/api/core');
  return invoke<T>(command, args);
}

export async function tauriListen<T>(
  event: string,
  handler: (payload: T) => void
): Promise<() => void> {
  const { listen } = await import('@tauri-apps/api/event');
  return listen<T>(event, (ev) => handler(ev.payload));
}

export const desktopBridge = {
  getBootstrapState: () => tauriInvoke<BootstrapPayload>('get_bootstrap_state'),
  createTab: (url?: string, isPrivate?: boolean, spaceId?: string) =>
    tauriInvoke<TabMeta>('create_tab', {
      url: url ?? NEWTAB_URL,
      isPrivate: Boolean(isPrivate),
      spaceId: spaceId ?? 'personal',
    }),
  closeTab: (tabId: string) => tauriInvoke<void>('close_tab', { tabId }),
  restoreClosedTab: (index?: number) =>
    tauriInvoke<TabMeta | null>('restore_closed_tab', { index }),
  switchTab: (tabId: string) => tauriInvoke<void>('switch_tab', { tabId }),
  togglePinTab: (tabId: string) => tauriInvoke<void>('toggle_pin_tab', { tabId }),
  toggleMuteTab: (tabId: string) => tauriInvoke<void>('toggle_mute_tab', { tabId }),
  setTabZoom: (tabId: string, zoomLevel: number) =>
    tauriInvoke<void>('set_tab_zoom', { tabId, zoomLevel }),
  navigateTab: (tabId: string, input: string) =>
    tauriInvoke<void>('navigate_tab', { tabId, input }),
  goBack: (tabId: string) => tauriInvoke<void>('tab_go_back', { tabId }),
  goForward: (tabId: string) => tauriInvoke<void>('tab_go_forward', { tabId }),
  reload: (tabId: string) => tauriInvoke<void>('tab_reload', { tabId }),
  goHome: (tabId: string) => tauriInvoke<void>('tab_go_home', { tabId }),
  printTab: (tabId: string) => tauriInvoke<void>('tab_print', { tabId }),
  findInPage: (tabId: string, query: string, backwards?: boolean) =>
    tauriInvoke<void>('find_in_page', { tabId, query, backwards: Boolean(backwards) }),
  applyReaderMode: (tabId: string, enabled: boolean) =>
    tauriInvoke<void>('apply_reader_mode', { tabId, enabled }),
  syncContentBounds: (bounds: ContentBounds) =>
    tauriInvoke<void>('sync_content_bounds', { bounds }),
  syncMaximizeButtonRect: (rect: ButtonRect | null) =>
    tauriInvoke<void>('sync_maximize_button_rect', { rect }),
  setOverlayOpen: (open: boolean) => tauriInvoke<void>('set_overlay_open', { open }),
  addBookmark: (title: string, url: string) =>
    tauriInvoke<BrowserStore>('add_bookmark', { title, url }),
  removeBookmark: (id: string) => tauriInvoke<BrowserStore>('remove_bookmark', { id }),
  deleteHistoryEntry: (id: string) =>
    tauriInvoke<BrowserStore>('delete_history_entry', { id }),
  clearHistory: () => tauriInvoke<BrowserStore>('clear_history'),
  clearBrowsingData: (options: {
    clearHistory: boolean;
    clearDownloads: boolean;
    clearPermissions: boolean;
    clearClosedTabs: boolean;
  }) => tauriInvoke<BrowserStore>('clear_browsing_data', options),
  updateSitePermission: (rule: SitePermissionRule) =>
    tauriInvoke<BrowserStore>('update_site_permission', { rule }),
  removeSitePermission: (origin: string) =>
    tauriInvoke<BrowserStore>('remove_site_permission', { origin }),
  resolvePermissionRequest: (
    origin: string,
    kind: SitePermissionKind,
    allow: boolean,
    remember: PermissionRememberMode
  ) =>
    tauriInvoke<BrowserStore>('resolve_permission_request', {
      origin,
      kind,
      allow,
      remember,
    }),
  savePinnedSite: (title: string, url: string, accent: string) =>
    tauriInvoke<BrowserStore>('save_pinned_site', { title, url, accent }),
  removePinnedSite: (id: string) => tauriInvoke<BrowserStore>('remove_pinned_site', { id }),
  updateSettings: (settings: BrowserSettings) =>
    tauriInvoke<BrowserStore>('update_settings', { settings }),
  clearDownloads: () => tauriInvoke<void>('clear_downloads'),
  addUnpackedExtension: (folderPath: string) =>
    tauriInvoke<BrowserStore>('add_unpacked_extension', { folderPath }),
  toggleExtension: (id: string) => tauriInvoke<BrowserStore>('toggle_extension', { id }),
  toggleExtensionPin: (id: string) => tauriInvoke<BrowserStore>('toggle_extension_pin', { id }),
  removeExtension: (id: string) => tauriInvoke<BrowserStore>('remove_extension', { id }),
  removeDownload: (id: string) => tauriInvoke<void>('remove_download', { id }),
  updateDownloadStatus: (id: string, status: string) =>
    tauriInvoke<void>('update_download_status', { id, status }),
  installChromeExtension: (input: string, displayName?: string) =>
    tauriInvoke<BrowserStore>('install_chrome_extension', { input, displayName }),
  vaultStatus: () => tauriInvoke<VaultStatus>('vault_status'),
  vaultListMetadata: (query?: string, matchUrl?: string) =>
    tauriInvoke<VaultEntryMetadata[]>('vault_list_metadata', { query, matchUrl }),
  vaultSaveEntry: (entry: VaultEntryInput) =>
    tauriInvoke<VaultEntryMetadata>('vault_save_entry', { entry }),
  vaultDeleteEntry: (id: string) => tauriInvoke<boolean>('vault_delete_entry', { id }),
  vaultRevealPassword: (id: string) => tauriInvoke<string>('vault_reveal_password', { id }),
  vaultImportCsv: (rawCsv: string) =>
    tauriInvoke<VaultImportResult>('vault_import_csv', { rawCsv }),
  vaultWipe: () => tauriInvoke<void>('vault_wipe'),
  minimizeWindow: () => tauriInvoke<void>('win_minimize'),
  toggleMaximizeWindow: () => tauriInvoke<void>('win_toggle_maximize'),
  closeWindow: () => tauriInvoke<void>('win_close'),
  subscribeDownloads: (handler: (items: DownloadItem[]) => void) =>
    tauriListen<DownloadItem[]>('diynosk://downloads-changed', handler),
  subscribeTabs: (
    handler: (data: {
      tabs: TabMeta[];
      activeTabId: string | null;
      recentlyClosed?: ClosedTabEntry[];
    }) => void
  ) =>
    tauriListen<{
      tabs: TabMeta[];
      activeTabId: string | null;
      recentlyClosed?: ClosedTabEntry[];
    }>('diynosk://tabs-changed', handler),
  subscribeBlocked: (
    handler: (data: {
      tabId: string;
      domain: string;
      totalBlocked: number;
      log?: BlockedRequestLog;
    }) => void
  ) =>
    tauriListen<{
      tabId: string;
      domain: string;
      totalBlocked: number;
      log?: BlockedRequestLog;
    }>('diynosk://blocked', handler),
  subscribeShortcut: (handler: (data: { action: ShortcutAction }) => void) =>
    tauriListen<{ action: ShortcutAction }>('diynosk://shortcut', handler),
  subscribeMaxButtonHover: (handler: (hovered: boolean) => void) =>
    tauriListen<boolean>('diynosk://max-btn-hover', handler),
  subscribePermissionRequest: (handler: (req: PermissionRequestEvent) => void) =>
    tauriListen<PermissionRequestEvent>('diynosk://permission-requested', handler),
};

export async function checkForAppUpdates(): Promise<UpdateCheckState> {
  if (!isTauriRuntime()) {
    return {
      status: 'up-to-date',
      latestVersion: APP_VERSION,
      message: `Preview mode running v${APP_VERSION}. Live signed update checks execute on Windows desktop builds via latest.json.`,
    };
  }

  try {
    const { check } = await import('@tauri-apps/plugin-updater');
    const update = await check();
    if (!update) {
      return {
        status: 'up-to-date',
        latestVersion: APP_VERSION,
        message: `You are running the latest version (v${APP_VERSION}).`,
      };
    }
    return {
      status: 'available',
      latestVersion: update.version,
      notes: update.body ?? 'Signed Windows update is ready to install.',
      message: `Version v${update.version} is available.`,
    };
  } catch (err) {
    return {
      status: 'error',
      message:
        err instanceof Error
          ? err.message
          : 'Could not reach the configured update endpoint.',
    };
  }
}

export async function installPendingUpdate(): Promise<UpdateCheckState> {
  if (!isTauriRuntime()) {
    return {
      status: 'up-to-date',
      message: 'Update installation is only available inside the Windows desktop app.',
    };
  }
  try {
    const { check } = await import('@tauri-apps/plugin-updater');
    const { relaunch } = await import('@tauri-apps/plugin-process');
    const update = await check();
    if (!update) {
      return {
        status: 'up-to-date',
        message: `Already up to date (v${APP_VERSION}).`,
      };
    }
    await update.downloadAndInstall();
    await relaunch();
    return { status: 'installing', message: 'Restarting Dwok to apply update…' };
  } catch (err) {
    return {
      status: 'error',
      message: err instanceof Error ? err.message : 'Failed to install update.',
    };
  }
}
