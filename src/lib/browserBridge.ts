import {
  BootstrapPayload,
  BrowserSettings,
  BrowserStore,
  ButtonRect,
  ContentBounds,
  DownloadItem,
  NEWTAB_URL,
  ShortcutAction,
  TabMeta,
  UpdateCheckState,
} from '../types/browser';
import { APP_VERSION } from '../utils/browserState';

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
  createTab: (url?: string) => tauriInvoke<TabMeta>('create_tab', { url: url ?? NEWTAB_URL }),
  closeTab: (tabId: string) => tauriInvoke<void>('close_tab', { tabId }),
  switchTab: (tabId: string) => tauriInvoke<void>('switch_tab', { tabId }),
  navigateTab: (tabId: string, input: string) =>
    tauriInvoke<void>('navigate_tab', { tabId, input }),
  goBack: (tabId: string) => tauriInvoke<void>('tab_go_back', { tabId }),
  goForward: (tabId: string) => tauriInvoke<void>('tab_go_forward', { tabId }),
  reload: (tabId: string) => tauriInvoke<void>('tab_reload', { tabId }),
  goHome: (tabId: string) => tauriInvoke<void>('tab_go_home', { tabId }),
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
  savePinnedSite: (title: string, url: string, accent: string) =>
    tauriInvoke<BrowserStore>('save_pinned_site', { title, url, accent }),
  removePinnedSite: (id: string) => tauriInvoke<BrowserStore>('remove_pinned_site', { id }),
  updateSettings: (settings: BrowserSettings) =>
    tauriInvoke<BrowserStore>('update_settings', { settings }),
  clearDownloads: () => tauriInvoke<void>('clear_downloads'),
  minimizeWindow: () => tauriInvoke<void>('win_minimize'),
  toggleMaximizeWindow: () => tauriInvoke<void>('win_toggle_maximize'),
  closeWindow: () => tauriInvoke<void>('win_close'),
  subscribeDownloads: (handler: (items: DownloadItem[]) => void) =>
    tauriListen<DownloadItem[]>('diynosk://downloads-changed', handler),
  subscribeTabs: (handler: (data: { tabs: TabMeta[]; activeTabId: string | null }) => void) =>
    tauriListen<{ tabs: TabMeta[]; activeTabId: string | null }>('diynosk://tabs-changed', handler),
  subscribeBlocked: (handler: (data: { tabId: string; domain: string; totalBlocked: number }) => void) =>
    tauriListen<{ tabId: string; domain: string; totalBlocked: number }>(
      'diynosk://blocked',
      handler
    ),
  subscribeShortcut: (handler: (data: { action: ShortcutAction }) => void) =>
    tauriListen<{ action: ShortcutAction }>('diynosk://shortcut', handler),
  subscribeMaxButtonHover: (handler: (hovered: boolean) => void) =>
    tauriListen<boolean>('diynosk://max-btn-hover', handler),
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
    return { status: 'installing', message: 'Restarting Diynosk to apply update…' };
  } catch (err) {
    return {
      status: 'error',
      message: err instanceof Error ? err.message : 'Failed to install update.',
    };
  }
}
