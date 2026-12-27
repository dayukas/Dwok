import {
  Bookmark,
  Columns2,
  Cpu,
  Download,
  EyeOff,
  Fingerprint,
  History,
  Keyboard,
  Lock,
  Minus,
  Plus,
  RotateCcw,
  Search,
  Settings,
  Shield,
  Trash2,
  UserCheck,
  ZoomIn,
} from 'lucide-react';
import {
  BrowserSettings,
  DrawerTab,
  FingerprintMode,
  PermissionDecision,
  SitePermissionRule,
  TabMeta,
} from '../../types/browser';
import { PROFILE_PRESETS, resolveSitePermission, stepZoom } from '../../utils/browserState';
import { getDisplayHost, getOriginKey, isSecureUrl } from '../../utils/url';
import { ActivePopover } from './OmniboxBar';

interface OmniboxPopoversProps {
  activePopover: ActivePopover;
  activeTab: TabMeta | null;
  settings: BrowserSettings;
  totalBlocked: number;
  sitePermissions: SitePermissionRule[];
  recentlyClosedCount: number;
  onClosePopover: () => void;
  onUpdateSettings: (patch: Partial<BrowserSettings>) => void;
  onUpdateSitePermission: (rule: SitePermissionRule) => void;
  onSetZoom: (zoomLevel: number) => void;
  onNewTab: (isPrivate?: boolean) => void;
  onRestoreClosedTab: () => void;
  onOpenFind: () => void;
  onToggleSplit: () => void;
  onOpenDrawer: (drawer: Exclude<DrawerTab, null>) => void;
  onClearRecentHistory: () => void;
}

const PERMISSION_LABELS: Array<{
  key: keyof Omit<SitePermissionRule, 'origin'>;
  label: string;
}> = [
  { key: 'camera', label: 'Camera' },
  { key: 'microphone', label: 'Microphone' },
  { key: 'location', label: 'Location' },
  { key: 'notifications', label: 'Notifications' },
];

export function OmniboxPopovers({
  activePopover,
  activeTab,
  settings,
  totalBlocked,
  sitePermissions,
  recentlyClosedCount,
  onClosePopover,
  onUpdateSettings,
  onUpdateSitePermission,
  onSetZoom,
  onNewTab,
  onRestoreClosedTab,
  onOpenFind,
  onToggleSplit,
  onOpenDrawer,
  onClearRecentHistory,
}: OmniboxPopoversProps) {
  if (!activePopover) return null;

  const origin = activeTab ? getOriginKey(activeTab.url) : 'diynosk://newtab';
  const currentPerm = resolveSitePermission(sitePermissions, origin);
  const currentZoom = activeTab?.zoomLevel ?? 1;
  const zoomPercent = Math.round(currentZoom * 100);
  const secure = activeTab ? isSecureUrl(activeTab.url) : true;

  return (
    <div
      className="fixed inset-0 z-40"
      onClick={onClosePopover}
      aria-hidden="false"
    >
      {/* Brave-Style Shields Popover */}
      {activePopover === 'shields' && (
        <div
          role="dialog"
          aria-label="Diynosk Shields"
          onClick={(e) => e.stopPropagation()}
          className="absolute right-14 top-22 w-80 rounded-xl border border-[var(--diynosk-border)] bg-[var(--diynosk-surface-elevated)] p-4 text-[var(--diynosk-text)] shadow-2xl"
        >
          <div className="flex items-start justify-between gap-3 border-b border-[var(--diynosk-border)] pb-3">
            <div className="flex items-center gap-2.5">
              <Shield className="h-5 w-5 shrink-0" style={{ color: settings.accentColor }} />
              <div>
                <div className="text-sm font-semibold">Diynosk Shields</div>
                <div className="text-[11px] text-[var(--diynosk-muted)]">
                  {activeTab && !activeTab.isInternal
                    ? getDisplayHost(activeTab.url)
                    : 'Global protection active'}
                </div>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.adblockEnabled}
              aria-label="Toggle Shields tracker blocking"
              onClick={() => onUpdateSettings({ adblockEnabled: !settings.adblockEnabled })}
              className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${
                settings.adblockEnabled ? '' : 'bg-white/20'
              }`}
              style={
                settings.adblockEnabled
                  ? { backgroundColor: settings.accentColor }
                  : undefined
              }
            >
              <span
                className={`block h-3.5 w-3.5 rounded-full bg-white transition-transform ${
                  settings.adblockEnabled ? 'translate-x-4.5' : 'translate-x-0.5'
                }`}
              />
            </button>
          </div>

          <div className="mt-3 flex items-baseline justify-between rounded-lg bg-[var(--diynosk-surface)] px-3 py-2.5">
            <span className="text-xs text-[var(--diynosk-muted)]">
              Trackers &amp; ads blocked
            </span>
            <span className="font-mono-tabular text-base font-semibold">
              {totalBlocked}
            </span>
          </div>

          <div className="mt-3 space-y-3 text-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Fingerprint className="h-3.5 w-3.5 text-[var(--diynosk-muted)]" />
                <span>Fingerprinting shield</span>
              </div>
              <select
                aria-label="Fingerprint protection level"
                value={settings.fingerprintProtection}
                onChange={(e) =>
                  onUpdateSettings({
                    fingerprintProtection: e.target.value as FingerprintMode,
                  })
                }
                className="rounded-md border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] px-2 py-1 text-xs focus:outline-none"
              >
                <option value="off">Off</option>
                <option value="standard">Standard</option>
                <option value="strict">Strict</option>
              </select>
            </div>

            <label className="flex cursor-pointer items-center justify-between gap-2">
              <span>Upgrade connections to HTTPS</span>
              <input
                type="checkbox"
                checked={settings.httpsUpgrade}
                onChange={(e) => onUpdateSettings({ httpsUpgrade: e.target.checked })}
                className="h-4 w-4 accent-[var(--diynosk-accent)]"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between gap-2">
              <span>Block third-party &amp; page scripts</span>
              <input
                type="checkbox"
                checked={settings.blockScripts}
                onChange={(e) => onUpdateSettings({ blockScripts: e.target.checked })}
                className="h-4 w-4 accent-[var(--diynosk-accent)]"
              />
            </label>
          </div>

          <button
            type="button"
            onClick={() => {
              onClosePopover();
              onOpenDrawer('devtools');
            }}
            className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-lg border border-[var(--diynosk-border)] py-1.5 text-xs font-medium hover:bg-[var(--diynosk-hover)]"
          >
            <Cpu className="h-3.5 w-3.5" />
            Inspect blocked requests
          </button>
        </div>
      )}

      {/* Site Info & Zero-Trust Permissions Popover (left Omnibox lock icon) */}
      {activePopover === 'site-info' && (
        <div
          role="dialog"
          aria-label="Site information and permissions"
          onClick={(e) => e.stopPropagation()}
          className="absolute left-36 top-22 w-80 rounded-xl border border-[var(--diynosk-border)] bg-[var(--diynosk-surface-elevated)] p-4 text-[var(--diynosk-text)] shadow-2xl"
        >
          <div className="flex items-center gap-2 border-b border-[var(--diynosk-border)] pb-3">
            <Lock
              className={`h-4 w-4 shrink-0 ${secure ? 'text-[#10B981]' : 'text-[#F59E0B]'}`}
            />
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold">
                {activeTab?.isInternal ? 'Diynosk Internal' : getDisplayHost(origin)}
              </div>
              <div className="text-[11px] text-[var(--diynosk-muted)]">
                {activeTab?.isInternal
                  ? 'Trusted local shell surface'
                  : secure
                    ? 'Connection encrypted (TLS / HTTPS)'
                    : 'Plain HTTP connection'}
              </div>
            </div>
          </div>

          <div className="mt-3 space-y-2.5">
            <div className="text-[11px] font-medium text-[var(--diynosk-muted)]">
              Site permissions (zero-trust default)
            </div>
            {PERMISSION_LABELS.map(({ key, label }) => (
              <div key={key} className="flex items-center justify-between text-xs">
                <span>{label}</span>
                <select
                  aria-label={`${label} permission`}
                  value={currentPerm[key]}
                  onChange={(e) =>
                    onUpdateSitePermission({
                      ...currentPerm,
                      [key]: e.target.value as PermissionDecision,
                    })
                  }
                  className="rounded-md border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] px-2 py-1 text-xs focus:outline-none"
                >
                  <option value="deny">Deny (Default)</option>
                  <option value="ask">Ask</option>
                  <option value="allow">Allow</option>
                </select>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Zoom Controls Popover */}
      {activePopover === 'zoom' && (
        <div
          role="dialog"
          aria-label="Page zoom"
          onClick={(e) => e.stopPropagation()}
          className="absolute right-44 top-22 w-60 rounded-xl border border-[var(--diynosk-border)] bg-[var(--diynosk-surface-elevated)] p-3 text-[var(--diynosk-text)] shadow-2xl"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium">Zoom</span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => onSetZoom(stepZoom(currentZoom, -1))}
                aria-label="Zoom out"
                className="flex h-7 w-7 items-center justify-center rounded-md border border-[var(--diynosk-border)] hover:bg-[var(--diynosk-hover)]"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <span className="font-mono-tabular w-12 text-center text-xs font-medium">
                {zoomPercent}%
              </span>
              <button
                type="button"
                onClick={() => onSetZoom(stepZoom(currentZoom, 1))}
                aria-label="Zoom in"
                className="flex h-7 w-7 items-center justify-center rounded-md border border-[var(--diynosk-border)] hover:bg-[var(--diynosk-hover)]"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onSetZoom(1.0)}
                className="rounded-md px-2 py-1 text-xs text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
              >
                Reset
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Identity / Profile Popover (`obscura` / Chrome profile style) */}
      {activePopover === 'profile' && (
        <div
          role="dialog"
          aria-label="Browser profiles"
          onClick={(e) => e.stopPropagation()}
          className="absolute right-10 top-22 w-64 rounded-xl border border-[var(--diynosk-border)] bg-[var(--diynosk-surface-elevated)] p-3 text-[var(--diynosk-text)] shadow-2xl"
        >
          <div className="flex items-center gap-2 border-b border-[var(--diynosk-border)] pb-2.5 text-xs font-semibold">
            <UserCheck className="h-4 w-4" style={{ color: settings.accentColor }} />
            <span>Browser Identity</span>
          </div>
          <div className="mt-2 space-y-1">
            {PROFILE_PRESETS.map((prof) => {
              const selected = settings.activeProfile === prof.id;
              return (
                <button
                  key={prof.id}
                  type="button"
                  onClick={() => {
                    onUpdateSettings({
                      activeProfile: prof.id,
                      fingerprintProtection: prof.id === 'Research' ? 'strict' : 'standard',
                    });
                    onClosePopover();
                  }}
                  className={`flex w-full flex-col rounded-lg px-2.5 py-2 text-left transition-colors ${
                    selected
                      ? 'bg-[var(--diynosk-hover)] text-[var(--diynosk-text)]'
                      : 'text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]'
                  }`}
                >
                  <span className="text-xs font-medium">{prof.label}</span>
                  <span className="text-[11px] opacity-80">{prof.note}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Chromium / Brave 3-Dot Main Menu */}
      {activePopover === 'menu' && (
        <div
          role="menu"
          aria-label="Browser menu"
          onClick={(e) => e.stopPropagation()}
          className="absolute right-2.5 top-22 w-64 rounded-xl border border-[var(--diynosk-border)] bg-[var(--diynosk-surface-elevated)] p-1.5 text-xs text-[var(--diynosk-text)] shadow-2xl"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onClosePopover();
              onNewTab(false);
            }}
            className="flex w-full items-center justify-between rounded-lg px-3 py-2 hover:bg-[var(--diynosk-hover)]"
          >
            <span className="flex items-center gap-2.5">
              <Plus className="h-3.5 w-3.5 text-[var(--diynosk-muted)]" />
              New tab
            </span>
            <kbd className="font-mono text-[10px] text-[var(--diynosk-muted)]">Ctrl+T</kbd>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onClosePopover();
              onNewTab(true);
            }}
            className="flex w-full items-center justify-between rounded-lg px-3 py-2 hover:bg-[var(--diynosk-hover)]"
          >
            <span className="flex items-center gap-2.5">
              <EyeOff className="h-3.5 w-3.5 text-[#A78BFA]" />
              New Private tab
            </span>
            <kbd className="font-mono text-[10px] text-[var(--diynosk-muted)]">Ctrl+Shift+N</kbd>
          </button>

          <button
            type="button"
            role="menuitem"
            disabled={recentlyClosedCount === 0}
            onClick={() => {
              onClosePopover();
              onRestoreClosedTab();
            }}
            className="flex w-full items-center justify-between rounded-lg px-3 py-2 hover:bg-[var(--diynosk-hover)] disabled:opacity-40"
          >
            <span className="flex items-center gap-2.5">
              <RotateCcw className="h-3.5 w-3.5 text-[var(--diynosk-muted)]" />
              Reopen closed tab
            </span>
            <kbd className="font-mono text-[10px] text-[var(--diynosk-muted)]">Ctrl+Shift+T</kbd>
          </button>

          <div className="my-1.5 border-t border-[var(--diynosk-border)]" />

          {/* Inline Zoom row like Chrome/Brave */}
          <div className="flex items-center justify-between px-3 py-1.5">
            <span className="flex items-center gap-2.5">
              <ZoomIn className="h-3.5 w-3.5 text-[var(--diynosk-muted)]" />
              Zoom
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => onSetZoom(stepZoom(currentZoom, -1))}
                aria-label="Zoom out"
                className="flex h-6 w-6 items-center justify-center rounded border border-[var(--diynosk-border)] hover:bg-[var(--diynosk-hover)]"
              >
                <Minus className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => onSetZoom(1.0)}
                title="Reset zoom"
                className="font-mono-tabular w-11 text-center text-[11px] hover:underline"
              >
                {zoomPercent}%
              </button>
              <button
                type="button"
                onClick={() => onSetZoom(stepZoom(currentZoom, 1))}
                aria-label="Zoom in"
                className="flex h-6 w-6 items-center justify-center rounded border border-[var(--diynosk-border)] hover:bg-[var(--diynosk-hover)]"
              >
                <Plus className="h-3 w-3" />
              </button>
            </div>
          </div>

          <div className="my-1.5 border-t border-[var(--diynosk-border)]" />

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onClosePopover();
              onOpenFind();
            }}
            className="flex w-full items-center justify-between rounded-lg px-3 py-2 hover:bg-[var(--diynosk-hover)]"
          >
            <span className="flex items-center gap-2.5">
              <Search className="h-3.5 w-3.5 text-[var(--diynosk-muted)]" />
              Find in page
            </span>
            <kbd className="font-mono text-[10px] text-[var(--diynosk-muted)]">Ctrl+F</kbd>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onClosePopover();
              onToggleSplit();
            }}
            className="flex w-full items-center justify-between rounded-lg px-3 py-2 hover:bg-[var(--diynosk-hover)]"
          >
            <span className="flex items-center gap-2.5">
              <Columns2 className="h-3.5 w-3.5 text-[var(--diynosk-muted)]" />
              Split view
            </span>
            <kbd className="font-mono text-[10px] text-[var(--diynosk-muted)]">Ctrl+\</kbd>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onUpdateSettings({ bookmarksBarVisible: !settings.bookmarksBarVisible });
              onClosePopover();
            }}
            className="flex w-full items-center justify-between rounded-lg px-3 py-2 hover:bg-[var(--diynosk-hover)]"
          >
            <span className="flex items-center gap-2.5">
              <Bookmark className="h-3.5 w-3.5 text-[var(--diynosk-muted)]" />
              {settings.bookmarksBarVisible ? 'Hide bookmarks bar' : 'Show bookmarks bar'}
            </span>
            <kbd className="font-mono text-[10px] text-[var(--diynosk-muted)]">Ctrl+Shift+B</kbd>
          </button>

          <div className="my-1.5 border-t border-[var(--diynosk-border)]" />

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onClosePopover();
              onOpenDrawer('bookmarks');
            }}
            className="flex w-full items-center justify-between rounded-lg px-3 py-2 hover:bg-[var(--diynosk-hover)]"
          >
            <span className="flex items-center gap-2.5">
              <Bookmark className="h-3.5 w-3.5 text-[var(--diynosk-muted)]" />
              Bookmarks manager
            </span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onClosePopover();
              onOpenDrawer('history');
            }}
            className="flex w-full items-center justify-between rounded-lg px-3 py-2 hover:bg-[var(--diynosk-hover)]"
          >
            <span className="flex items-center gap-2.5">
              <History className="h-3.5 w-3.5 text-[var(--diynosk-muted)]" />
              History
            </span>
            <kbd className="font-mono text-[10px] text-[var(--diynosk-muted)]">Ctrl+H</kbd>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onClosePopover();
              onOpenDrawer('downloads');
            }}
            className="flex w-full items-center justify-between rounded-lg px-3 py-2 hover:bg-[var(--diynosk-hover)]"
          >
            <span className="flex items-center gap-2.5">
              <Download className="h-3.5 w-3.5 text-[var(--diynosk-muted)]" />
              Downloads
            </span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onClosePopover();
              onOpenDrawer('devtools');
            }}
            className="flex w-full items-center justify-between rounded-lg px-3 py-2 hover:bg-[var(--diynosk-hover)]"
          >
            <span className="flex items-center gap-2.5">
              <Cpu className="h-3.5 w-3.5 text-[var(--diynosk-muted)]" />
              Engine &amp; Privacy Inspector
            </span>
            <kbd className="font-mono text-[10px] text-[var(--diynosk-muted)]">F12</kbd>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onClosePopover();
              onOpenDrawer('shortcuts');
            }}
            className="flex w-full items-center justify-between rounded-lg px-3 py-2 hover:bg-[var(--diynosk-hover)]"
          >
            <span className="flex items-center gap-2.5">
              <Keyboard className="h-3.5 w-3.5 text-[var(--diynosk-muted)]" />
              Keyboard shortcuts
            </span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onClosePopover();
              onClearRecentHistory();
            }}
            className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-[#F87171] hover:bg-[var(--diynosk-hover)]"
          >
            <span className="flex items-center gap-2.5">
              <Trash2 className="h-3.5 w-3.5" />
              Clear browsing data…
            </span>
          </button>

          <div className="my-1.5 border-t border-[var(--diynosk-border)]" />

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onClosePopover();
              onOpenDrawer('settings');
            }}
            className="flex w-full items-center justify-between rounded-lg px-3 py-2 hover:bg-[var(--diynosk-hover)]"
          >
            <span className="flex items-center gap-2.5">
              <Settings className="h-3.5 w-3.5 text-[var(--diynosk-muted)]" />
              Settings
            </span>
          </button>
        </div>
      )}
    </div>
  );
}
