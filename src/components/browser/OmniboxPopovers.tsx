import {
  ArrowDownAZ,
  Bookmark,
  BookMarked,
  Check,
  ChevronRight,
  ClipboardPaste,
  Columns2,
  Copy,
  Cpu,
  Download,
  EyeOff,
  FileCode2,
  FileText,
  FolderClock,
  FolderPlus,
  HelpCircle,
  History,
  KeyRound,
  Keyboard,
  Lock,
  Maximize2,
  Minimize2,
  Minus,
  Moon,
  Plus,
  Printer,
  Puzzle,
  QrCode,
  RefreshCw,
  RotateCcw,
  Search,
  Settings,
  Trash2,
  X,
  ZoomIn,
} from 'lucide-react';
import {
  BlockedRequestLog,
  BrowserExtensionItem,
  BrowserProfile,
  BrowserSettings,
  ClosedTabEntry,
  DownloadItem,
  DrawerTab,
  PageExportFormat,
  PermissionDecision,
  SettingsSection,
  SitePermissionKind,
  SitePermissionRule,
  TabMeta,
} from '../../types/browser';
import { normalizeHost } from '../../utils/adblock';
import {
  PROFILE_PRESETS,
  resolveSitePermission,
  resolveSiteRule,
  stepZoom,
} from '../../utils/browserState';
import { getDisplayHost, getOriginKey, isSecureUrl } from '../../utils/url';
import { BookmarkEditorPopover } from './BookmarkEditorPopover';
import { DownloadsPopover } from './DownloadsPopover';
import { ExtensionsPopover } from './ExtensionsPopover';
import { ActivePopover, PopoverAnchor } from './OmniboxBar';
import { PasswordVaultPopover } from './PasswordVaultPopover';
import { SelectMenu } from './SelectMenu';
import { ShieldsPanel } from './ShieldsPanel';
import { SiteFavicon } from './SiteFavicon';
import { VaultEntryMetadata, VaultStatus } from '../../utils/passwordVault';

interface OmniboxPopoversProps {
  activePopover: ActivePopover;
  popoverAnchor: PopoverAnchor | null;
  activeTab: TabMeta | null;
  settings: BrowserSettings;
  totalBlocked: number;
  blockedLogs: BlockedRequestLog[];
  sitePermissions: SitePermissionRule[];
  recentlyClosedCount: number;
  bookmarkEditor: {
    mode: 'create' | 'edit';
    bookmarkId?: string;
    title: string;
    url: string;
    folder?: string;
  } | null;
  existingFolders: string[];
  onClosePopover: () => void;
  onUpdateSettings: (patch: Partial<BrowserSettings>) => void;
  onUpdateSitePermission: (rule: SitePermissionRule) => void;
  onTriggerPermissionPrompt?: (origin: string, kind: SitePermissionKind) => void;
  onToggleSiteShieldsPause: (host: string) => void;
  onSaveBookmark: (data: { title: string; url: string; folder?: string }) => void;
  onRemoveBookmarkById: (id: string) => void;
  onSetZoom: (zoomLevel: number) => void;
  onNewTab: (isPrivate?: boolean) => void;
  onRestoreClosedTab: () => void;
  onSleepInactiveTabs: () => void;
  onOpenFind: () => void;
  onToggleSplit: () => void;
  onOpenDrawer: (drawer: Exclude<DrawerTab, null>) => void;
  onOpenSettingsSection: (section: SettingsSection) => void;
  onOpenClearData: () => void;
  onCopyCleanUrl: () => void;
  onPrintPage: () => void;
  onExportPage: (format: PageExportFormat) => void;
  onClearOriginData: (origin: string, host: string) => void;
  extensions?: BrowserExtensionItem[];
  onToggleExtension?: (id: string) => void;
  onToggleExtensionPin?: (id: string) => void;
  onRemoveExtension?: (id: string) => void;
  downloads?: DownloadItem[];
  onPauseDownload?: (id: string) => void;
  onResumeDownload?: (id: string) => void;
  onCancelDownload?: (id: string) => void;
  onRetryDownload?: (id: string) => void;
  onSaveSiteRuleForHost: (host: string) => void;
  onRemoveSiteRuleForHost: (host: string) => void;
  isDesktop?: boolean;
  vaultStatus?: VaultStatus;
  vaultEntries?: VaultEntryMetadata[];
  onCopyText?: (text: string, label: string) => void;
  onCopyVaultPassword?: (id: string) => Promise<void>;
  onAutofillEntry?: (entry: VaultEntryMetadata) => Promise<void>;
  googleEmail?: string | null;
  gmailUnreadCount?: number | null;
  onShredHost?: (host: string) => void;
  recentlyClosedItems?: ClosedTabEntry[];
  onRestoreClosedTabAt?: (index: number) => void;
  onOpenQrCode?: (url: string) => void;
  isInReadingList?: boolean;
  onToggleReadingListCurrent?: () => void;
  duplicateCount?: number;
  onPasteAndGo?: () => void;
  onOpenSessions?: () => void;
  onCopyAllTabUrls?: () => void;
  onCloseDuplicateTabs?: () => void;
  onBookmarkAllTabs?: () => void;
  onReloadAllTabs?: () => void;
  onSortTabsByDomain?: () => void;
  onCopyMarkdownLink?: () => void;
}

const PERMISSION_LABELS: Array<{
  key: keyof Omit<SitePermissionRule, 'origin'>;
  label: string;
}> = [
  { key: 'camera', label: 'Camera' },
  { key: 'microphone', label: 'Microphone' },
  { key: 'location', label: 'Location' },
  { key: 'notifications', label: 'Notifications' },
  { key: 'clipboard', label: 'Clipboard read' },
  { key: 'screen', label: 'Screen capture' },
];

function anchoredStyle(anchor: PopoverAnchor | null, width: number, alignRight: boolean) {
  if (!anchor) {
    return alignRight ? { top: 84, right: 12 } : { top: 84, left: 12 };
  }
  const top = Math.min(anchor.bottom + 8, window.innerHeight - 120);
  if (alignRight) {
    const right = Math.max(8, window.innerWidth - anchor.right);
    return { top, right: Math.min(right, window.innerWidth - width - 8) };
  }
  const left = Math.max(8, Math.min(anchor.left, window.innerWidth - width - 8));
  return { top, left };
}

export function OmniboxPopovers({
  activePopover,
  popoverAnchor,
  activeTab,
  settings,
  totalBlocked,
  blockedLogs,
  sitePermissions,
  recentlyClosedCount,
  bookmarkEditor,
  existingFolders,
  onClosePopover,
  onUpdateSettings,
  onUpdateSitePermission,
  onTriggerPermissionPrompt,
  onToggleSiteShieldsPause,
  onSaveBookmark,
  onRemoveBookmarkById,
  onSetZoom,
  onNewTab,
  onRestoreClosedTab,
  onSleepInactiveTabs,
  onOpenFind,
  onToggleSplit,
  onOpenDrawer,
  onOpenSettingsSection,
  onOpenClearData,
  onCopyCleanUrl,
  onPrintPage,
  onExportPage,
  onClearOriginData,
  extensions = [],
  onToggleExtension,
  onToggleExtensionPin,
  onRemoveExtension,
  downloads = [],
  onPauseDownload,
  onResumeDownload,
  onCancelDownload,
  onRetryDownload,
  onSaveSiteRuleForHost,
  onRemoveSiteRuleForHost,
  isDesktop = false,
  vaultStatus = { available: false, entryCount: 0, backend: 'Web preview', error: null },
  vaultEntries = [],
  onCopyText,
  onCopyVaultPassword,
  onAutofillEntry,
  googleEmail = null,
  gmailUnreadCount = null,
  onShredHost,
  recentlyClosedItems = [],
  onRestoreClosedTabAt,
  onOpenQrCode,
  isInReadingList = false,
  onToggleReadingListCurrent,
  duplicateCount = 0,
  onPasteAndGo,
  onOpenSessions,
  onCopyAllTabUrls,
  onCloseDuplicateTabs,
  onBookmarkAllTabs,
  onReloadAllTabs,
  onSortTabsByDomain,
  onCopyMarkdownLink,
}: OmniboxPopoversProps) {
  if (!activePopover) return null;

  const origin = activeTab ? getOriginKey(activeTab.url) : 'diynosk://newtab';
  const currentHost =
    activeTab && !activeTab.isInternal ? normalizeHost(activeTab.url) : '';
  const activeSiteRule = currentHost
    ? resolveSiteRule(settings.siteRules ?? [], currentHost)
    : null;
  const currentPerm = resolveSitePermission(sitePermissions, origin);
  const currentZoom = activeTab?.zoomLevel ?? 1;
  const zoomPercent = Math.round(currentZoom * 100);
  const secure = activeTab ? isSecureUrl(activeTab.url) : true;
  const allProfiles: BrowserProfile[] = [
    ...PROFILE_PRESETS,
    ...(settings.customProfiles ?? []),
  ];

  return (
    <div
      className="fixed inset-0 z-40"
      onClick={onClosePopover}
      aria-hidden="false"
    >
      {/* Brave-Style Shields Popover */}
      {activePopover === 'shields' && (
        <ShieldsPanel
          style={anchoredStyle(popoverAnchor, 356, true)}
          activeTab={activeTab}
          settings={settings}
          totalBlocked={totalBlocked}
          blockedLogs={blockedLogs}
          onClose={onClosePopover}
          onUpdateSettings={onUpdateSettings}
          onToggleSiteShieldsPause={onToggleSiteShieldsPause}
          onOpenSettingsSection={onOpenSettingsSection}
          onOpenInspector={() => onOpenDrawer('devtools')}
          onShredHost={onShredHost}
        />
      )}

      {/* Extensions Toolbar Popover */}
      {activePopover === 'extensions' && (
        <ExtensionsPopover
          style={anchoredStyle(popoverAnchor, 312, true)}
          extensions={extensions}
          onToggleExtension={(id) => onToggleExtension?.(id)}
          onTogglePin={(id) => onToggleExtensionPin?.(id)}
          onRemoveExtension={(id) => onRemoveExtension?.(id)}
          onOpenManage={() => onOpenSettingsSection('extensions')}
          onClose={onClosePopover}
        />
      )}

      {/* Downloads Toolbar Popover */}
      {activePopover === 'downloads' && (
        <DownloadsPopover
          style={anchoredStyle(popoverAnchor, 340, true)}
          downloads={downloads}
          accentColor={settings.accentColor}
          onPauseDownload={(id) => onPauseDownload?.(id)}
          onResumeDownload={(id) => onResumeDownload?.(id)}
          onCancelDownload={(id) => onCancelDownload?.(id)}
          onRetryDownload={(id) => onRetryDownload?.(id)}
          onOpenAllDownloads={() => onOpenDrawer('downloads')}
          onClose={onClosePopover}
        />
      )}

      {/* Password Vault & Autofill Popover */}
      {activePopover === 'passwords' && (
        <PasswordVaultPopover
          style={anchoredStyle(popoverAnchor, 336, true)}
          activeTab={activeTab}
          isDesktop={isDesktop}
          vaultStatus={vaultStatus}
          entries={vaultEntries}
          autofillEnabled={settings.passwordAutofillEnabled !== false}
          accentColor={settings.accentColor}
          onCopyUsername={(user) => onCopyText?.(user, 'Username copied')}
          onCopyPassword={async (id) => {
            if (onCopyVaultPassword) await onCopyVaultPassword(id);
          }}
          onAutofillEntry={async (entry) => {
            if (onAutofillEntry) await onAutofillEntry(entry);
          }}
          onOpenVaultSettings={() => onOpenSettingsSection('passwords')}
          onClose={onClosePopover}
        />
      )}

      {/* Chrome/Brave Bookmark Editor Popover */}
      {activePopover === 'bookmark' && bookmarkEditor && (
        <BookmarkEditorPopover
          style={anchoredStyle(popoverAnchor, 320, true)}
          mode={bookmarkEditor.mode}
          initialTitle={bookmarkEditor.title}
          initialUrl={bookmarkEditor.url}
          initialFolder={bookmarkEditor.folder}
          existingFolders={existingFolders}
          accentColor={settings.accentColor}
          onSave={onSaveBookmark}
          onRemove={
            bookmarkEditor.bookmarkId
              ? () => onRemoveBookmarkById(bookmarkEditor.bookmarkId!)
              : undefined
          }
          onClose={onClosePopover}
        />
      )}

      {/* Site Info & Zero-Trust Permissions Popover */}
      {activePopover === 'site-info' && (
        <div
          role="dialog"
          aria-label="Site information and permissions"
          onClick={(e) => e.stopPropagation()}
          style={anchoredStyle(popoverAnchor, 320, false)}
          className="fixed w-80 rounded-xl border border-[var(--diynosk-border)] bg-[var(--diynosk-surface-elevated)] p-4 text-[var(--diynosk-text)] shadow-2xl"
        >
          <div className="flex items-center justify-between gap-2 border-b border-[var(--diynosk-border)] pb-3">
            <div className="flex min-w-0 items-center gap-2">
              <Lock
                className={`h-4 w-4 shrink-0 ${secure ? 'text-[#10B981]' : 'text-[#F59E0B]'}`}
              />
              <div className="min-w-0">
                <div className="truncate text-sm font-semibold">
                  {activeTab?.isInternal ? 'Dwok Page' : getDisplayHost(origin)}
                </div>
                <div className="text-[11px] text-[var(--diynosk-muted)]">
                  {activeTab?.isInternal
                    ? 'Internal browser page'
                    : secure
                      ? 'Connection is secure (HTTPS)'
                      : 'Not secure (HTTP)'}
                </div>
              </div>
            </div>
            {!activeTab?.isInternal && activeTab && (
              <div className="flex shrink-0 items-center gap-0.5">
                {onToggleReadingListCurrent && (
                  <button
                    type="button"
                    onClick={() => {
                      onToggleReadingListCurrent();
                      onClosePopover();
                    }}
                    aria-label={isInReadingList ? 'Remove from reading list' : 'Save to reading list'}
                    title={isInReadingList ? 'Remove from reading list' : 'Save to reading list'}
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
                    style={isInReadingList ? { color: settings.accentColor } : undefined}
                  >
                    <BookMarked className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
                {onOpenQrCode && (
                  <button
                    type="button"
                    onClick={() => {
                      onOpenQrCode(activeTab.url);
                      onClosePopover();
                    }}
                    aria-label="Create QR code for this page"
                    title="Create QR code"
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
                  >
                    <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    onCopyCleanUrl();
                    onClosePopover();
                  }}
                  aria-label="Copy clean link"
                  title="Copy clean link (AMP & trackers stripped)"
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
                >
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>

          <div className="mt-3 space-y-2.5">
            <div className="text-[11px] font-medium text-[var(--diynosk-muted)]">
              Site permissions
            </div>
            {PERMISSION_LABELS.map(({ key, label }) => (
              <div key={key} className="flex items-center justify-between text-xs">
                <span>{label}</span>
                <SelectMenu
                  compact
                  ariaLabel={`${label} permission`}
                  value={currentPerm[key] ?? 'deny'}
                  menuWidthClass="min-w-[144px]"
                  options={[
                    { value: 'deny', label: 'Block (Default)' },
                    { value: 'ask', label: 'Ask' },
                    { value: 'allow', label: 'Allow' },
                  ]}
                  onChange={(next) =>
                    onUpdateSitePermission({
                      ...currentPerm,
                      [key]: next as PermissionDecision,
                    })
                  }
                />
              </div>
            ))}
            {!isDesktop && !activeTab?.isInternal && onTriggerPermissionPrompt && (
              <button
                type="button"
                onClick={() => {
                  onTriggerPermissionPrompt(origin, 'camera');
                  onClosePopover();
                }}
                className="mt-1 inline-flex text-[11px] font-medium hover:underline"
                style={{ color: settings.accentColor }}
              >
                Preview permission prompt…
              </button>
            )}
          </div>

          {!activeTab?.isInternal && currentHost && (
            <div className="mt-3.5 space-y-2 border-t border-[var(--diynosk-border)] pt-3">
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="truncate text-[var(--diynosk-muted)]">
                  {activeSiteRule
                    ? `Rule: ${activeSiteRule.fingerprintMode} · ${activeSiteRule.shieldsEnabled ? 'Shields on' : 'Shields off'}`
                    : 'Using global security defaults'}
                </span>
                {activeSiteRule ? (
                  <button
                    type="button"
                    onClick={() => onRemoveSiteRuleForHost(activeSiteRule.host)}
                    className="shrink-0 font-medium text-[var(--diynosk-text)] hover:underline"
                  >
                    Remove rule
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onSaveSiteRuleForHost(currentHost)}
                    className="shrink-0 font-medium hover:underline"
                    style={{ color: settings.accentColor }}
                  >
                    Save rule
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  onClearOriginData(origin, currentHost);
                  onClosePopover();
                }}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-[var(--diynosk-border)] py-1.5 text-[11px] font-medium text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)] hover:text-[#F87171]"
              >
                <Trash2 className="h-3 w-3" />
                Reset site data &amp; permissions
              </button>
            </div>
          )}
        </div>
      )}

      {/* Zoom Controls Popover */}
      {activePopover === 'zoom' && (
        <div
          role="dialog"
          aria-label="Page zoom"
          onClick={(e) => e.stopPropagation()}
          style={anchoredStyle(popoverAnchor, 240, true)}
          className="fixed w-60 rounded-xl border border-[var(--diynosk-border)] bg-[var(--diynosk-surface-elevated)] p-3 text-[var(--diynosk-text)] shadow-2xl"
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

      {/* Profiles Popover */}
      {activePopover === 'profile' && (
        <div
          role="dialog"
          aria-label="Profiles"
          onClick={(e) => e.stopPropagation()}
          style={anchoredStyle(popoverAnchor, 276, true)}
          className="fixed w-[276px] overflow-hidden rounded-xl border border-[var(--diynosk-border)] bg-[var(--diynosk-surface-elevated)] text-[var(--diynosk-text)] shadow-2xl"
        >
          <div className="flex items-center justify-between px-4 pt-3.5 pb-2">
            <h2 className="text-[15px] font-semibold tracking-tight">Profiles</h2>
            <button
              type="button"
              onClick={onClosePopover}
              aria-label="Close profiles"
              className="flex h-7 w-7 items-center justify-center rounded-full text-[var(--diynosk-muted)] transition-colors hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="space-y-0.5 px-1.5 pb-2">
            {allProfiles.map((prof) => {
              const selected = settings.activeProfile === prof.id;
              const initial = prof.label.trim().charAt(0).toUpperCase() || 'P';
              return (
                <button
                  key={prof.id}
                  type="button"
                  onClick={() => {
                    onUpdateSettings({
                      activeProfile: prof.id,
                      fingerprintProtection: prof.fingerprintMode,
                    });
                    onClosePopover();
                  }}
                  className={`flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-[var(--diynosk-hover)] ${
                    selected ? 'bg-[var(--diynosk-hover)]' : ''
                  }`}
                >
                  <span
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--diynosk-omnibox)] text-xs font-semibold text-[var(--diynosk-text)]"
                    aria-hidden="true"
                  >
                    {initial}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-medium text-[var(--diynosk-text)]">
                      {prof.label}
                    </span>
                    <span className="block truncate text-[11px] text-[var(--diynosk-muted)]">
                      {prof.note}
                    </span>
                  </span>
                  {selected && (
                    <Check
                      className="h-3.5 w-3.5 shrink-0 text-[var(--diynosk-text)]"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </div>

          <div className="border-t border-[var(--diynosk-border)] p-1.5">
            <button
              type="button"
              onClick={() => {
                onClosePopover();
                onOpenSettingsSection('profiles');
              }}
              className="flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left text-[13px] text-[var(--diynosk-text)] transition-colors hover:bg-[var(--diynosk-hover)]"
            >
              <Settings className="h-4 w-4 shrink-0 text-[var(--diynosk-muted)]" aria-hidden="true" />
              <span>Manage profiles</span>
            </button>
          </div>
        </div>
      )}

      {/* Chrome Refresh / Brave-Style Grouped 3-Dot Main Menu */}
      {activePopover === 'menu' && (() => {
        const activeDownloadCount = (downloads ?? []).filter(
          (d) => d.status === 'downloading'
        ).length;
        const activeProf =
          [...PROFILE_PRESETS, ...(settings.customProfiles ?? [])].find(
            (p) => p.id === settings.activeProfile
          ) ?? PROFILE_PRESETS[0];
        const profileInitial = activeProf.label.charAt(0).toUpperCase() || 'D';
        const isFullscreen =
          typeof document !== 'undefined' && Boolean(document.fullscreenElement);

        const handleToggleFullscreen = () => {
          if (typeof document === 'undefined') return;
          if (document.fullscreenElement) {
            document.exitFullscreen?.().catch(() => {});
          } else {
            document.documentElement.requestFullscreen?.().catch(() => {});
          }
          onClosePopover();
        };

        return (
          <div
            role="menu"
            aria-label="Browser menu"
            onClick={(e) => e.stopPropagation()}
            style={anchoredStyle(popoverAnchor, 304, true)}
            className="diynosk-scroll fixed max-h-[calc(100vh-56px)] w-[304px] overflow-y-auto rounded-xl border border-[var(--diynosk-border)] bg-[var(--diynosk-surface-elevated)] py-1.5 text-[12.5px] text-[var(--diynosk-text)] shadow-2xl"
          >
            {/* Top 3 Quick-Action Tiles */}
            <div className="grid grid-cols-3 gap-1.5 px-2 pb-1.5">
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onClosePopover();
                  onNewTab(false);
                }}
                className="flex flex-col items-center justify-center gap-1 rounded-lg px-2 py-2 text-[11px] font-medium transition-colors hover:bg-[var(--diynosk-hover)]"
              >
                <Plus className="h-4 w-4 text-[var(--diynosk-text)]" aria-hidden="true" />
                <span className="whitespace-nowrap">New tab</span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onClosePopover();
                  onToggleSplit();
                }}
                className="flex flex-col items-center justify-center gap-1 rounded-lg px-2 py-2 text-[11px] font-medium transition-colors hover:bg-[var(--diynosk-hover)]"
              >
                <Columns2 className="h-4 w-4 text-[var(--diynosk-text)]" aria-hidden="true" />
                <span className="whitespace-nowrap">Split view</span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onClosePopover();
                  onNewTab(true);
                }}
                className="flex flex-col items-center justify-center gap-1 rounded-lg px-2 py-2 text-[11px] font-medium transition-colors hover:bg-[var(--diynosk-hover)]"
              >
                <EyeOff className="h-4 w-4 text-[#A78BFA]" aria-hidden="true" />
                <span className="whitespace-nowrap">Private</span>
              </button>
            </div>

            <div className="my-1 border-t border-[var(--diynosk-border)]" />

            {/* Profile row */}
            <div className="px-1.5">
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onClosePopover();
                  onOpenSettingsSection('profiles');
                }}
                className="flex w-full items-center justify-between gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-[var(--diynosk-hover)]"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--diynosk-omnibox)] text-[11px] font-semibold text-[var(--diynosk-text)]">
                    {profileInitial}
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-xs font-medium text-[var(--diynosk-text)]">
                      {googleEmail || activeProf.label}
                    </div>
                    {googleEmail && (
                      <div className="truncate text-[10px] text-[var(--diynosk-muted)]">
                        {gmailUnreadCount !== null
                          ? `${gmailUnreadCount} unread in Gmail`
                          : 'Google connected'}
                      </div>
                    )}
                  </div>
                </div>
                <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[var(--diynosk-muted)]" aria-hidden="true" />
              </button>
            </div>

            <div className="my-1 border-t border-[var(--diynosk-border)]" />

            <div className="space-y-0.5 px-1.5">
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onClosePopover();
                  onOpenSettingsSection('passwords');
                }}
                className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 transition-colors hover:bg-[var(--diynosk-hover)]"
              >
                <span className="flex items-center gap-2.5">
                  <KeyRound className="h-3.5 w-3.5 text-[var(--diynosk-muted)]" aria-hidden="true" />
                  Passwords and autofill
                </span>
                <kbd className="font-mono text-[10px] text-[var(--diynosk-muted)]">Ctrl+Shift+P</kbd>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onClosePopover();
                  onOpenDrawer('history');
                }}
                className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 transition-colors hover:bg-[var(--diynosk-hover)]"
              >
                <span className="flex items-center gap-2.5">
                  <History className="h-3.5 w-3.5 text-[var(--diynosk-muted)]" aria-hidden="true" />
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
                className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 transition-colors hover:bg-[var(--diynosk-hover)]"
              >
                <span className="flex items-center gap-2.5">
                  <Download className="h-3.5 w-3.5 text-[var(--diynosk-muted)]" aria-hidden="true" />
                  <span>Downloads</span>
                  {activeDownloadCount > 0 && (
                    <span
                      className="font-mono-tabular text-[10px] font-semibold"
                      style={{ color: settings.accentColor }}
                    >
                      {activeDownloadCount} active
                    </span>
                  )}
                </span>
                <kbd className="font-mono text-[10px] text-[var(--diynosk-muted)]">Ctrl+J</kbd>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onClosePopover();
                  onOpenDrawer('bookmarks');
                }}
                className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 transition-colors hover:bg-[var(--diynosk-hover)]"
              >
                <span className="flex items-center gap-2.5">
                  <Bookmark className="h-3.5 w-3.5 text-[var(--diynosk-muted)]" aria-hidden="true" />
                  Bookmarks and lists
                </span>
                <ChevronRight className="h-3.5 w-3.5 text-[var(--diynosk-muted)]" aria-hidden="true" />
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onClosePopover();
                  onOpenDrawer('reading-list');
                }}
                className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 transition-colors hover:bg-[var(--diynosk-hover)]"
              >
                <span className="flex items-center gap-2.5">
                  <BookMarked className="h-3.5 w-3.5 text-[var(--diynosk-muted)]" aria-hidden="true" />
                  Reading list
                </span>
                <ChevronRight className="h-3.5 w-3.5 text-[var(--diynosk-muted)]" aria-hidden="true" />
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onClosePopover();
                  onOpenSettingsSection('extensions');
                }}
                className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 transition-colors hover:bg-[var(--diynosk-hover)]"
              >
                <span className="flex items-center gap-2.5">
                  <Puzzle className="h-3.5 w-3.5 text-[var(--diynosk-muted)]" aria-hidden="true" />
                  Extensions
                </span>
                <ChevronRight className="h-3.5 w-3.5 text-[var(--diynosk-muted)]" aria-hidden="true" />
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onClosePopover();
                  onOpenClearData();
                }}
                className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-[#F87171] transition-colors hover:bg-[var(--diynosk-hover)]"
              >
                <span className="flex items-center gap-2.5">
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Delete browsing data
                </span>
                <kbd className="font-mono text-[10px] opacity-80">Ctrl+Shift+Del</kbd>
              </button>
            </div>

            <div className="my-1 border-t border-[var(--diynosk-border)]" />

            {/* Zoom + Fullscreen row */}
            <div className="flex items-center justify-between px-4 py-1.5">
              <span className="flex items-center gap-2.5">
                <ZoomIn className="h-3.5 w-3.5 text-[var(--diynosk-muted)]" aria-hidden="true" />
                Zoom
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onSetZoom(stepZoom(currentZoom, -1))}
                  aria-label="Zoom out"
                  className="flex h-6 w-6 items-center justify-center rounded-full hover:bg-[var(--diynosk-hover)]"
                >
                  <Minus className="h-3 w-3" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onSetZoom(1.0)}
                  title="Reset zoom"
                  className="font-mono-tabular w-10 text-center text-[11px] font-medium hover:underline"
                >
                  {zoomPercent}%
                </button>
                <button
                  type="button"
                  onClick={() => onSetZoom(stepZoom(currentZoom, 1))}
                  aria-label="Zoom in"
                  className="flex h-6 w-6 items-center justify-center rounded-full hover:bg-[var(--diynosk-hover)]"
                >
                  <Plus className="h-3 w-3" aria-hidden="true" />
                </button>
                <span className="mx-0.5 h-3.5 w-px bg-[var(--diynosk-border)]" aria-hidden="true" />
                <button
                  type="button"
                  onClick={handleToggleFullscreen}
                  aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
                  title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
                  className="flex h-6 w-6 items-center justify-center rounded-full hover:bg-[var(--diynosk-hover)]"
                >
                  {isFullscreen ? (
                    <Minimize2 className="h-3 w-3" aria-hidden="true" />
                  ) : (
                    <Maximize2 className="h-3 w-3" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            <div className="my-1 border-t border-[var(--diynosk-border)]" />

            {/* Grouped Page & System Actions */}
            <div className="space-y-0.5 px-1.5">
              <button
                type="button"
                role="menuitem"
                disabled={recentlyClosedCount === 0}
                onClick={() => {
                  onClosePopover();
                  onRestoreClosedTab();
                }}
                className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 transition-colors hover:bg-[var(--diynosk-hover)] disabled:opacity-40"
              >
                <span className="flex items-center gap-2.5">
                  <RotateCcw className="h-3.5 w-3.5 text-[var(--diynosk-muted)]" aria-hidden="true" />
                  Reopen closed tab
                </span>
                <kbd className="font-mono text-[10px] text-[var(--diynosk-muted)]">Ctrl+Shift+T</kbd>
              </button>

              {recentlyClosedItems.length > 0 && onRestoreClosedTabAt && (
                <div className="space-y-0.5 px-1 pb-1">
                  {recentlyClosedItems.slice(0, 3).map((item, idx) => (
                    <button
                      key={`${item.closedAt}-${idx}`}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        onClosePopover();
                        onRestoreClosedTabAt(idx);
                      }}
                      className="flex w-full items-center gap-2 rounded-md py-1 pr-2 pl-7 text-left text-[11px] text-[var(--diynosk-muted)] transition-colors hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
                    >
                      <SiteFavicon url={item.url} title={item.title} size={12} />
                      <span className="min-w-0 flex-1 truncate">
                        {item.title || getDisplayHost(item.url)}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onClosePopover();
                  onOpenFind();
                }}
                className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 transition-colors hover:bg-[var(--diynosk-hover)]"
              >
                <span className="flex items-center gap-2.5">
                  <Search className="h-3.5 w-3.5 text-[var(--diynosk-muted)]" aria-hidden="true" />
                  Find in page
                </span>
                <kbd className="font-mono text-[10px] text-[var(--diynosk-muted)]">Ctrl+F</kbd>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onClosePopover();
                  onSleepInactiveTabs();
                }}
                className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 transition-colors hover:bg-[var(--diynosk-hover)]"
              >
                <span className="flex items-center gap-2.5">
                  <Moon className="h-3.5 w-3.5 text-[var(--diynosk-muted)]" aria-hidden="true" />
                  Sleep inactive tabs
                </span>
              </button>

              {onPasteAndGo && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onClosePopover();
                    onPasteAndGo();
                  }}
                  className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 transition-colors hover:bg-[var(--diynosk-hover)]"
                >
                  <span className="flex items-center gap-2.5">
                    <ClipboardPaste className="h-3.5 w-3.5 text-[var(--diynosk-muted)]" aria-hidden="true" />
                    Paste &amp; go
                  </span>
                </button>
              )}

              {onOpenSessions && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onClosePopover();
                    onOpenSessions();
                  }}
                  className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 transition-colors hover:bg-[var(--diynosk-hover)]"
                >
                  <span className="flex items-center gap-2.5">
                    <FolderClock className="h-3.5 w-3.5 text-[var(--diynosk-muted)]" aria-hidden="true" />
                    Saved sessions…
                  </span>
                </button>
              )}

              {onCopyAllTabUrls && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onClosePopover();
                    onCopyAllTabUrls();
                  }}
                  className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 transition-colors hover:bg-[var(--diynosk-hover)]"
                >
                  <span className="flex items-center gap-2.5">
                    <Copy className="h-3.5 w-3.5 text-[var(--diynosk-muted)]" aria-hidden="true" />
                    Copy all tab URLs
                  </span>
                </button>
              )}

              {duplicateCount > 0 && onCloseDuplicateTabs && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onClosePopover();
                    onCloseDuplicateTabs();
                  }}
                  className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 transition-colors hover:bg-[var(--diynosk-hover)]"
                >
                  <span className="flex items-center gap-2.5">
                    <Trash2 className="h-3.5 w-3.5 text-[var(--diynosk-muted)]" aria-hidden="true" />
                    Close duplicate tabs
                  </span>
                  <span className="font-mono-tabular text-[10px] text-[var(--diynosk-muted)]">
                    {duplicateCount}
                  </span>
                </button>
              )}

              {onBookmarkAllTabs && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onClosePopover();
                    onBookmarkAllTabs();
                  }}
                  className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 transition-colors hover:bg-[var(--diynosk-hover)]"
                >
                  <span className="flex items-center gap-2.5">
                    <FolderPlus className="h-3.5 w-3.5 text-[var(--diynosk-muted)]" aria-hidden="true" />
                    Bookmark all open tabs
                  </span>
                </button>
              )}

              {onReloadAllTabs && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onClosePopover();
                    onReloadAllTabs();
                  }}
                  className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 transition-colors hover:bg-[var(--diynosk-hover)]"
                >
                  <span className="flex items-center gap-2.5">
                    <RefreshCw className="h-3.5 w-3.5 text-[var(--diynosk-muted)]" aria-hidden="true" />
                    Reload all tabs
                  </span>
                </button>
              )}

              {onSortTabsByDomain && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onClosePopover();
                    onSortTabsByDomain();
                  }}
                  className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 transition-colors hover:bg-[var(--diynosk-hover)]"
                >
                  <span className="flex items-center gap-2.5">
                    <ArrowDownAZ className="h-3.5 w-3.5 text-[var(--diynosk-muted)]" aria-hidden="true" />
                    Sort tabs by domain
                  </span>
                </button>
              )}

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onUpdateSettings({ bookmarksBarVisible: !settings.bookmarksBarVisible });
                  onClosePopover();
                }}
                className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 transition-colors hover:bg-[var(--diynosk-hover)]"
              >
                <span className="flex items-center gap-2.5">
                  <Bookmark className="h-3.5 w-3.5 text-[var(--diynosk-muted)]" aria-hidden="true" />
                  {settings.bookmarksBarVisible ? 'Hide bookmarks bar' : 'Show bookmarks bar'}
                </span>
                <kbd className="font-mono text-[10px] text-[var(--diynosk-muted)]">Ctrl+Shift+B</kbd>
              </button>

              {activeTab && !activeTab.isInternal && (
                <>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      onClosePopover();
                      onPrintPage();
                    }}
                    className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 transition-colors hover:bg-[var(--diynosk-hover)]"
                  >
                    <span className="flex items-center gap-2.5">
                      <Printer className="h-3.5 w-3.5 text-[var(--diynosk-muted)]" aria-hidden="true" />
                      Print
                    </span>
                    <kbd className="font-mono text-[10px] text-[var(--diynosk-muted)]">Ctrl+P</kbd>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      onClosePopover();
                      onCopyCleanUrl();
                    }}
                    className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 transition-colors hover:bg-[var(--diynosk-hover)]"
                  >
                    <span className="flex items-center gap-2.5">
                      <Copy className="h-3.5 w-3.5 text-[var(--diynosk-muted)]" aria-hidden="true" />
                      Copy clean link
                    </span>
                    <kbd className="font-mono text-[10px] text-[var(--diynosk-muted)]">Ctrl+Shift+C</kbd>
                  </button>

                  {onCopyMarkdownLink && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        onClosePopover();
                        onCopyMarkdownLink();
                      }}
                      className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 transition-colors hover:bg-[var(--diynosk-hover)]"
                    >
                      <span className="flex items-center gap-2.5">
                        <FileCode2 className="h-3.5 w-3.5 text-[var(--diynosk-muted)]" aria-hidden="true" />
                        Copy link as Markdown
                      </span>
                    </button>
                  )}

                  {onOpenQrCode && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        onClosePopover();
                        onOpenQrCode(activeTab.url);
                      }}
                      className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 transition-colors hover:bg-[var(--diynosk-hover)]"
                    >
                      <span className="flex items-center gap-2.5">
                        <QrCode className="h-3.5 w-3.5 text-[var(--diynosk-muted)]" aria-hidden="true" />
                        Create QR code
                      </span>
                    </button>
                  )}

                  {onToggleReadingListCurrent && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        onClosePopover();
                        onToggleReadingListCurrent();
                      }}
                      className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 transition-colors hover:bg-[var(--diynosk-hover)]"
                    >
                      <span className="flex items-center gap-2.5">
                        <BookMarked className="h-3.5 w-3.5 text-[var(--diynosk-muted)]" aria-hidden="true" />
                        {isInReadingList ? 'Remove from reading list' : 'Save to reading list'}
                      </span>
                    </button>
                  )}

                  <div className="flex items-center justify-between rounded-lg px-2.5 py-2">
                    <span className="flex items-center gap-2.5">
                      <FileText className="h-3.5 w-3.5 text-[var(--diynosk-muted)]" aria-hidden="true" />
                      Export page
                    </span>
                    <div className="flex items-center gap-0.5">
                      {(['markdown', 'text', 'links'] as const).map((fmt) => (
                        <button
                          key={fmt}
                          type="button"
                          onClick={() => {
                            onClosePopover();
                            onExportPage(fmt);
                          }}
                          className="rounded px-1.5 py-0.5 font-mono text-[10px] uppercase text-[var(--diynosk-muted)] transition-colors hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
                        >
                          {fmt === 'markdown' ? 'MD' : fmt === 'text' ? 'TXT' : 'Links'}
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onClosePopover();
                  onOpenDrawer('devtools');
                }}
                className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 transition-colors hover:bg-[var(--diynosk-hover)]"
              >
                <span className="flex items-center gap-2.5">
                  <Cpu className="h-3.5 w-3.5 text-[var(--diynosk-muted)]" aria-hidden="true" />
                  Privacy inspector
                </span>
                <kbd className="font-mono text-[10px] text-[var(--diynosk-muted)]">F12</kbd>
              </button>
            </div>

            {/* Footer Bar */}
            <div className="mt-1 flex items-center justify-between border-t border-[var(--diynosk-border)] px-2 pt-1.5">
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onClosePopover();
                  onOpenSettingsSection('appearance');
                }}
                className="inline-flex items-center gap-2 rounded-lg px-2.5 py-1.5 font-medium transition-colors hover:bg-[var(--diynosk-hover)]"
              >
                <Settings className="h-3.5 w-3.5 text-[var(--diynosk-muted)]" aria-hidden="true" />
                <span>Settings</span>
                <kbd className="font-mono text-[10px] font-normal text-[var(--diynosk-muted)]">
                  Ctrl+,
                </kbd>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onClosePopover();
                  onOpenDrawer('shortcuts');
                }}
                className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[var(--diynosk-muted)] transition-colors hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
              >
                <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Help</span>
                <Keyboard className="sr-only" />
              </button>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
