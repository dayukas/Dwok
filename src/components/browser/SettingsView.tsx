import { ChangeEvent, FormEvent, useEffect, useRef, useState } from 'react';
import {
  Accessibility,
  Bookmark,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  ExternalLink,
  FolderPlus,
  Gauge,
  Info,
  Keyboard,
  KeyRound,
  Lock,
  Mail,
  Palette,
  Pencil,
  Pin,
  PinOff,
  Plus,
  Puzzle,
  RefreshCw,
  Search,
  Shield,
  ShieldAlert,
  Trash2,
  Upload,
  UserCheck,
  X,
} from 'lucide-react';
import {
  BrowserFontSize,
  BrowserProfile,
  BrowserSettings,
  BrowserStore,
  FingerprintMode,
  HttpsUpgradeMode,
  PermissionDecision,
  ProxyConfig,
  ProxyMode,
  SearchShortcut,
  SettingsSection,
  ShieldsMode,
  SitePermissionRule,
  SiteRule,
  StartupBehavior,
  UpdateCheckState,
} from '../../types/browser';
import { AppearanceStudio } from './AppearanceStudio';
import { DwokLogo } from './DiynoskLogo';
import { GoogleSignInButton } from './GoogleSignInButton';
import { PasswordVaultSection } from './PasswordVaultSection';
import { SelectMenu } from './SelectMenu';
import { ShortcutsSettingsSection } from './ShortcutsSettingsSection';
import { GmailInboxSnapshot } from '../../lib/googleAuth';
import {
  VaultEntryInput,
  VaultEntryMetadata,
  VaultImportResult,
  VaultStatus,
} from '../../utils/passwordVault';
import {
  ALL_FILTER_LIST_IDS,
  FILTER_LIST_CATALOG,
  getFilterListLabel,
  normalizeDomainRule,
  normalizeHost,
  parseFilterListFile,
} from '../../utils/adblock';
import {
  ACCENT_PRESETS,
  deriveFingerprintSeed,
  formatByteSize,
  PROFILE_PRESETS,
  toggleHostInList,
} from '../../utils/browserState';
import {
  CHROME_STORE_FEATURED,
  extractChromeExtensionId,
  FeaturedChromeExtension,
  validateCrxHeader,
} from '../../utils/chromeStore';
import {
  hasElevatedPermissions,
  parseExtensionManifest,
  THEME_SWATCHES,
} from '../../utils/extensions';
import {
  BUILTIN_SEARCH_BANGS,
  getDisplayHost,
  SEARCH_ENGINES,
} from '../../utils/url';

interface SettingsViewProps {
  open: boolean;
  section: SettingsSection;
  store: BrowserStore;
  version: string;
  updateState: UpdateCheckState;
  storageUsageBytes: number;
  onChangeSection: (section: SettingsSection) => void;
  onClose: () => void;
  onUpdateSettings: (patch: Partial<BrowserSettings>) => void;
  onUpdateSitePermission: (rule: SitePermissionRule) => void;
  onRemoveSitePermission: (origin: string) => void;
  sessionPermissions?: Record<string, Partial<Record<keyof Omit<SitePermissionRule, 'origin'>, PermissionDecision>>>;
  onAddBookmark: (data: { title: string; url: string; folder?: string }) => void;
  onUpdateBookmark: (id: string, title: string, url: string, folder?: string) => void;
  onRemoveBookmark: (id: string) => void;
  onExportBookmarks: (format: 'html' | 'json') => void;
  onImportBookmarks: (rawContent: string, fileName: string) => void;
  onNavigate: (url: string) => void;
  onOpenClearData: () => void;
  onResetBrowser: () => void;
  onCheckUpdates: () => void;
  onInstallUpdate: () => void;
  onAddExtension?: (ext: NonNullable<BrowserStore['extensions']>[number]) => void;
  onInstallChromeExtension?: (rawInput: string, meta?: Partial<FeaturedChromeExtension>) => { error: string | null; fileName: string | null };
  onOpenDownloads?: () => void;
  onOpenShortcuts?: () => void;
  onToggleExtension?: (id: string) => void;
  onToggleExtensionPin?: (id: string) => void;
  onRemoveExtension?: (id: string) => void;
  isDesktop?: boolean;
  vaultStatus?: VaultStatus;
  vaultEntries?: VaultEntryMetadata[];
  onSaveVaultEntry?: (entry: VaultEntryInput) => Promise<void>;
  onDeleteVaultEntry?: (id: string) => Promise<void>;
  onRevealVaultPassword?: (id: string) => Promise<string>;
  onImportPasswordsCsv?: (rawCsv: string) => Promise<VaultImportResult>;
  onWipeVault?: () => Promise<void>;
  onCopyText?: (text: string, label: string) => void;
  googleUser?: { email: string | null; displayName: string | null; photoURL: string | null } | null;
  googleSigningIn?: boolean;
  gmailSnapshot?: GmailInboxSnapshot | null;
  gmailLoading?: boolean;
  gmailError?: string | null;
  onGoogleSignIn?: () => void;
  onGoogleSignOut?: () => void;
  onRefreshGmail?: () => void;
  onExportSettingsBackup?: () => void;
  onImportSettingsBackup?: (rawJson: string, fileName: string) => void;
}

const NAV_ITEMS: Array<{
  id: SettingsSection;
  label: string;
  icon: typeof Palette;
  group: 'primary' | 'secondary';
  keywords: string;
}> = [
  {
    id: 'appearance',
    label: 'Appearance',
    icon: Palette,
    group: 'primary',
    keywords: 'theme dark light obsidian crimson accent color layout sidebar tabs home bookmarks bar',
  },
  {
    id: 'shields',
    label: 'Shields & Ad Blocker',
    icon: Shield,
    group: 'primary',
    keywords: 'brave adblock tracker filter list easylist easyprivacy social cookie script fingerprint https upgrade custom rule allowlist',
  },
  {
    id: 'privacy',
    label: 'Privacy and security',
    icon: Lock,
    group: 'primary',
    keywords: 'permissions camera microphone location notifications site rule ssrf private clear data history gpc',
  },
  {
    id: 'passwords',
    label: 'Passwords & Autofill',
    icon: KeyRound,
    group: 'primary',
    keywords: 'password vault autofill master key encryption login credentials generator backup lock',
  },
  {
    id: 'performance',
    label: 'Performance',
    icon: Gauge,
    group: 'primary',
    keywords: 'memory saver sleep inactive tabs keep active preload ram speed',
  },
  {
    id: 'search',
    label: 'Search & Startup',
    icon: Search,
    group: 'primary',
    keywords: 'search engine brave duckduckgo google kagi startup homepage restore bang shortcut',
  },
  {
    id: 'bookmarks',
    label: 'Bookmarks & Shortcuts',
    icon: Bookmark,
    group: 'primary',
    keywords: 'bookmarks bar import export html json folder speed dial shortcut',
  },
  {
    id: 'extensions',
    label: 'Extensions',
    icon: Puzzle,
    group: 'primary',
    keywords: 'extension addon plugin chrome web store crx zip manifest mv3 mv2 unpacked developer mode',
  },
  {
    id: 'profiles',
    label: 'Profiles & Proxy',
    icon: UserCheck,
    group: 'primary',
    keywords: 'profile identity fingerprint seed proxy socks5 http fail-closed',
  },
  {
    id: 'downloads',
    label: 'Downloads',
    icon: Download,
    group: 'secondary',
    keywords: 'downloads save location ask where to save bubble popup clear exit history',
  },
  {
    id: 'accessibility',
    label: 'Accessibility & Language',
    icon: Accessibility,
    group: 'secondary',
    keywords: 'font size zoom language spell check reduce motion animation',
  },
  {
    id: 'shortcuts',
    label: 'Keyboard Shortcuts',
    icon: Keyboard,
    group: 'secondary',
    keywords: 'hotkey keybind rebind shortcut ctrl alt shift customize reset',
  },
  {
    id: 'about',
    label: 'About & Reset',
    icon: Info,
    group: 'secondary',
    keywords: 'version update storage usage reset defaults',
  },
];

const SETTING_SEARCH_INDEX: Array<{
  id: string;
  label: string;
  section: SettingsSection;
  sectionLabel: string;
  keywords: string;
}> = [
  { id: 's-theme', label: 'Browser theme & palette', section: 'appearance', sectionLabel: 'Appearance', keywords: 'dark light obsidian pure black crimson color' },
  { id: 's-accent', label: 'Accent color', section: 'appearance', sectionLabel: 'Appearance', keywords: 'wine crimson rose blue green orange' },
  { id: 's-layout', label: 'Tab layout (Top / Sidebar)', section: 'appearance', sectionLabel: 'Appearance', keywords: 'vertical tabs sidebar topbar' },
  { id: 's-bm-bar', label: 'Show bookmarks bar', section: 'appearance', sectionLabel: 'Appearance', keywords: 'ctrl+shift+b toolbar favorites' },
  { id: 's-home', label: 'Show home button', section: 'appearance', sectionLabel: 'Appearance', keywords: 'toolbar home icon' },
  { id: 's-dl-btn', label: 'Show downloads button', section: 'appearance', sectionLabel: 'Appearance', keywords: 'toolbar download icon ring' },
  { id: 's-shields', label: 'Dwok Shields & tracker blocking', section: 'shields', sectionLabel: 'Shields & Ad Blocker', keywords: 'adblock ads aggressive standard' },
  { id: 's-https', label: 'Upgrade connections to HTTPS', section: 'shields', sectionLabel: 'Shields & Ad Blocker', keywords: 'tls ssl strict upgrade' },
  { id: 's-fp', label: 'Block fingerprinting', section: 'shields', sectionLabel: 'Shields & Ad Blocker', keywords: 'webgl canvas timezone dpr strict' },
  { id: 's-cookies', label: 'Block third-party cookies', section: 'shields', sectionLabel: 'Shields & Ad Blocker', keywords: 'tracking cookie' },
  { id: 's-strip', label: 'Strip tracking URL parameters', section: 'shields', sectionLabel: 'Shields & Ad Blocker', keywords: 'utm fbclid gclid clean url' },
  { id: 's-deamp', label: 'De-AMP direct URLs', section: 'shields', sectionLabel: 'Shields & Ad Blocker', keywords: 'amp google bypass canonical brave' },
  { id: 's-forgetful', label: 'Forgetful Browsing', section: 'shields', sectionLabel: 'Shields & Ad Blocker', keywords: 'auto clear site data close tab brave' },
  { id: 's-speedreader', label: 'Speedreader auto-distill', section: 'shields', sectionLabel: 'Shields & Ad Blocker', keywords: 'reader mode clean article brave' },
  { id: 's-scripts', label: 'Block scripts (JavaScript)', section: 'shields', sectionLabel: 'Shields & Ad Blocker', keywords: 'js noscript' },
  { id: 's-lists', label: 'Filter lists (EasyList, EasyPrivacy)', section: 'shields', sectionLabel: 'Shields & Ad Blocker', keywords: 'blocklist annoyances social' },
  { id: 's-custom-rules', label: 'Custom domain rules', section: 'shields', sectionLabel: 'Shields & Ad Blocker', keywords: 'allowlist exception block' },
  { id: 's-gpc', label: 'Global Privacy Control (GPC)', section: 'privacy', sectionLabel: 'Privacy and security', keywords: 'do not sell signal' },
  { id: 's-ssrf', label: 'Block private & metadata hosts', section: 'privacy', sectionLabel: 'Privacy and security', keywords: 'ssrf localhost lan' },
  { id: 's-clear-data', label: 'Delete browsing data', section: 'privacy', sectionLabel: 'Privacy and security', keywords: 'clear history cache permissions' },
  { id: 's-perms', label: 'Site permissions & per-site overrides', section: 'privacy', sectionLabel: 'Privacy and security', keywords: 'camera microphone location notifications' },
  { id: 's-vault', label: 'Password vault (Windows Credential Manager / DPAPI)', section: 'passwords', sectionLabel: 'Passwords & Autofill', keywords: 'aes gcm keyring dpapi logins vault' },
  { id: 's-autofill', label: 'Offer to autofill saved logins', section: 'passwords', sectionLabel: 'Passwords & Autofill', keywords: 'username password fill' },
  { id: 's-pw-gen', label: 'Password generator & CSV import', section: 'passwords', sectionLabel: 'Passwords & Autofill', keywords: 'strong random csprng csv chrome google' },
  { id: 's-mem', label: 'Memory Saver & sleeping tabs', section: 'performance', sectionLabel: 'Performance', keywords: 'ram keep active preload' },
  { id: 's-engine', label: 'Default search engine (Brave Search)', section: 'search', sectionLabel: 'Search & Startup', keywords: 'duckduckgo google kagi' },
  { id: 's-startup', label: 'On startup & homepage URL', section: 'search', sectionLabel: 'Search & Startup', keywords: 'restore continue new tab' },
  { id: 's-bangs', label: 'Search shortcuts (!bangs)', section: 'search', sectionLabel: 'Search & Startup', keywords: 'gh mdn wiki keyword' },
  { id: 's-bm-mgr', label: 'Bookmarks import / export', section: 'bookmarks', sectionLabel: 'Bookmarks & Shortcuts', keywords: 'html json netscape folder' },
  { id: 's-ext', label: 'Extensions & Chrome Web Store installer', section: 'extensions', sectionLabel: 'Extensions', keywords: 'crx zip manifest developer mode' },
  { id: 's-profiles', label: 'Browser profiles & identities', section: 'profiles', sectionLabel: 'Profiles & Proxy', keywords: 'seed persona' },
  { id: 's-proxy', label: 'Network proxy (SOCKS5 / HTTP)', section: 'profiles', sectionLabel: 'Profiles & Proxy', keywords: 'fail-closed system direct' },
  { id: 's-dl-prefs', label: 'Downloads folder & preferences', section: 'downloads', sectionLabel: 'Downloads', keywords: 'ask where to save bubble clear exit' },
  { id: 's-font', label: 'Font size & default page zoom', section: 'accessibility', sectionLabel: 'Accessibility & Language', keywords: 'scale text large small' },
  { id: 's-motion', label: 'Reduce animations', section: 'accessibility', sectionLabel: 'Accessibility & Language', keywords: 'accessibility motion comfort' },
  { id: 's-lang', label: 'Preferred language & spell check', section: 'accessibility', sectionLabel: 'Accessibility & Language', keywords: 'english french german spanish japanese arabic' },
  { id: 's-shortcuts', label: 'Customize keyboard shortcuts', section: 'shortcuts', sectionLabel: 'Keyboard Shortcuts', keywords: 'hotkey keybind rebind ctrl alt shift' },
  { id: 's-about', label: 'Version, updates & keyboard shortcuts', section: 'about', sectionLabel: 'About & Reset', keywords: 'storage usage reset defaults' },
];

function SettingsCard({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border border-[var(--diynosk-border)] bg-[var(--diynosk-surface)]">
      <div className="border-b border-[var(--diynosk-border)] px-5 py-3.5">
        <h3 className="text-sm font-semibold">{title}</h3>
        {description && (
          <p className="mt-0.5 text-xs text-[var(--diynosk-muted)]">{description}</p>
        )}
      </div>
      <div className="divide-y divide-[var(--diynosk-border)] px-5">{children}</div>
    </section>
  );
}

function SettingRow({
  label,
  description,
  children,
}: {
  label: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 py-3.5">
      <div className="min-w-0 flex-1">
        <div className="text-xs font-medium text-[var(--diynosk-text)]">{label}</div>
        {description && (
          <p className="mt-0.5 text-[11px] leading-relaxed text-[var(--diynosk-muted)]">
            {description}
          </p>
        )}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

function ToggleSwitch({
  checked,
  label,
  accentColor,
  onChange,
}: {
  checked: boolean;
  label: string;
  accentColor: string;
  onChange: (next: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
        checked ? '' : 'bg-[var(--diynosk-muted)]/30'
      }`}
      style={checked ? { backgroundColor: accentColor } : undefined}
    >
      <span
        className={`block h-4.5 w-4.5 rounded-full bg-white shadow transition-transform ${
          checked ? 'translate-x-5.5' : 'translate-x-1'
        }`}
      />
    </button>
  );
}

/**
 * Full dedicated Chrome/Brave-style Settings page with sidebar navigation,
 * instant search filtering, Brave Shields filter lists & rule tester,
 * Bookmark manager, Search !bangs, Site Rules, Profiles & Proxy, and About/Reset.
 */
export function SettingsView({
  open,
  section,
  store,
  version,
  updateState,
  storageUsageBytes,
  onChangeSection,
  onClose,
  onUpdateSettings,
  onUpdateSitePermission,
  onRemoveSitePermission,
  sessionPermissions = {},
  onAddBookmark,
  onUpdateBookmark,
  onRemoveBookmark,
  onExportBookmarks,
  onImportBookmarks,
  onNavigate,
  onOpenClearData,
  onResetBrowser,
  onCheckUpdates,
  onInstallUpdate,
  onAddExtension,
  onInstallChromeExtension,
  onOpenDownloads,
  onOpenShortcuts,
  onToggleExtension,
  onToggleExtensionPin,
  onRemoveExtension,
  isDesktop = false,
  vaultStatus = { available: false, entryCount: 0, backend: 'Web preview', error: null },
  vaultEntries = [],
  onSaveVaultEntry,
  onDeleteVaultEntry,
  onRevealVaultPassword,
  onImportPasswordsCsv,
  onWipeVault,
  onCopyText,
  googleUser = null,
  googleSigningIn = false,
  gmailSnapshot = null,
  gmailLoading = false,
  gmailError = null,
  onGoogleSignIn,
  onGoogleSignOut,
  onRefreshGmail,
  onExportSettingsBackup,
  onImportSettingsBackup,
}: SettingsViewProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const extFileInputRef = useRef<HTMLInputElement>(null);
  const filterFileInputRef = useRef<HTMLInputElement>(null);
  const backupFileInputRef = useRef<HTMLInputElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [navSearch, setNavSearch] = useState('');

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'f') {
        event.preventDefault();
        event.stopPropagation();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [open]);
  const [extSearch, setExtSearch] = useState('');
  const [extCategory, setExtCategory] = useState<string>('All');
  const [filterNotice, setFilterNotice] = useState('');
  const [storeInput, setStoreInput] = useState('');
  const [extError, setExtError] = useState('');
  const [extNotice, setExtNotice] = useState('');
  const [expandedExtId, setExpandedExtId] = useState<string | null>(null);
  const [ruleInput, setRuleInput] = useState('');
  const [ruleError, setRuleError] = useState('');
  const [newBmTitle, setNewBmTitle] = useState('');
  const [newBmUrl, setNewBmUrl] = useState('');
  const [newBmFolder, setNewBmFolder] = useState('');
  const [editingBmId, setEditingBmId] = useState<string | null>(null);
  const [editBmTitle, setEditBmTitle] = useState('');
  const [editBmUrl, setEditBmUrl] = useState('');
  const [editBmFolder, setEditBmFolder] = useState('');
  const [bangKey, setBangKey] = useState('');
  const [bangLabel, setBangLabel] = useState('');
  const [bangTemplate, setBangTemplate] = useState('');
  const [siteRuleHost, setSiteRuleHost] = useState('');
  const [siteRuleMode, setSiteRuleMode] = useState<FingerprintMode>('strict');
  const [siteRuleShields, setSiteRuleShields] = useState(true);
  const [profileName, setProfileName] = useState('');
  const [profileMode, setProfileMode] = useState<FingerprintMode>('strict');
  const [profilePlatform, setProfilePlatform] = useState<'Windows' | 'macOS' | 'Linux'>('Windows');
  const [keepActiveInput, setKeepActiveInput] = useState('');
  const [forgetfulHostInput, setForgetfulHostInput] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  if (!open) return null;

  const { settings } = store;
  const shieldsMode: ShieldsMode =
    settings.shieldsMode ?? (settings.adblockEnabled ? 'standard' : 'disabled');
  const httpsMode: HttpsUpgradeMode =
    settings.httpsUpgradeMode ?? (settings.httpsUpgrade ? 'standard' : 'off');
  const enabledLists = settings.enabledFilterLists ?? [...ALL_FILTER_LIST_IDS];
  const pausedHosts = settings.shieldsPausedHosts ?? [];
  const customShortcuts = settings.customSearchShortcuts ?? [];
  const siteRules = settings.siteRules ?? [];
  const customProfiles = settings.customProfiles ?? [];
  const allProfiles: BrowserProfile[] = [...PROFILE_PRESETS, ...customProfiles];
  const proxyConfig: ProxyConfig = settings.proxyConfig ?? {
    mode: 'direct',
    host: '',
    port: 8080,
    failClosed: true,
    hasAuth: false,
  };

  const queryLower = navSearch.trim().toLowerCase();
  const visibleNav = queryLower
    ? NAV_ITEMS.filter(
        (item) =>
          item.label.toLowerCase().includes(queryLower) ||
          item.keywords.includes(queryLower)
      )
    : NAV_ITEMS;
  const searchResults = queryLower
    ? SETTING_SEARCH_INDEX.filter(
        (item) =>
          item.label.toLowerCase().includes(queryLower) ||
          item.sectionLabel.toLowerCase().includes(queryLower) ||
          item.keywords.includes(queryLower)
      )
    : [];

  const handleToggleFilterList = (listId: (typeof ALL_FILTER_LIST_IDS)[number]) => {
    const exists = enabledLists.includes(listId);
    const next = exists
      ? enabledLists.filter((id) => id !== listId)
      : [...enabledLists, listId];
    onUpdateSettings({ enabledFilterLists: next });
  };

  const handleAddRule = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const normalized = normalizeDomainRule(ruleInput);
    if (!normalized) {
      setRuleError('Enter a valid domain (e.g. ads.example.com or @@allow.example.com)');
      return;
    }
    setRuleError('');
    if (!settings.customBlockedDomains.includes(normalized)) {
      onUpdateSettings({
        customBlockedDomains: [normalized, ...settings.customBlockedDomains],
      });
    }
    setRuleInput('');
  };

  const handleAddBookmarkSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const url = newBmUrl.trim();
    if (!url || /^(javascript|data|vbscript|file):/i.test(url)) return;
    onAddBookmark({
      title: newBmTitle.trim() || url,
      url: url.includes('://') ? url : `https://${url}`,
      folder: newBmFolder.trim() || undefined,
    });
    setNewBmTitle('');
    setNewBmUrl('');
    setNewBmFolder('');
  };

  const handleImportFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onImportBookmarks(reader.result, file.name);
      }
    };
    reader.readAsText(file);
    event.target.value = '';
  };

  const handleAddBang = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const rawKey = bangKey.trim().toLowerCase();
    const keyword = rawKey.startsWith('!') || rawKey.startsWith('@') ? rawKey : `!${rawKey}`;
    const label = bangLabel.trim();
    const templateUrl = bangTemplate.trim();
    if (
      keyword.length < 2 ||
      !label ||
      !(templateUrl.startsWith('https://') || templateUrl.startsWith('http://'))
    ) {
      return;
    }
    const next: SearchShortcut = {
      id: `sc-${Date.now()}`,
      keyword,
      label,
      templateUrl,
    };
    onUpdateSettings({
      customSearchShortcuts: [
        ...customShortcuts.filter((s) => s.keyword.toLowerCase() !== keyword),
        next,
      ],
    });
    setBangKey('');
    setBangLabel('');
    setBangTemplate('');
  };

  const handleAddSiteRule = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const host = normalizeHost(siteRuleHost);
    if (!host || !host.includes('.')) return;
    const rule: SiteRule = {
      host,
      shieldsEnabled: siteRuleShields,
      blockScripts: false,
      fingerprintMode: siteRuleMode,
      httpsUpgrade: true,
    };
    onUpdateSettings({
      siteRules: [...siteRules.filter((r) => r.host !== host), rule],
    });
    setSiteRuleHost('');
  };

  const handleCreateProfile = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const clean = profileName.trim();
    if (!clean) return;
    const id = clean.replace(/[^a-zA-Z0-9_-]/g, '-').toLowerCase() || `prof-${Date.now()}`;
    if (allProfiles.some((p) => p.id.toLowerCase() === id)) return;
    const next: BrowserProfile = {
      id,
      label: clean,
      note: `${profileMode} shield · ${profilePlatform} hint`,
      fingerprintMode: profileMode,
      fingerprintSeed: deriveFingerprintSeed(clean),
      platformHint: profilePlatform,
    };
    onUpdateSettings({
      customProfiles: [...customProfiles, next],
      activeProfile: next.id,
      fingerprintProtection: next.fingerprintMode,
    });
    setProfileName('');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Dwok Settings"
      className="fixed inset-0 z-50 flex flex-col bg-[var(--diynosk-bg)] text-[var(--diynosk-text)]"
    >
      {/* Top Bar matching Chrome & Brave Settings */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-[var(--diynosk-border)] bg-[var(--diynosk-surface)] px-5">
        <div className="flex w-52 shrink-0 items-center gap-2.5 max-md:w-auto">
          <DwokLogo size={24} accentColor={settings.accentColor} className="shrink-0" />
          <h1 className="text-base font-semibold tracking-tight">Settings</h1>
        </div>

        <div className="relative mx-auto hidden w-full max-w-md sm:block">
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--diynosk-muted)]"
            aria-hidden="true"
          />
          <input
            ref={searchInputRef}
            type="text"
            value={navSearch}
            onChange={(e) => setNavSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape' && navSearch) {
                e.stopPropagation();
                setNavSearch('');
              }
            }}
            placeholder="Search settings"
            aria-label="Search settings"
            className="h-9 w-full rounded-full border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] pr-9 pl-10 text-xs placeholder:text-[var(--diynosk-muted)] focus:border-[var(--diynosk-accent)] focus:ring-1 focus:ring-[var(--diynosk-accent)] focus:outline-none"
          />
          {navSearch && (
            <button
              type="button"
              onClick={() => {
                setNavSearch('');
                searchInputRef.current?.focus();
              }}
              aria-label="Clear settings search"
              className="absolute top-1/2 right-2.5 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
            >
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close settings"
          className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-[var(--diynosk-border)] px-3.5 text-xs font-medium hover:bg-[var(--diynosk-hover)]"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
          Done
        </button>
      </header>

      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Left Navigation — grouped Primary & Secondary sections matching Chrome & Brave */}
        <nav
          aria-label="Settings sections"
          className="diynosk-scroll w-60 shrink-0 overflow-y-auto border-r border-[var(--diynosk-border)] bg-[var(--diynosk-surface)] px-3 py-4 max-md:w-48"
        >
          <div className="space-y-0.5">
            {visibleNav
              .filter((item) => item.group === 'primary')
              .map((item) => {
                const Icon = item.icon;
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onChangeSection(item.id)}
                    aria-current={active ? 'page' : undefined}
                    className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-xs font-medium transition-colors ${
                      active
                        ? 'bg-[var(--diynosk-hover)] text-[var(--diynosk-text)]'
                        : 'text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]'
                    }`}
                  >
                    <Icon
                      className="h-4 w-4 shrink-0"
                      style={active ? { color: settings.accentColor } : undefined}
                      aria-hidden="true"
                    />
                    <span className="min-w-0 flex-1 truncate">{item.label}</span>
                    {item.id === 'extensions' && (
                      <ExternalLink
                        className="h-3 w-3 shrink-0 opacity-50"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                );
              })}
          </div>

          {visibleNav.some((i) => i.group === 'primary') &&
            visibleNav.some((i) => i.group === 'secondary') && (
              <div className="my-3 border-t border-[var(--diynosk-border)]" />
            )}

          <div className="space-y-0.5">
            {visibleNav
              .filter((item) => item.group === 'secondary')
              .map((item) => {
                const Icon = item.icon;
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onChangeSection(item.id)}
                    aria-current={active ? 'page' : undefined}
                    className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-xs font-medium transition-colors ${
                      active
                        ? 'bg-[var(--diynosk-hover)] text-[var(--diynosk-text)]'
                        : 'text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]'
                    }`}
                  >
                    <Icon
                      className="h-4 w-4 shrink-0"
                      style={active ? { color: settings.accentColor } : undefined}
                      aria-hidden="true"
                    />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
          </div>

          {visibleNav.length === 0 && (
            <div className="px-3 py-4 text-xs text-[var(--diynosk-muted)]">
              <p>No matching settings.</p>
              <button
                type="button"
                onClick={() => setNavSearch('')}
                className="mt-2 font-medium text-[var(--diynosk-text)] underline underline-offset-2"
              >
                Clear search
              </button>
            </div>
          )}
        </nav>

        {/* Content Pane */}
        <div className="diynosk-scroll flex-1 overflow-y-auto px-6 py-6 sm:px-10">
          <div className="mx-auto max-w-4xl space-y-6 pb-12">
            {queryLower && (
              <section className="rounded-xl border border-[var(--diynosk-border)] bg-[var(--diynosk-surface)]">
                <div className="flex items-center justify-between border-b border-[var(--diynosk-border)] px-5 py-3">
                  <h2 className="text-xs font-semibold">
                    Search results for &ldquo;{navSearch}&rdquo;{' '}
                    <span className="font-mono-tabular font-normal text-[var(--diynosk-muted)]">
                      ({searchResults.length})
                    </span>
                  </h2>
                  <button
                    type="button"
                    onClick={() => setNavSearch('')}
                    className="text-[11px] text-[var(--diynosk-muted)] hover:text-[var(--diynosk-text)]"
                  >
                    Clear search
                  </button>
                </div>
                {searchResults.length === 0 ? (
                  <p className="px-5 py-6 text-center text-xs text-[var(--diynosk-muted)]">
                    No matching settings found. Try searching for &ldquo;theme&rdquo;, &ldquo;brave&rdquo;, &ldquo;password&rdquo;, or &ldquo;proxy&rdquo;.
                  </p>
                ) : (
                  <div className="divide-y divide-[var(--diynosk-border)] px-2 py-1">
                    {searchResults.map((res) => (
                      <button
                        key={res.id}
                        type="button"
                        onClick={() => {
                          onChangeSection(res.section);
                          setNavSearch('');
                        }}
                        className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left transition-colors hover:bg-[var(--diynosk-hover)]"
                      >
                        <span className="text-xs font-medium text-[var(--diynosk-text)]">
                          {res.label}
                        </span>
                        <span className="shrink-0 text-[11px] text-[var(--diynosk-muted)]">
                          {res.sectionLabel}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </section>
            )}

            {section === 'appearance' && (
              <>
                <div>
                  <h2 className="text-lg font-semibold">Appearance</h2>
                  <p className="mt-1 text-xs text-[var(--diynosk-muted)]">
                    Customize theme, accent color, and toolbar layout.
                  </p>
                </div>

                <SettingsCard
                  title="Theme & Color"
                  description="Palette and accent color."
                >
                  <div className="py-4">
                    <div className="mb-2.5 text-xs font-medium text-[var(--diynosk-text)]">
                      Browser theme
                    </div>
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                      {THEME_SWATCHES.map((swatch) => {
                        const active = settings.theme === swatch.id;
                        return (
                          <button
                            key={swatch.id}
                            type="button"
                            aria-pressed={active}
                            onClick={() =>
                              onUpdateSettings({
                                theme: swatch.id,
                                accentColor:
                                  swatch.id === 'diynosk-crimson' || swatch.id === 'light'
                                    ? swatch.accent
                                    : settings.accentColor,
                                appearance: settings.appearance
                                  ? {
                                      ...settings.appearance,
                                      activePresetId: null,
                                      customPalette: null,
                                    }
                                  : undefined,
                              })
                            }
                            className={`group overflow-hidden rounded-xl border text-left transition-all ${
                              active
                                ? 'border-[var(--diynosk-accent)] ring-1 ring-[var(--diynosk-accent)]'
                                : 'border-[var(--diynosk-border)] hover:border-[var(--diynosk-muted)]'
                            }`}
                          >
                            {/* Mini browser chrome preview */}
                            <div
                              className="flex h-16 flex-col justify-between p-2"
                              style={{ backgroundColor: swatch.frame }}
                            >
                              <div className="flex items-center gap-1.5">
                                <span
                                  className="h-3.5 w-3.5 rounded-[4px]"
                                  style={{ background: swatch.gradient }}
                                />
                                <span
                                  className="h-2.5 w-14 rounded-t"
                                  style={{ backgroundColor: swatch.toolbar }}
                                />
                              </div>
                              <div
                                className="flex h-7 items-center gap-1.5 rounded-md px-2"
                                style={{ backgroundColor: swatch.canvas }}
                              >
                                <span
                                  className="h-2 w-full rounded-full opacity-20"
                                  style={{ backgroundColor: swatch.accent }}
                                />
                                <span
                                  className="h-2 w-2 shrink-0 rounded-full"
                                  style={{ backgroundColor: swatch.accent }}
                                />
                              </div>
                            </div>
                            <div className="border-t border-[var(--diynosk-border)] bg-[var(--diynosk-surface-elevated)] px-3 py-2">
                              <div className="flex items-center justify-between gap-1">
                                <span className="truncate text-xs font-semibold text-[var(--diynosk-text)]">
                                  {swatch.label}
                                </span>
                                {active && (
                                  <CheckCircle2
                                    className="h-3.5 w-3.5 shrink-0"
                                    style={{ color: settings.accentColor }}
                                    aria-hidden="true"
                                  />
                                )}
                              </div>
                              <p className="mt-0.5 line-clamp-1 text-[10px] text-[var(--diynosk-muted)]">
                                {swatch.description}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <SettingRow label="Accent color">
                    <div className="flex flex-wrap items-center gap-2.5">
                      {ACCENT_PRESETS.map((preset) => {
                        const selected =
                          preset.hex.toLowerCase() === settings.accentColor.toLowerCase();
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => onUpdateSettings({ accentColor: preset.hex })}
                            aria-label={`Accent ${preset.label}`}
                            aria-pressed={selected}
                            title={preset.label}
                            className={`h-6 w-6 rounded-full transition-transform hover:scale-105 ${
                              selected
                                ? 'ring-2 ring-[var(--diynosk-text)] ring-offset-2 ring-offset-[var(--diynosk-surface)]'
                                : ''
                            }`}
                            style={{ backgroundColor: preset.hex }}
                          />
                        );
                      })}
                    </div>
                  </SettingRow>
                </SettingsCard>

                <SettingsCard title="Toolbar & Layout">
                  <SettingRow label="Tab layout" description="Switch between Chrome-style top tabs or a vertical sidebar.">
                    <div className="flex gap-1.5">
                      {(['topbar', 'sidebar'] as const).map((layout) => {
                        const active = settings.tabLayout === layout;
                        return (
                          <button
                            key={layout}
                            type="button"
                            aria-pressed={active}
                            onClick={() => onUpdateSettings({ tabLayout: layout })}
                            className={`rounded-lg border px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
                              active
                                ? 'border-[var(--diynosk-accent)] bg-[var(--diynosk-hover)]'
                                : 'border-[var(--diynosk-border)] text-[var(--diynosk-muted)] hover:text-[var(--diynosk-text)]'
                            }`}
                          >
                            {layout === 'topbar' ? 'Top tabs' : 'Vertical sidebar'}
                          </button>
                        );
                      })}
                    </div>
                  </SettingRow>

                  <SettingRow label="Show bookmarks bar" description="Shortcut: Ctrl+Shift+B">
                    <ToggleSwitch
                      checked={settings.bookmarksBarVisible}
                      label="Show bookmarks bar"
                      accentColor={settings.accentColor}
                      onChange={(bookmarksBarVisible) =>
                        onUpdateSettings({ bookmarksBarVisible })
                      }
                    />
                  </SettingRow>

                  <SettingRow label="Show home button" description="Display the Home button beside the address bar.">
                    <ToggleSwitch
                      checked={settings.showHomeButton !== false}
                      label="Show home button"
                      accentColor={settings.accentColor}
                      onChange={(showHomeButton) => onUpdateSettings({ showHomeButton })}
                    />
                  </SettingRow>

                  <SettingRow
                    label="Show downloads button"
                    description="Keep Downloads in the toolbar (appears automatically during active downloads)."
                  >
                    <ToggleSwitch
                      checked={settings.showDownloadsButton === true}
                      label="Show downloads button"
                      accentColor={settings.accentColor}
                      onChange={(showDownloadsButton) =>
                        onUpdateSettings({ showDownloadsButton })
                      }
                    />
                  </SettingRow>

                  <SettingRow
                    label="Show split view button"
                    description="Pin Split View to the toolbar (appears automatically while split is open)."
                  >
                    <ToggleSwitch
                      checked={settings.showSplitButton === true}
                      label="Show split view button"
                      accentColor={settings.accentColor}
                      onChange={(showSplitButton) => onUpdateSettings({ showSplitButton })}
                    />
                  </SettingRow>

                  <SettingRow
                    label="Show passwords button"
                    description="Pin Passwords to the toolbar (appears automatically when a site has saved logins)."
                  >
                    <ToggleSwitch
                      checked={settings.showPasswordsButton === true}
                      label="Show passwords button"
                      accentColor={settings.accentColor}
                      onChange={(showPasswordsButton) =>
                        onUpdateSettings({ showPasswordsButton })
                      }
                    />
                  </SettingRow>

                  <SettingRow
                    label="Show profile button"
                    description="Display the Profile switcher icon on the toolbar (also available in the menu)."
                  >
                    <ToggleSwitch
                      checked={settings.showProfileButton === true}
                      label="Show profile button"
                      accentColor={settings.accentColor}
                      onChange={(showProfileButton) =>
                        onUpdateSettings({ showProfileButton })
                      }
                    />
                  </SettingRow>
                </SettingsCard>

                <AppearanceStudio
                  settings={settings}
                  onUpdateSettings={onUpdateSettings}
                />
              </>
            )}

            {section === 'shields' && (
              <>
                <div>
                  <h2 className="text-lg font-semibold">Shields &amp; Ad Blocker</h2>
                  <p className="mt-1 text-xs text-[var(--diynosk-muted)]">
                    Trackers, filter lists, HTTPS upgrades, and site exceptions.
                  </p>
                </div>

                <SettingsCard title="Global Defaults">
                  <SettingRow
                    label="Dwok Shields"
                    description={
                      store.totalBlocked > 0
                        ? `${store.totalBlocked} ads & trackers blocked across your sessions.`
                        : 'Blocks ads, trackers, and fingerprinting across websites.'
                    }
                  >
                    <ToggleSwitch
                      checked={settings.adblockEnabled}
                      label="Enable Dwok Shields"
                      accentColor={settings.accentColor}
                      onChange={(adblockEnabled) =>
                        onUpdateSettings({
                          adblockEnabled,
                          shieldsMode: adblockEnabled
                            ? shieldsMode === 'disabled'
                              ? 'standard'
                              : shieldsMode
                            : 'disabled',
                        })
                      }
                    />
                  </SettingRow>

                  <SettingRow
                    label="Trackers & ads blocking"
                    description="Aggressive also flags common ad-server, prebid, pixel, and telemetry paths."
                  >
                    <SelectMenu
                      ariaLabel="Global trackers and ads blocking"
                      value={shieldsMode}
                      menuWidthClass="min-w-[144px]"
                      options={[
                        { value: 'aggressive', label: 'Aggressive' },
                        { value: 'standard', label: 'Standard' },
                        { value: 'disabled', label: 'Disabled' },
                      ]}
                      onChange={(next) =>
                        onUpdateSettings({
                          shieldsMode: next as ShieldsMode,
                          adblockEnabled: next !== 'disabled',
                        })
                      }
                    />
                  </SettingRow>

                  <SettingRow label="Upgrade connections to HTTPS">
                    <SelectMenu
                      ariaLabel="Global HTTPS upgrade mode"
                      value={httpsMode}
                      menuWidthClass="min-w-[144px]"
                      options={[
                        { value: 'strict', label: 'Strict' },
                        { value: 'standard', label: 'Standard' },
                        { value: 'off', label: 'Off' },
                      ]}
                      onChange={(next) =>
                        onUpdateSettings({
                          httpsUpgradeMode: next as HttpsUpgradeMode,
                          httpsUpgrade: next !== 'off',
                        })
                      }
                    />
                  </SettingRow>

                  <SettingRow
                    label="Block fingerprinting"
                    description="Strict adds WebGL masking plus UTC timezone and DPR normalization."
                  >
                    <SelectMenu
                      ariaLabel="Global fingerprint protection"
                      value={settings.fingerprintProtection}
                      menuWidthClass="min-w-[144px]"
                      options={[
                        { value: 'strict', label: 'Strict' },
                        { value: 'standard', label: 'Standard' },
                        { value: 'off', label: 'Off' },
                      ]}
                      onChange={(next) =>
                        onUpdateSettings({
                          fingerprintProtection: next as FingerprintMode,
                        })
                      }
                    />
                  </SettingRow>

                  <SettingRow label="Block third-party cookies">
                    <ToggleSwitch
                      checked={settings.blockThirdPartyCookies !== false}
                      label="Block third-party cookies"
                      accentColor={settings.accentColor}
                      onChange={(blockThirdPartyCookies) =>
                        onUpdateSettings({ blockThirdPartyCookies })
                      }
                    />
                  </SettingRow>

                  <SettingRow label="Strip tracking URL parameters" description="Removes utm_*, fbclid, gclid, and similar parameters on navigation.">
                    <ToggleSwitch
                      checked={settings.stripTrackingParams !== false}
                      label="Strip tracking URL parameters"
                      accentColor={settings.accentColor}
                      onChange={(stripTrackingParams) =>
                        onUpdateSettings({ stripTrackingParams })
                      }
                    />
                  </SettingRow>

                  <SettingRow
                    label="Auto-reject & hide cookie banners"
                    description="Lightweight CSS hiding plus safe click-to-reject for common GDPR pop-ups (never clicks Accept)."
                  >
                    <ToggleSwitch
                      checked={settings.cookieBannerAutoReject !== false}
                      label="Auto-reject and hide cookie banners"
                      accentColor={settings.accentColor}
                      onChange={(enabled) => {
                        const currentLists = settings.enabledFilterLists ?? [...ALL_FILTER_LIST_IDS];
                        const nextLists = enabled
                          ? Array.from(new Set([...currentLists, 'annoyances-cookies' as const]))
                          : currentLists.filter((id) => id !== 'annoyances-cookies');
                        onUpdateSettings({
                          cookieBannerAutoReject: enabled,
                          enabledFilterLists: nextLists,
                        });
                      }}
                    />
                  </SettingRow>

                  <SettingRow
                    label="De-AMP direct URLs"
                    description="Bypasses Google AMP viewer and cache wrappers to load publisher pages directly."
                  >
                    <ToggleSwitch
                      checked={settings.deAmpEnabled !== false}
                      label="De-AMP direct URLs"
                      accentColor={settings.accentColor}
                      onChange={(deAmpEnabled) => onUpdateSettings({ deAmpEnabled })}
                    />
                  </SettingRow>

                  <SettingRow
                    label="Forgetful Browsing"
                    description="Automatically clears a site's session permissions and history when you close its last tab."
                  >
                    <ToggleSwitch
                      checked={Boolean(settings.forgetfulBrowsing)}
                      label="Forgetful Browsing"
                      accentColor={settings.accentColor}
                      onChange={(forgetfulBrowsing) =>
                        onUpdateSettings({ forgetfulBrowsing })
                      }
                    />
                  </SettingRow>

                  <div className="py-3.5 space-y-2.5">
                    <div>
                      <div className="text-[13px] font-medium text-[var(--diynosk-text)]">
                        Sites forgotten on close
                      </div>
                      <p className="mt-0.5 text-xs text-[var(--diynosk-muted)]">
                        Always clear history and permissions when closing the last tab for these hosts.
                      </p>
                    </div>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const host = normalizeHost(forgetfulHostInput);
                        if (!host) return;
                        const current = settings.forgetfulHosts ?? [];
                        if (!current.includes(host)) {
                          onUpdateSettings({
                            forgetfulHosts: toggleHostInList(current, host),
                          });
                        }
                        setForgetfulHostInput('');
                      }}
                      className="flex gap-2"
                    >
                      <input
                        type="text"
                        value={forgetfulHostInput}
                        onChange={(e) => setForgetfulHostInput(e.target.value)}
                        placeholder="example.com"
                        aria-label="Add site to forget on close"
                        className="h-8 min-w-0 flex-1 rounded-lg border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] px-3 text-xs placeholder:text-[var(--diynosk-muted)] focus:border-[var(--diynosk-accent)] focus:outline-none"
                      />
                      <button
                        type="submit"
                        className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-[var(--diynosk-border)] bg-[var(--diynosk-surface-elevated)] px-3 text-xs font-medium text-[var(--diynosk-text)] hover:bg-[var(--diynosk-hover)]"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        Add
                      </button>
                    </form>
                    {(settings.forgetfulHosts ?? []).length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {(settings.forgetfulHosts ?? []).map((host) => (
                          <span
                            key={host}
                            className="inline-flex items-center gap-1.5 rounded-md border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] px-2 py-1 text-[11px] font-medium text-[var(--diynosk-text)]"
                          >
                            {host}
                            <button
                              type="button"
                              aria-label={`Remove ${host} from forgotten sites`}
                              onClick={() =>
                                onUpdateSettings({
                                  forgetfulHosts: toggleHostInList(settings.forgetfulHosts, host),
                                })
                              }
                              className="text-[var(--diynosk-muted)] hover:text-[#F87171]"
                            >
                              <X className="h-3 w-3" aria-hidden="true" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <SettingRow
                    label="Speedreader auto-distill"
                    description="Automatically opens article and docs pages in clean, distraction-free reader view."
                  >
                    <ToggleSwitch
                      checked={Boolean(settings.speedreaderAutoEnabled)}
                      label="Speedreader auto-distill"
                      accentColor={settings.accentColor}
                      onChange={(speedreaderAutoEnabled) =>
                        onUpdateSettings({ speedreaderAutoEnabled })
                      }
                    />
                  </SettingRow>

                  {(settings.speedreaderExcludedHosts ?? []).length > 0 && (
                    <div className="py-3 space-y-2">
                      <div className="text-xs font-medium text-[var(--diynosk-muted)]">
                        Speedreader skipped sites
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {(settings.speedreaderExcludedHosts ?? []).map((host) => (
                          <span
                            key={host}
                            className="inline-flex items-center gap-1.5 rounded-md border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] px-2 py-1 text-[11px] font-medium text-[var(--diynosk-text)]"
                          >
                            {host}
                            <button
                              type="button"
                              aria-label={`Remove ${host} from Speedreader skipped sites`}
                              onClick={() =>
                                onUpdateSettings({
                                  speedreaderExcludedHosts: toggleHostInList(
                                    settings.speedreaderExcludedHosts,
                                    host
                                  ),
                                })
                              }
                              className="text-[var(--diynosk-muted)] hover:text-[#F87171]"
                            >
                              <X className="h-3 w-3" aria-hidden="true" />
                            </button>
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  <SettingRow label="Block scripts (JavaScript)" description="Highest protection; may break interactive sites.">
                    <ToggleSwitch
                      checked={settings.blockScripts}
                      label="Block JavaScript globally"
                      accentColor={settings.accentColor}
                      onChange={(blockScripts) => onUpdateSettings({ blockScripts })}
                    />
                  </SettingRow>
                </SettingsCard>

                <SettingsCard
                  title="Filter Lists"
                  description="Toggle built-in domain lists."
                >
                  {FILTER_LIST_CATALOG.map((list) => {
                    const enabled = enabledLists.includes(list.id);
                    return (
                      <SettingRow
                        key={list.id}
                        label={list.name}
                        description={`${list.description} · ${list.domains.length} domains`}
                      >
                        <ToggleSwitch
                          checked={enabled}
                          label={`Toggle ${list.name}`}
                          accentColor={settings.accentColor}
                          onChange={() => handleToggleFilterList(list.id)}
                        />
                      </SettingRow>
                    );
                  })}
                </SettingsCard>

                <SettingsCard
                  title="Custom Domain Rules"
                  description="Block a host (ads.example.com) or allow an exception (@@trusted.example.com)."
                >
                  <div className="space-y-3 py-4">
                    <form onSubmit={handleAddRule} className="space-y-1.5">
                      <div className="flex flex-wrap gap-2">
                        <input
                          type="text"
                          value={ruleInput}
                          onChange={(e) => {
                            setRuleInput(e.target.value);
                            if (ruleError) setRuleError('');
                          }}
                          placeholder="ads.example.com or @@allow.example.com"
                          aria-label="Add custom domain rule"
                          className="h-9 min-w-[200px] flex-1 rounded-lg border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] px-3 text-xs placeholder:text-[var(--diynosk-muted)] focus:border-[var(--diynosk-accent)] focus:outline-none"
                        />
                        <button
                          type="submit"
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-xs font-medium text-white whitespace-nowrap"
                          style={{ backgroundColor: settings.accentColor }}
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Add rule
                        </button>
                      </div>
                      {ruleError && (
                        <p className="text-[11px] text-[#F87171]">{ruleError}</p>
                      )}
                    </form>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          ref={filterFileInputRef}
                          type="file"
                          accept=".txt,text/plain"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            e.target.value = '';
                            if (!file) return;
                            const reader = new FileReader();
                            reader.onload = () => {
                              if (typeof reader.result !== 'string') return;
                              const parsed = parseFilterListFile(reader.result);
                              if (parsed.length === 0) {
                                setFilterNotice('No valid domains found in file.');
                                return;
                              }
                              const merged = Array.from(
                                new Set([...settings.customBlockedDomains, ...parsed])
                              );
                              const added = merged.length - settings.customBlockedDomains.length;
                              onUpdateSettings({ customBlockedDomains: merged });
                              setFilterNotice(`Imported ${added} new ${added === 1 ? 'rule' : 'rules'}.`);
                            };
                            reader.readAsText(file);
                          }}
                          className="hidden"
                        />
                        <button
                          type="button"
                          onClick={() => filterFileInputRef.current?.click()}
                          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--diynosk-border)] px-2.5 text-[11px] font-medium hover:bg-[var(--diynosk-hover)] whitespace-nowrap"
                        >
                          <Upload className="h-3 w-3" aria-hidden="true" />
                          Import .txt list
                        </button>
                        {settings.customBlockedDomains.length > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              const blob = new Blob([settings.customBlockedDomains.join('\n')], {
                                type: 'text/plain',
                              });
                              const url = URL.createObjectURL(blob);
                              const a = document.createElement('a');
                              a.href = url;
                              a.download = 'diynosk-shields-rules.txt';
                              document.body.appendChild(a);
                              a.click();
                              a.remove();
                              window.setTimeout(() => URL.revokeObjectURL(url), 1000);
                            }}
                            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--diynosk-border)] px-2.5 text-[11px] font-medium hover:bg-[var(--diynosk-hover)] whitespace-nowrap"
                          >
                            <Download className="h-3 w-3" aria-hidden="true" />
                            Export .txt
                          </button>
                        )}
                      </div>
                      {filterNotice && (
                        <span className="text-[11px] text-[#10B981]">{filterNotice}</span>
                      )}
                    </div>

                    {settings.customBlockedDomains.length === 0 ? (
                      <p className="text-xs text-[var(--diynosk-muted)]">
                        No custom domain rules configured yet.
                      </p>
                    ) : (
                      <div className="max-h-52 space-y-1.5 overflow-y-auto">
                        {settings.customBlockedDomains.map((rule) => {
                          const isAllow = rule.trim().startsWith('@@');
                          return (
                            <div
                              key={rule}
                              className="flex items-center justify-between gap-2 rounded-lg border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] px-3 py-2 text-xs"
                            >
                              <span className="min-w-0 truncate font-mono">
                                {isAllow ? rule.slice(2) : rule}
                              </span>
                              <div className="flex shrink-0 items-center gap-2">
                                <span
                                  className={`text-[11px] font-medium ${
                                    isAllow ? 'text-[#10B981]' : 'text-[#F87171]'
                                  }`}
                                >
                                  {isAllow ? 'Allow' : 'Block'}
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    onUpdateSettings({
                                      customBlockedDomains: settings.customBlockedDomains.filter(
                                        (r) => r !== rule
                                      ),
                                    })
                                  }
                                  aria-label={`Delete rule ${rule}`}
                                  className="text-[var(--diynosk-muted)] hover:text-[var(--diynosk-text)]"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                  </div>
                </SettingsCard>

                {pausedHosts.length > 0 && (
                  <SettingsCard title="Sites With Shields Down">
                    {pausedHosts.map((host) => (
                      <SettingRow key={host} label={host}>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateSettings({
                              shieldsPausedHosts: pausedHosts.filter((h) => h !== host),
                            })
                          }
                          className="rounded-lg border border-[var(--diynosk-border)] px-3 py-1 text-xs font-medium hover:bg-[var(--diynosk-hover)]"
                        >
                          Turn Shields UP
                        </button>
                      </SettingRow>
                    ))}
                  </SettingsCard>
                )}
              </>
            )}

            {section === 'extensions' && (() => {
              const allExtensions = store.extensions ?? [];
              const q = extSearch.trim().toLowerCase();
              const visibleExtensions = q
                ? allExtensions.filter(
                    (e) =>
                      e.name.toLowerCase().includes(q) ||
                      e.description.toLowerCase().includes(q)
                  )
                : allExtensions;
              const installedStoreIds = new Set(
                allExtensions.map((e) => e.storeId?.toLowerCase()).filter(Boolean)
              );

              const handleStoreSubmit = (event: FormEvent<HTMLFormElement>) => {
                event.preventDefault();
                const trimmed = storeInput.trim();
                if (!extractChromeExtensionId(trimmed)) {
                  setExtNotice('');
                  setExtError(
                    'Enter a valid Chrome Web Store URL (chromewebstore.google.com/detail/…) or 32-character extension ID.'
                  );
                  return;
                }
                const result = onInstallChromeExtension?.(trimmed);
                if (result?.error) {
                  setExtNotice('');
                  setExtError(result.error);
                  return;
                }
                setExtError('');
                setExtNotice(
                  result?.fileName
                    ? `Downloading ${result.fileName} from Chrome Web Store… Track progress in Downloads (Ctrl+J).`
                    : 'Queued Chrome Web Store download.'
                );
                setStoreInput('');
              };

              const handleInstallFeatured = (item: FeaturedChromeExtension) => {
                const result = onInstallChromeExtension?.(item.storeId, item);
                if (result?.error) {
                  setExtNotice('');
                  setExtError(result.error);
                  return;
                }
                setExtError('');
                setExtNotice(
                  `Downloading ${item.name} (.crx) from Chrome Web Store… Check Downloads (Ctrl+J).`
                );
              };

              const handleExtensionFilePicked = (event: ChangeEvent<HTMLInputElement>) => {
                const file = event.target.files?.[0];
                event.target.value = '';
                if (!file) return;
                const lower = file.name.toLowerCase();

                if (lower.endsWith('.crx') || lower.endsWith('.zip')) {
                  const reader = new FileReader();
                  reader.onload = () => {
                    const buf = reader.result;
                    if (!(buf instanceof ArrayBuffer)) {
                      setExtNotice('');
                      setExtError('Could not read binary package file.');
                      return;
                    }
                    const validation = validateCrxHeader(buf);
                    if (!validation.valid) {
                      setExtNotice('');
                      setExtError(validation.error ?? 'Invalid CRX/ZIP package header.');
                      return;
                    }
                    const cleanName = file.name.replace(/\.(crx|zip)$/i, '').slice(0, 48) || 'Packaged Extension';
                    setExtError('');
                    setExtNotice(
                      `Verified ${validation.format.toUpperCase()} package "${file.name}" (${validation.headerBytes > 0 ? `${validation.headerBytes}-byte header stripped on desktop` : 'ZIP archive'}). Added entry safely without executing scripts in shell.`
                    );
                    onAddExtension?.({
                      id: `ext-pkg-${Date.now()}`,
                      name: cleanName,
                      version: 'Local',
                      description: `Validated ${validation.format.toUpperCase()} extension archive (${formatByteSize(file.size)}).`,
                      manifestVersion: 3,
                      enabled: true,
                      pinned: true,
                      source: 'unpacked',
                      permissions: ['storage'],
                      hostPermissions: [],
                      installPath: file.name,
                      accent: settings.accentColor,
                    });
                  };
                  reader.readAsArrayBuffer(file);
                  return;
                }

                const reader = new FileReader();
                reader.onload = () => {
                  const content = typeof reader.result === 'string' ? reader.result : '';
                  const { extension, error } = parseExtensionManifest(
                    content,
                    file.webkitRelativePath || file.name
                  );
                  if (error || !extension) {
                    setExtNotice('');
                    setExtError(error ?? 'Could not parse manifest.json.');
                    return;
                  }
                  setExtError('');
                  setExtNotice(`Loaded "${extension.name}" v${extension.version} (MV${extension.manifestVersion}).`);
                  onAddExtension?.(extension);
                };
                reader.readAsText(file);
              };

              return (
                <>
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <h2 className="text-lg font-semibold">Extensions</h2>
                      <p className="mt-1 text-xs text-[var(--diynosk-muted)]">
                        Install from the Chrome Web Store, load unpacked MV2/MV3 manifests, or validate local <code className="font-mono">.crx</code>/<code className="font-mono">.zip</code> packages.
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-xs text-[var(--diynosk-muted)]">Developer mode</span>
                      <ToggleSwitch
                        checked={Boolean(settings.extensionDeveloperMode)}
                        label="Extension developer mode"
                        accentColor={settings.accentColor}
                        onChange={(extensionDeveloperMode) =>
                          onUpdateSettings({ extensionDeveloperMode })
                        }
                      />
                    </div>
                  </div>

                  <SettingsCard
                    title="Chrome Web Store"
                    description="Paste a store link or 32-character extension ID to download its CRX3 package."
                  >
                    <div className="space-y-3 py-4">
                      <form onSubmit={handleStoreSubmit} className="flex flex-wrap gap-2">
                        <input
                          type="text"
                          value={storeInput}
                          onChange={(e) => {
                            setStoreInput(e.target.value);
                            if (extError) setExtError('');
                          }}
                          placeholder="https://chromewebstore.google.com/detail/… or extension ID"
                          aria-label="Chrome Web Store URL or extension ID"
                          className="h-9 min-w-[220px] flex-1 rounded-lg border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] px-3 font-mono text-xs placeholder:font-sans placeholder:text-[var(--diynosk-muted)] focus:border-[var(--diynosk-accent)] focus:outline-none"
                        />
                        <button
                          type="submit"
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-xs font-medium text-white whitespace-nowrap transition-opacity hover:opacity-90"
                          style={{ backgroundColor: settings.accentColor }}
                        >
                          <Download className="h-3.5 w-3.5" aria-hidden="true" />
                          Download &amp; Install
                        </button>
                      </form>

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onNavigate('https://chromewebstore.google.com/');
                            }}
                            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--diynosk-border)] px-3 text-xs font-medium text-[var(--diynosk-text)] whitespace-nowrap hover:bg-[var(--diynosk-hover)]"
                          >
                            <ExternalLink className="h-3.5 w-3.5 text-[var(--diynosk-muted)]" aria-hidden="true" />
                            Browse Chrome Web Store
                          </button>
                          {onOpenDownloads && (
                            <button
                              type="button"
                              onClick={() => {
                                onClose();
                                onOpenDownloads();
                              }}
                              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--diynosk-border)] px-3 text-xs font-medium text-[var(--diynosk-muted)] whitespace-nowrap hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
                            >
                              <Download className="h-3.5 w-3.5" aria-hidden="true" />
                              Open Downloads (Ctrl+J)
                            </button>
                          )}
                        </div>

                        <span className="text-[11px] text-[var(--diynosk-muted)]">
                          WebView2 has limited CRX3 / extension API support
                        </span>
                      </div>

                      {(extError || extNotice) && (
                        <div className="rounded-lg border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] px-3 py-2 text-xs">
                          {extError && <p className="text-[#F87171]">{extError}</p>}
                          {extNotice && <p className="text-[#10B981]">{extNotice}</p>}
                        </div>
                      )}
                    </div>
                  </SettingsCard>

                  <SettingsCard
                    title="Store Directory"
                    description="Common extensions ready to download."
                  >
                    <div className="flex flex-wrap items-center gap-1.5 border-b border-[var(--diynosk-border)] py-3">
                      {['All', 'Privacy', 'Appearance', 'Security', 'Video', 'Developer'].map((cat) => {
                        const active = extCategory === cat;
                        return (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => setExtCategory(cat)}
                            className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                              active
                                ? 'bg-[var(--diynosk-hover)] text-[var(--diynosk-text)]'
                                : 'text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)]/60 hover:text-[var(--diynosk-text)]'
                            }`}
                          >
                            {cat}
                          </button>
                        );
                      })}
                    </div>
                    <div className="grid grid-cols-1 gap-3 py-4 sm:grid-cols-2">
                      {CHROME_STORE_FEATURED.filter(
                        (item) => extCategory === 'All' || item.category === extCategory
                      ).map((item) => {
                        const alreadyInstalled = installedStoreIds.has(item.storeId.toLowerCase());
                        const initial = item.name.trim().charAt(0).toUpperCase();
                        return (
                          <div
                            key={item.storeId}
                            className="flex flex-col rounded-xl border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] p-3.5"
                          >
                            <div className="flex items-start gap-2.5">
                              <div
                                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-semibold text-white"
                                style={{ backgroundColor: item.accent }}
                              >
                                {initial}
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="truncate text-xs font-semibold text-[var(--diynosk-text)]">
                                  {item.name}
                                </div>
                                <div className="font-mono-tabular mt-0.5 text-[10px] text-[var(--diynosk-muted)]">
                                  {item.category} · {formatByteSize(item.estimatedBytes)}
                                </div>
                              </div>
                            </div>
                            <p className="mt-2 line-clamp-2 text-[11px] leading-relaxed text-[var(--diynosk-muted)]">
                              {item.description}
                            </p>
                            <div className="mt-auto flex items-center justify-between gap-2 pt-3">
                              <span className="truncate font-mono text-[10px] text-[var(--diynosk-muted)]">
                                {item.storeId.slice(0, 12)}…
                              </span>
                              <button
                                type="button"
                                disabled={alreadyInstalled}
                                onClick={() => handleInstallFeatured(item)}
                                className={`inline-flex h-7 items-center gap-1 rounded-md px-2.5 text-[11px] font-medium whitespace-nowrap transition-opacity ${
                                  alreadyInstalled
                                    ? 'border border-[var(--diynosk-border)] text-[#10B981] opacity-85'
                                    : 'text-white hover:opacity-90'
                                }`}
                                style={alreadyInstalled ? undefined : { backgroundColor: settings.accentColor }}
                              >
                                {alreadyInstalled ? (
                                  <>
                                    <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                                    Installed
                                  </>
                                ) : (
                                  <>
                                    <Download className="h-3 w-3" aria-hidden="true" />
                                    Install
                                  </>
                                )}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </SettingsCard>

                  <SettingsCard
                    title="Local Package &amp; Installed"
                    description="Load a manifest.json, .crx, or .zip file. Scripts are never run in the shell."
                  >
                    <div className="flex flex-wrap items-center gap-2.5 py-4">
                      <input
                        ref={extFileInputRef}
                        type="file"
                        accept=".json,.crx,.zip,application/json"
                        onChange={handleExtensionFilePicked}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => extFileInputRef.current?.click()}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] px-3.5 text-xs font-medium text-[var(--diynosk-text)] whitespace-nowrap hover:bg-[var(--diynosk-hover)]"
                      >
                        <FolderPlus className="h-3.5 w-3.5" aria-hidden="true" />
                        Load manifest / .crx / .zip…
                      </button>

                      <div className="relative min-w-[200px] flex-1">
                        <Search
                          className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--diynosk-muted)]"
                          aria-hidden="true"
                        />
                        <input
                          type="text"
                          value={extSearch}
                          onChange={(e) => setExtSearch(e.target.value)}
                          placeholder="Filter installed…"
                          aria-label="Filter installed extensions"
                          className="h-9 w-full rounded-lg border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] pr-3 pl-9 text-xs placeholder:text-[var(--diynosk-muted)] focus:border-[var(--diynosk-accent)] focus:outline-none"
                        />
                      </div>

                      {allExtensions.length > 0 && onToggleExtension && (
                        <button
                          type="button"
                          onClick={() => {
                            const anyEnabled = allExtensions.some((e) => e.enabled);
                            allExtensions.forEach((e) => {
                              if (e.enabled === anyEnabled) {
                                onToggleExtension(e.id);
                              }
                            });
                          }}
                          className="inline-flex h-9 items-center rounded-lg border border-[var(--diynosk-border)] px-3 text-xs font-medium text-[var(--diynosk-muted)] whitespace-nowrap hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
                        >
                          {allExtensions.some((e) => e.enabled) ? 'Disable all' : 'Enable all'}
                        </button>
                      )}
                    </div>

                    <div className="space-y-1 py-3 text-[11px] leading-relaxed text-[var(--diynosk-muted)]">
                      <p>
                        <strong className="font-medium text-[var(--diynosk-text)]">WebView2 note:</strong>{' '}
                        Full Chrome Web Store compatibility (service workers, <code className="font-mono">chrome.*</code> APIs, and automatic CRX3 installs) is not yet available in WebView2. Dwok validates manifest metadata locally and handles core ad, tracker, and cookie-banner blocking natively via Shields.
                      </p>
                    </div>
                  </SettingsCard>

                  <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
                    {visibleExtensions.map((ext) => {
                      const elevated = hasElevatedPermissions(ext);
                      const isExpanded = expandedExtId === ext.id;
                      const initial = ext.name.trim().charAt(0).toUpperCase() || 'E';

                      return (
                        <article
                          key={ext.id}
                          className="flex flex-col rounded-xl border border-[var(--diynosk-border)] bg-[var(--diynosk-surface)] p-4 transition-colors"
                        >
                          <div className="flex items-start gap-3">
                            <div
                              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-sm font-semibold text-white transition-opacity ${
                                ext.enabled ? 'opacity-100' : 'opacity-45'
                              }`}
                              style={{ backgroundColor: ext.accent }}
                            >
                              {initial}
                            </div>

                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2">
                                <h3 className="truncate text-sm font-semibold text-[var(--diynosk-text)]">
                                  {ext.name}
                                </h3>
                                <span className="font-mono-tabular shrink-0 text-[11px] text-[var(--diynosk-muted)]">
                                  v{ext.version}
                                </span>
                              </div>
                              <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-[var(--diynosk-muted)]">
                                <span>
                                  {ext.source === 'builtin'
                                    ? 'Built-in'
                                    : ext.source === 'webstore'
                                      ? `Web Store · MV${ext.manifestVersion}`
                                      : `Unpacked · MV${ext.manifestVersion}`}
                                </span>
                                {elevated && (
                                  <span className="inline-flex items-center gap-1 text-[#F59E0B]">
                                    <ShieldAlert className="h-3 w-3" aria-hidden="true" />
                                    Broad access
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          <p className="mt-3 text-xs leading-relaxed text-[var(--diynosk-muted)]">
                            {ext.description}
                          </p>

                          {isExpanded && (
                            <div className="mt-3 space-y-2 border-t border-[var(--diynosk-border)] pt-3 text-[11px]">
                              <div>
                                <div className="font-medium text-[var(--diynosk-text)]">
                                  Permissions
                                </div>
                                <div className="mt-1 font-mono text-[var(--diynosk-muted)]">
                                  {ext.permissions.length > 0
                                    ? ext.permissions.join(', ')
                                    : 'None requested'}
                                </div>
                              </div>
                              <div>
                                <div className="font-medium text-[var(--diynosk-text)]">
                                  Host access
                                </div>
                                <div className="mt-1 break-all font-mono text-[var(--diynosk-muted)]">
                                  {ext.hostPermissions.length > 0
                                    ? ext.hostPermissions.join(', ')
                                    : 'Active tab only'}
                                </div>
                              </div>
                              {ext.storeId && (
                                <div className="break-all font-mono text-[var(--diynosk-muted)]">
                                  Store ID: {ext.storeId}
                                </div>
                              )}
                              {ext.installPath && (
                                <div className="break-all font-mono text-[var(--diynosk-muted)]">
                                  Source: {ext.installPath}
                                </div>
                              )}
                              {ext.storeUrl && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    onClose();
                                    onNavigate(ext.storeUrl!);
                                  }}
                                  className="inline-flex items-center gap-1 text-[11px] font-medium hover:underline"
                                  style={{ color: settings.accentColor }}
                                >
                                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                                  Open Chrome Web Store page
                                </button>
                              )}
                            </div>
                          )}

                          <div className="mt-auto flex items-center justify-between gap-2 border-t border-[var(--diynosk-border)] pt-3">
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => setExpandedExtId(isExpanded ? null : ext.id)}
                                className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-xs font-medium text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
                              >
                                {isExpanded ? (
                                  <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                                ) : (
                                  <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                                )}
                                Details
                              </button>
                              <button
                                type="button"
                                onClick={() => onToggleExtensionPin?.(ext.id)}
                                aria-label={ext.pinned ? `Unpin ${ext.name}` : `Pin ${ext.name}`}
                                className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
                                title={ext.pinned ? 'Unpin from toolbar' : 'Pin to toolbar'}
                              >
                                {ext.pinned ? (
                                  <Pin className="h-3.5 w-3.5" style={{ color: settings.accentColor }} aria-hidden="true" />
                                ) : (
                                  <PinOff className="h-3.5 w-3.5" aria-hidden="true" />
                                )}
                              </button>
                              {(ext.source === 'unpacked' || ext.source === 'webstore') && (
                                <button
                                  type="button"
                                  onClick={() => onRemoveExtension?.(ext.id)}
                                  aria-label={`Remove ${ext.name}`}
                                  className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-xs font-medium text-[#F87171] hover:bg-[var(--diynosk-hover)]"
                                >
                                  <Trash2 className="h-3 w-3" aria-hidden="true" />
                                  Remove
                                </button>
                              )}
                            </div>

                            <ToggleSwitch
                              checked={ext.enabled}
                              label={`Enable ${ext.name}`}
                              accentColor={settings.accentColor}
                              onChange={() => onToggleExtension?.(ext.id)}
                            />
                          </div>
                        </article>
                      );
                    })}
                  </div>

                  {visibleExtensions.length === 0 && (
                    <div className="rounded-xl border border-[var(--diynosk-border)] bg-[var(--diynosk-surface)] px-4 py-10 text-center text-xs text-[var(--diynosk-muted)]">
                      {allExtensions.length === 0
                        ? 'No extensions installed yet. Add one from the Chrome Web Store above or load an unpacked manifest.json.'
                        : 'No extensions match your search.'}
                    </div>
                  )}
                </>
              );
            })()}

            {section === 'bookmarks' && (
              <>
                <div>
                  <h2 className="text-lg font-semibold">Bookmarks &amp; Shortcuts</h2>
                  <p className="mt-1 text-xs text-[var(--diynosk-muted)]">
                    Organize saved bookmarks, folders, imports/exports, and New Tab Speed Dial shortcuts ({store.pinnedSites.length} pinned).
                  </p>
                </div>

                <SettingsCard title="Bookmarks Bar & Import / Export">
                  <SettingRow label="Show bookmarks bar" description="Drag items to reorder, Ctrl+Click to open in a new tab, right-click for options.">
                    <ToggleSwitch
                      checked={settings.bookmarksBarVisible}
                      label="Show bookmarks bar"
                      accentColor={settings.accentColor}
                      onChange={(bookmarksBarVisible) =>
                        onUpdateSettings({ bookmarksBarVisible })
                      }
                    />
                  </SettingRow>

                  <div className="flex flex-wrap items-center gap-2 py-3.5">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".html,.htm,.json"
                      onChange={handleImportFile}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--diynosk-border)] px-3 text-xs font-medium hover:bg-[var(--diynosk-hover)]"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      Import HTML / JSON
                    </button>
                    <button
                      type="button"
                      onClick={() => onExportBookmarks('html')}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--diynosk-border)] px-3 text-xs font-medium hover:bg-[var(--diynosk-hover)]"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Export HTML
                    </button>
                    <button
                      type="button"
                      onClick={() => onExportBookmarks('json')}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--diynosk-border)] px-3 text-xs font-medium hover:bg-[var(--diynosk-hover)]"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Export JSON
                    </button>
                  </div>
                </SettingsCard>

                <SettingsCard
                  title={`Saved Bookmarks (${store.bookmarks.length})`}
                  description="Add, edit, assign folders, or open saved links."
                >
                  <form
                    onSubmit={handleAddBookmarkSubmit}
                    className="grid grid-cols-1 gap-2 py-4 sm:grid-cols-[1fr_1.4fr_0.8fr_auto]"
                  >
                    <input
                      type="text"
                      value={newBmTitle}
                      onChange={(e) => setNewBmTitle(e.target.value)}
                      placeholder="Name"
                      className="h-9 rounded-lg border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] px-3 text-xs focus:outline-none"
                    />
                    <input
                      type="text"
                      value={newBmUrl}
                      onChange={(e) => setNewBmUrl(e.target.value)}
                      placeholder="https://example.com"
                      className="h-9 rounded-lg border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] px-3 font-mono text-xs focus:outline-none"
                    />
                    <input
                      type="text"
                      value={newBmFolder}
                      onChange={(e) => setNewBmFolder(e.target.value)}
                      placeholder="Folder"
                      className="h-9 rounded-lg border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] px-3 text-xs focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="inline-flex h-9 items-center justify-center gap-1 rounded-lg px-3.5 text-xs font-medium text-white"
                      style={{ backgroundColor: settings.accentColor }}
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add
                    </button>
                  </form>

                  {store.bookmarks.map((bm) => (
                    <div key={bm.id} className="py-3">
                      {editingBmId === bm.id ? (
                        <form
                          className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_1.4fr_0.8fr_auto]"
                          onSubmit={(e) => {
                            e.preventDefault();
                            onUpdateBookmark(bm.id, editBmTitle, editBmUrl, editBmFolder);
                            setEditingBmId(null);
                          }}
                        >
                          <input
                            type="text"
                            value={editBmTitle}
                            onChange={(e) => setEditBmTitle(e.target.value)}
                            className="h-8 rounded border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] px-2 text-xs focus:outline-none"
                          />
                          <input
                            type="text"
                            value={editBmUrl}
                            onChange={(e) => setEditBmUrl(e.target.value)}
                            className="h-8 rounded border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] px-2 font-mono text-xs focus:outline-none"
                          />
                          <input
                            type="text"
                            value={editBmFolder}
                            onChange={(e) => setEditBmFolder(e.target.value)}
                            placeholder="Folder"
                            className="h-8 rounded border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] px-2 text-xs focus:outline-none"
                          />
                          <div className="flex gap-1.5">
                            <button
                              type="submit"
                              className="h-8 rounded px-2.5 text-xs font-medium text-white"
                              style={{ backgroundColor: settings.accentColor }}
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingBmId(null)}
                              className="h-8 rounded border border-[var(--diynosk-border)] px-2 text-xs"
                            >
                              Cancel
                            </button>
                          </div>
                        </form>
                      ) : (
                        <div className="flex items-center justify-between gap-3">
                          <button
                            type="button"
                            onClick={() => {
                              onNavigate(bm.url);
                              onClose();
                            }}
                            className="min-w-0 flex-1 text-left hover:underline"
                          >
                            <div className="truncate text-xs font-medium">{bm.title}</div>
                            <div className="truncate text-[11px] text-[var(--diynosk-muted)]">
                              {getDisplayHost(bm.url)}
                              {bm.folder ? ` · ${bm.folder}` : ''}
                            </div>
                          </button>
                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingBmId(bm.id);
                                setEditBmTitle(bm.title);
                                setEditBmUrl(bm.url);
                                setEditBmFolder(bm.folder ?? '');
                              }}
                              aria-label={`Edit ${bm.title}`}
                              className="flex h-7 w-7 items-center justify-center rounded hover:bg-[var(--diynosk-hover)]"
                            >
                              <Pencil className="h-3.5 w-3.5 text-[var(--diynosk-muted)]" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onRemoveBookmark(bm.id)}
                              aria-label={`Delete ${bm.title}`}
                              className="flex h-7 w-7 items-center justify-center rounded hover:bg-[var(--diynosk-hover)] hover:text-[#F87171]"
                            >
                              <Trash2 className="h-3.5 w-3.5 text-[var(--diynosk-muted)]" />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </SettingsCard>
              </>
            )}

            {section === 'search' && (
              <>
                <div>
                  <h2 className="text-lg font-semibold">Search &amp; Startup</h2>
                  <p className="mt-1 text-xs text-[var(--diynosk-muted)]">
                    Default search engine, startup behavior, homepage, and !bang shortcuts.
                  </p>
                </div>

                <SettingsCard title="Search Engine & Startup">
                  <SettingRow label="Default search engine">
                    <SelectMenu
                      ariaLabel="Default search engine"
                      value={settings.searchEngine}
                      menuWidthClass="min-w-[168px]"
                      options={SEARCH_ENGINES.map((engine) => ({
                        value: engine.id,
                        label: engine.label,
                      }))}
                      onChange={(next) =>
                        onUpdateSettings({
                          searchEngine: next as BrowserSettings['searchEngine'],
                        })
                      }
                    />
                  </SettingRow>

                  <div className="py-4">
                    <div className="mb-2.5 text-xs font-medium text-[var(--diynosk-text)]">
                      On startup
                    </div>
                    <div className="space-y-2.5">
                      {(
                        [
                          { value: 'newtab', label: 'Open the New Tab page' },
                          { value: 'restore', label: 'Continue where you left off' },
                          { value: 'homepage', label: 'Open your homepage URL' },
                        ] as Array<{ value: StartupBehavior; label: string }>
                      ).map((opt) => {
                        const checked = (settings.startupBehavior ?? 'restore') === opt.value;
                        return (
                          <label
                            key={opt.value}
                            className="flex cursor-pointer items-center gap-3 text-xs text-[var(--diynosk-text)]"
                          >
                            <input
                              type="radio"
                              name="startupBehavior"
                              value={opt.value}
                              checked={checked}
                              onChange={() =>
                                onUpdateSettings({ startupBehavior: opt.value })
                              }
                              className="h-4 w-4 accent-[var(--diynosk-accent)]"
                            />
                            <span className={checked ? 'font-medium' : 'text-[var(--diynosk-muted)]'}>
                              {opt.label}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  <SettingRow
                    label="Close window when closing last tab"
                    description="Exits the window cleanly when you close the final tab, like Brave."
                  >
                    <ToggleSwitch
                      checked={settings.closeWindowOnLastTab !== false}
                      label="Close window when closing last tab"
                      accentColor={settings.accentColor}
                      onChange={(closeWindowOnLastTab) =>
                        onUpdateSettings({ closeWindowOnLastTab })
                      }
                    />
                  </SettingRow>

                  <SettingRow label="Homepage URL" description="Used when clicking the Home button or choosing homepage startup.">
                    <input
                      type="text"
                      value={settings.homepage}
                      onChange={(e) => onUpdateSettings({ homepage: e.target.value })}
                      placeholder="diynosk://newtab"
                      className="h-9 w-60 rounded-md border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] px-3 font-mono text-xs focus:outline-none"
                    />
                  </SettingRow>
                </SettingsCard>

                <SettingsCard
                  title="Search Shortcuts (!bangs)"
                  description="Type keywords like !gh rust or !mdn grid directly in the address bar."
                >
                  <div className="space-y-3 py-4">
                    <div className="flex flex-wrap gap-1.5 text-[11px] text-[var(--diynosk-muted)]">
                      {BUILTIN_SEARCH_BANGS.map((b) => (
                        <span
                          key={b.id}
                          className="rounded border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] px-2 py-0.5 font-mono"
                        >
                          {b.keyword} {b.label}
                        </span>
                      ))}
                    </div>

                    <form
                      onSubmit={handleAddBang}
                      className="grid grid-cols-1 gap-2 sm:grid-cols-[0.6fr_0.9fr_1.8fr_auto]"
                    >
                      <input
                        type="text"
                        value={bangKey}
                        onChange={(e) => setBangKey(e.target.value)}
                        placeholder="!npm"
                        className="h-9 rounded-lg border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] px-2.5 font-mono text-xs focus:outline-none"
                      />
                      <input
                        type="text"
                        value={bangLabel}
                        onChange={(e) => setBangLabel(e.target.value)}
                        placeholder="npm Registry"
                        className="h-9 rounded-lg border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] px-2.5 text-xs focus:outline-none"
                      />
                      <input
                        type="text"
                        value={bangTemplate}
                        onChange={(e) => setBangTemplate(e.target.value)}
                        placeholder="https://www.npmjs.com/search?q="
                        className="h-9 rounded-lg border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] px-2.5 font-mono text-xs focus:outline-none"
                      />
                      <button
                        type="submit"
                        className="h-9 rounded-lg px-3.5 text-xs font-medium text-white"
                        style={{ backgroundColor: settings.accentColor }}
                      >
                        Add
                      </button>
                    </form>

                    {customShortcuts.map((sc) => (
                      <div
                        key={sc.id}
                        className="flex items-center justify-between gap-2 rounded-lg bg-[var(--diynosk-omnibox)] px-3 py-2 text-xs"
                      >
                        <div className="min-w-0 truncate">
                          <span className="font-mono font-semibold">{sc.keyword}</span> ·{' '}
                          <span>{sc.label}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateSettings({
                              customSearchShortcuts: customShortcuts.filter(
                                (item) => item.id !== sc.id
                              ),
                            })
                          }
                          aria-label={`Remove shortcut ${sc.keyword}`}
                          className="text-[var(--diynosk-muted)] hover:text-[#F87171]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </SettingsCard>
              </>
            )}

            {section === 'privacy' && (
              <>
                <div>
                  <h2 className="text-lg font-semibold">Privacy &amp; Site Rules</h2>
                  <p className="mt-1 text-xs text-[var(--diynosk-muted)]">
                    Manage zero-trust permissions, per-host overrides, SSRF protection, and browsing data.
                  </p>
                </div>

                <SettingsCard title="Network Security & Browsing Data">
                  <SettingRow
                    label="Global Privacy Control (GPC)"
                    description="Signal websites not to sell or share your personal data."
                  >
                    <ToggleSwitch
                      checked={settings.globalPrivacyControl !== false}
                      label="Global Privacy Control"
                      accentColor={settings.accentColor}
                      onChange={(globalPrivacyControl) =>
                        onUpdateSettings({ globalPrivacyControl })
                      }
                    />
                  </SettingRow>

                  <SettingRow
                    label="Block private & metadata hosts (SSRF guard)"
                    description="Blocks navigation to localhost, RFC1918 LAN IPs, link-local, and cloud metadata endpoints."
                  >
                    <ToggleSwitch
                      checked={Boolean(settings.blockPrivateNetworks)}
                      label="Block private and metadata hosts"
                      accentColor={settings.accentColor}
                      onChange={(blockPrivateNetworks) =>
                        onUpdateSettings({ blockPrivateNetworks })
                      }
                    />
                  </SettingRow>

                  <SettingRow label="Delete browsing data" description="Clear history, downloads, reading list, closed tabs, or site permissions.">
                    <button
                      type="button"
                      onClick={onOpenClearData}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#F87171]/40 px-3 text-xs font-medium text-[#F87171] hover:bg-[#F87171]/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Clear data…
                    </button>
                  </SettingRow>
                </SettingsCard>

                <SettingsCard
                  title={`Per-Site Overrides (${siteRules.length})`}
                  description="Override Shields and fingerprinting mode for specific domains."
                >
                  <div className="space-y-3 py-4">
                    <form
                      onSubmit={handleAddSiteRule}
                      className="flex flex-wrap items-center gap-2"
                    >
                      <input
                        type="text"
                        value={siteRuleHost}
                        onChange={(e) => setSiteRuleHost(e.target.value)}
                        placeholder="example.com"
                        className="h-9 min-w-[180px] flex-1 rounded-lg border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] px-3 text-xs focus:outline-none"
                      />
                      <SelectMenu
                        ariaLabel="Site rule fingerprint mode"
                        value={siteRuleMode}
                        menuWidthClass="min-w-[136px]"
                        options={[
                          { value: 'strict', label: 'Strict FP' },
                          { value: 'standard', label: 'Standard FP' },
                          { value: 'off', label: 'Off FP' },
                        ]}
                        onChange={(next) => setSiteRuleMode(next as FingerprintMode)}
                      />
                      <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--diynosk-border)] px-3 text-xs">
                        <input
                          type="checkbox"
                          checked={siteRuleShields}
                          onChange={(e) => setSiteRuleShields(e.target.checked)}
                          className="h-3.5 w-3.5 accent-[var(--diynosk-accent)]"
                        />
                        Shields ON
                      </label>
                      <button
                        type="submit"
                        className="h-9 rounded-lg px-3.5 text-xs font-medium text-white"
                        style={{ backgroundColor: settings.accentColor }}
                      >
                        Save rule
                      </button>
                    </form>

                    {siteRules.map((rule) => (
                      <div
                        key={rule.host}
                        className="flex items-center justify-between gap-3 rounded-lg bg-[var(--diynosk-omnibox)] px-3 py-2 text-xs"
                      >
                        <div>
                          <div className="font-mono font-medium">{rule.host}</div>
                          <div className="text-[11px] text-[var(--diynosk-muted)]">
                            Shields {rule.shieldsEnabled ? 'ON' : 'OFF'} · FP {rule.fingerprintMode}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateSettings({
                              siteRules: siteRules.filter((r) => r.host !== rule.host),
                            })
                          }
                          aria-label={`Remove site rule ${rule.host}`}
                          className="text-[var(--diynosk-muted)] hover:text-[#F87171]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </SettingsCard>

                <SettingsCard
                  title={`Site Permissions (${store.sitePermissions.length})`}
                  description="Strict deny-by-default baseline for Camera, Microphone, Location, Notifications, Clipboard read, and Screen capture."
                >
                  {Object.keys(sessionPermissions).length > 0 && (
                    <div className="space-y-2 border-b border-[var(--diynosk-border)] py-3 text-xs">
                      <div className="text-[11px] font-medium text-[var(--diynosk-muted)]">
                        Active this session (clears when site closes)
                      </div>
                      {Object.entries(sessionPermissions).map(([origin, grants]) => (
                        <div
                          key={`session-${origin}`}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[var(--diynosk-omnibox)] px-3 py-2"
                        >
                          <div className="min-w-0">
                            <div className="truncate font-mono font-medium">
                              {getDisplayHost(origin)}
                            </div>
                            <div className="text-[11px] text-[var(--diynosk-muted)]">
                              {Object.entries(grants)
                                .map(([k, v]) => `${k}: ${v}`)
                                .join(' · ')}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => onRemoveSitePermission(origin)}
                            className="text-[11px] text-[var(--diynosk-muted)] hover:text-[#F87171]"
                          >
                            Revoke
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                  {store.sitePermissions.length === 0 ? (
                    <p className="py-4 text-xs text-[var(--diynosk-muted)]">
                      No persistent per-origin permissions saved yet.
                    </p>
                  ) : (
                    store.sitePermissions.map((rule) => (
                      <div key={rule.origin} className="space-y-2 py-3.5 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-medium">
                            {getDisplayHost(rule.origin)}
                          </span>
                          <button
                            type="button"
                            onClick={() => onRemoveSitePermission(rule.origin)}
                            className="text-[11px] text-[var(--diynosk-muted)] hover:text-[#F87171]"
                          >
                            Reset origin
                          </button>
                        </div>
                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                          {(
                            [
                              ['camera', 'Camera'],
                              ['microphone', 'Microphone'],
                              ['location', 'Location'],
                              ['notifications', 'Notifications'],
                              ['clipboard', 'Clipboard read'],
                              ['screen', 'Screen capture'],
                            ] as const
                          ).map(([perm, permLabel]) => (
                            <label key={perm} className="space-y-1">
                              <span className="block text-[10px] text-[var(--diynosk-muted)]">
                                {permLabel}
                              </span>
                              <SelectMenu
                                compact
                                ariaLabel={`${permLabel} permission for ${getDisplayHost(rule.origin)}`}
                                value={rule[perm] ?? 'deny'}
                                className="w-full"
                                menuWidthClass="min-w-[116px]"
                                options={[
                                  { value: 'deny', label: 'Deny' },
                                  { value: 'ask', label: 'Ask' },
                                  { value: 'allow', label: 'Allow' },
                                ]}
                                onChange={(next) =>
                                  onUpdateSitePermission({
                                    ...rule,
                                    [perm]: next as PermissionDecision,
                                  })
                                }
                              />
                            </label>
                          ))}
                        </div>
                      </div>
                    ))
                  )}
                </SettingsCard>
              </>
            )}

            {section === 'passwords' && (
              <PasswordVaultSection
                isDesktop={isDesktop}
                vaultStatus={vaultStatus}
                entries={vaultEntries}
                settings={settings}
                onUpdateSettings={onUpdateSettings}
                onSaveEntry={async (entry) => {
                  if (onSaveVaultEntry) await onSaveVaultEntry(entry);
                }}
                onDeleteEntry={async (id) => {
                  if (onDeleteVaultEntry) await onDeleteVaultEntry(id);
                }}
                onRevealPassword={async (id) => {
                  if (!onRevealVaultPassword) throw new Error('OS vault unavailable.');
                  return onRevealVaultPassword(id);
                }}
                onImportPasswordsCsv={async (rawCsv) => {
                  if (!onImportPasswordsCsv) throw new Error('OS vault unavailable.');
                  return onImportPasswordsCsv(rawCsv);
                }}
                onWipeVault={async () => {
                  if (onWipeVault) await onWipeVault();
                }}
                onCopyText={(text, label) => onCopyText?.(text, label)}
                googleEmail={googleUser?.email ?? null}
                googleSigningIn={googleSigningIn}
                onGoogleSignIn={onGoogleSignIn}
                onGoogleSignOut={onGoogleSignOut}
                onNavigate={(url) => {
                  onNavigate(url);
                  onClose();
                }}
              />
            )}

            {section === 'profiles' && (
              <>
                <div>
                  <h2 className="text-lg font-semibold">Profiles &amp; Proxy</h2>
                  <p className="mt-1 text-xs text-[var(--diynosk-muted)]">
                    Google account, browser identities, and proxy routing.
                  </p>
                </div>

                <SettingsCard
                  title="Google Account &amp; Gmail"
                  description={
                    googleUser
                      ? 'Connected with read-only Gmail access.'
                      : 'Sign in to show your account and unread Gmail inbox.'
                  }
                >
                  {!googleUser ? (
                    <div className="space-y-3 py-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="text-xs text-[var(--diynosk-muted)]">
                          Not signed in. No account data is stored locally.
                        </div>
                        {onGoogleSignIn && (
                          <GoogleSignInButton
                            disabled={googleSigningIn}
                            label={googleSigningIn ? 'Signing in…' : 'Sign in with Google'}
                            onClick={onGoogleSignIn}
                          />
                        )}
                      </div>
                      {gmailError && (
                        <div
                          role="alert"
                          className="flex items-start justify-between gap-3 rounded-lg border border-[#F87171]/35 bg-[#F87171]/10 px-3 py-2 text-xs text-[#F87171]"
                        >
                          <span className="min-w-0 leading-relaxed">{gmailError}</span>
                          {onGoogleSignIn && (
                            <button
                              type="button"
                              disabled={googleSigningIn}
                              onClick={onGoogleSignIn}
                              className="shrink-0 font-medium underline disabled:opacity-50"
                            >
                              Retry
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-3 py-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-3">
                          <div
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold text-white"
                            style={{ backgroundColor: settings.accentColor }}
                          >
                            {(googleUser.displayName || googleUser.email || 'G')
                              .charAt(0)
                              .toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <div className="truncate text-xs font-semibold">
                              {googleUser.displayName || 'Google Account'}
                            </div>
                            <div className="truncate text-[11px] text-[var(--diynosk-muted)]">
                              {googleUser.email}
                            </div>
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onRefreshGmail?.()}
                            disabled={gmailLoading}
                            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--diynosk-border)] px-2.5 text-[11px] font-medium hover:bg-[var(--diynosk-hover)] disabled:opacity-50"
                          >
                            <RefreshCw className={`h-3 w-3 ${gmailLoading ? 'animate-spin' : ''}`} />
                            Refresh
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onNavigate('https://mail.google.com/');
                            }}
                            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--diynosk-border)] px-2.5 text-[11px] font-medium hover:bg-[var(--diynosk-hover)]"
                          >
                            <Mail className="h-3 w-3" />
                            Open Gmail
                          </button>
                          <button
                            type="button"
                            onClick={() => onGoogleSignOut?.()}
                            className="h-8 rounded-lg border border-[var(--diynosk-border)] px-2.5 text-[11px] text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
                          >
                            Sign out
                          </button>
                        </div>
                      </div>

                      {gmailError && (
                        <div className="flex items-center justify-between gap-2 rounded-lg border border-[#F87171]/35 bg-[#F87171]/10 px-3 py-2 text-xs text-[#F87171]">
                          <span>{gmailError}</span>
                          {onGoogleSignIn && (
                            <button
                              type="button"
                              onClick={onGoogleSignIn}
                              className="shrink-0 font-medium underline"
                            >
                              Sign in again
                            </button>
                          )}
                        </div>
                      )}

                      {gmailLoading && !gmailSnapshot && (
                        <div className="space-y-2 pt-1">
                          {[0, 1, 2].map((i) => (
                            <div
                              key={i}
                              className="h-10 animate-pulse rounded-lg bg-[var(--diynosk-omnibox)]"
                            />
                          ))}
                        </div>
                      )}

                      {gmailSnapshot && (
                        <div className="rounded-lg border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)]">
                          <div className="flex items-center justify-between border-b border-[var(--diynosk-border)] px-3 py-2 text-[11px]">
                            <span className="font-medium">Recent inbox</span>
                            <span className="font-mono-tabular text-[var(--diynosk-muted)]">
                              {gmailSnapshot.unreadCount} unread · {gmailSnapshot.messagesTotal} total
                            </span>
                          </div>
                          {gmailSnapshot.messages.length === 0 ? (
                            <div className="px-3 py-4 text-center text-xs text-[var(--diynosk-muted)]">
                              Inbox is empty.
                            </div>
                          ) : (
                            <div className="divide-y divide-[var(--diynosk-border)]">
                              {gmailSnapshot.messages.map((msg) => (
                                <button
                                  key={msg.id}
                                  type="button"
                                  onClick={() => {
                                    onClose();
                                    onNavigate(`https://mail.google.com/mail/u/0/#inbox/${msg.id}`);
                                  }}
                                  className="flex w-full items-start justify-between gap-3 px-3 py-2.5 text-left hover:bg-[var(--diynosk-hover)]"
                                >
                                  <div className="min-w-0 flex-1">
                                    <div className="flex items-center gap-1.5">
                                      {msg.unread && (
                                        <span
                                          className="h-1.5 w-1.5 shrink-0 rounded-full"
                                          style={{ backgroundColor: settings.accentColor }}
                                        />
                                      )}
                                      <span
                                        className={`truncate text-xs ${
                                          msg.unread ? 'font-semibold' : 'font-medium text-[var(--diynosk-text)]/85'
                                        }`}
                                      >
                                        {msg.subject}
                                      </span>
                                    </div>
                                    <div className="mt-0.5 truncate text-[11px] text-[var(--diynosk-muted)]">
                                      {msg.from}
                                    </div>
                                  </div>
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </SettingsCard>

                <SettingsCard title="Browser Profiles">
                  {allProfiles.map((prof) => {
                    const active = settings.activeProfile === prof.id;
                    const isCustom = customProfiles.some((c) => c.id === prof.id);
                    return (
                      <SettingRow
                        key={prof.id}
                        label={`${prof.label} (${prof.platformHint})`}
                        description={`${prof.note} · seed #${prof.fingerprintSeed}`}
                      >
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateSettings({
                                activeProfile: prof.id,
                                fingerprintProtection: prof.fingerprintMode,
                              })
                            }
                            className={`rounded-lg border px-3 py-1 text-xs font-medium ${
                              active
                                ? 'border-[var(--diynosk-accent)] bg-[var(--diynosk-hover)]'
                                : 'border-[var(--diynosk-border)] text-[var(--diynosk-muted)] hover:text-[var(--diynosk-text)]'
                            }`}
                          >
                            {active ? 'Active' : 'Use'}
                          </button>
                          {isCustom && (
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateSettings({
                                  customProfiles: customProfiles.filter(
                                    (c) => c.id !== prof.id
                                  ),
                                  activeProfile:
                                    settings.activeProfile === prof.id
                                      ? 'Default'
                                      : settings.activeProfile,
                                })
                              }
                              aria-label={`Delete profile ${prof.label}`}
                              className="text-[var(--diynosk-muted)] hover:text-[#F87171]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </SettingRow>
                    );
                  })}

                  <form
                    onSubmit={handleCreateProfile}
                    className="flex flex-wrap items-center gap-2 py-4"
                  >
                    <input
                      type="text"
                      value={profileName}
                      onChange={(e) => setProfileName(e.target.value)}
                      placeholder="New profile name"
                      className="h-9 min-w-[160px] flex-1 rounded-lg border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] px-3 text-xs focus:outline-none"
                    />
                    <SelectMenu
                      ariaLabel="New profile fingerprint mode"
                      value={profileMode}
                      menuWidthClass="min-w-[128px]"
                      options={[
                        { value: 'standard', label: 'Standard' },
                        { value: 'strict', label: 'Strict' },
                        { value: 'off', label: 'Off' },
                      ]}
                      onChange={(next) => setProfileMode(next as FingerprintMode)}
                    />
                    <SelectMenu
                      ariaLabel="New profile platform hint"
                      value={profilePlatform}
                      menuWidthClass="min-w-[128px]"
                      options={[
                        { value: 'Windows', label: 'Windows' },
                        { value: 'macOS', label: 'macOS' },
                        { value: 'Linux', label: 'Linux' },
                      ]}
                      onChange={(next) =>
                        setProfilePlatform(next as 'Windows' | 'macOS' | 'Linux')
                      }
                    />
                    <button
                      type="submit"
                      className="h-9 rounded-lg px-3.5 text-xs font-medium text-white"
                      style={{ backgroundColor: settings.accentColor }}
                    >
                      Create
                    </button>
                  </form>
                </SettingsCard>

                <SettingsCard title="Network Proxy">
                  <SettingRow label="Proxy mode">
                    <SelectMenu
                      ariaLabel="Proxy mode"
                      value={proxyConfig.mode}
                      menuWidthClass="min-w-[160px]"
                      options={[
                        { value: 'direct', label: 'Direct' },
                        { value: 'system', label: 'System proxy' },
                        { value: 'http', label: 'HTTP proxy' },
                        { value: 'socks5', label: 'SOCKS5 proxy' },
                      ]}
                      onChange={(next) =>
                        onUpdateSettings({
                          proxyConfig: {
                            ...proxyConfig,
                            mode: next as ProxyMode,
                          },
                        })
                      }
                    />
                  </SettingRow>

                  {(proxyConfig.mode === 'http' || proxyConfig.mode === 'socks5') && (
                    <div className="space-y-3 py-4">
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={proxyConfig.host}
                          onChange={(e) =>
                            onUpdateSettings({
                              proxyConfig: { ...proxyConfig, host: e.target.value },
                            })
                          }
                          placeholder="proxy.example.com"
                          className="h-9 min-w-0 flex-1 rounded-lg border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] px-3 font-mono text-xs focus:outline-none"
                        />
                        <input
                          type="number"
                          min={1}
                          max={65535}
                          value={proxyConfig.port}
                          onChange={(e) =>
                            onUpdateSettings({
                              proxyConfig: {
                                ...proxyConfig,
                                port: Number(e.target.value) || 8080,
                              },
                            })
                          }
                          className="font-mono-tabular h-9 w-24 rounded-lg border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] px-3 text-xs focus:outline-none"
                        />
                      </div>
                      <label className="flex cursor-pointer items-center justify-between text-xs">
                        <span>Fail-closed (block traffic if proxy is unreachable)</span>
                        <input
                          type="checkbox"
                          checked={proxyConfig.failClosed}
                          onChange={(e) =>
                            onUpdateSettings({
                              proxyConfig: {
                                ...proxyConfig,
                                failClosed: e.target.checked,
                              },
                            })
                          }
                          className="h-4 w-4 accent-[var(--diynosk-accent)]"
                        />
                      </label>
                      <p className="text-[11px] text-[var(--diynosk-muted)]">
                        Proxy credentials are never stored in browser storage; configure desktop authentication via your OS keychain.
                      </p>
                    </div>
                  )}
                </SettingsCard>
              </>
            )}

            {section === 'performance' && (() => {
              const keepActive = settings.memorySaverKeepActiveHosts ?? [];
              const handleAddKeepActive = (event: FormEvent<HTMLFormElement>) => {
                event.preventDefault();
                const host = normalizeHost(keepActiveInput);
                if (!host || !host.includes('.')) return;
                if (!keepActive.includes(host)) {
                  onUpdateSettings({
                    memorySaverKeepActiveHosts: [...keepActive, host],
                  });
                }
                setKeepActiveInput('');
              };

              return (
                <>
                  <div>
                    <h2 className="text-lg font-semibold">Performance</h2>
                    <p className="mt-1 text-xs text-[var(--diynosk-muted)]">
                      Manage RAM usage, sleeping tab exceptions, and page preloading.
                    </p>
                  </div>

                  <SettingsCard title="Memory">
                    <SettingRow
                      label="Memory Saver"
                      description="Frees up memory from inactive background tabs so active tabs stay responsive."
                    >
                      <ToggleSwitch
                        checked={settings.memorySaverEnabled !== false}
                        label="Memory Saver"
                        accentColor={settings.accentColor}
                        onChange={(memorySaverEnabled) =>
                          onUpdateSettings({ memorySaverEnabled })
                        }
                      />
                    </SettingRow>

                    <SettingRow
                      label="Auto-sleep idle tabs after"
                      description="Automatically hibernates non-pinned background tabs using WebView2 low memory mode."
                    >
                      <SelectMenu
                        mono
                        ariaLabel="Idle tab sleep timeout"
                        value={String(settings.memorySaverIdleMinutes ?? 15)}
                        menuWidthClass="min-w-[144px]"
                        options={[
                          { value: '5', label: '5 minutes' },
                          { value: '15', label: '15 minutes' },
                          { value: '30', label: '30 minutes' },
                          { value: '60', label: '60 minutes' },
                        ]}
                        onChange={(next) =>
                          onUpdateSettings({ memorySaverIdleMinutes: Number(next) })
                        }
                      />
                    </SettingRow>

                    <div className="space-y-3 py-4">
                      <div>
                        <div className="text-xs font-medium text-[var(--diynosk-text)]">
                          Always keep these sites active
                        </div>
                        <p className="mt-0.5 text-[11px] text-[var(--diynosk-muted)]">
                          Tabs matching these hosts will be skipped when sleeping inactive tabs.
                        </p>
                      </div>

                      <form onSubmit={handleAddKeepActive} className="flex gap-2">
                        <input
                          type="text"
                          value={keepActiveInput}
                          onChange={(e) => setKeepActiveInput(e.target.value)}
                          placeholder="mail.example.com or docs.rs"
                          aria-label="Add site to always keep active"
                          className="h-9 min-w-0 flex-1 rounded-lg border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] px-3 font-mono text-xs placeholder:font-sans placeholder:text-[var(--diynosk-muted)] focus:border-[var(--diynosk-accent)] focus:outline-none"
                        />
                        <button
                          type="submit"
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-xs font-medium text-white whitespace-nowrap"
                          style={{ backgroundColor: settings.accentColor }}
                        >
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                          Add
                        </button>
                      </form>

                      {keepActive.length === 0 ? (
                        <p className="text-xs text-[var(--diynosk-muted)]">
                          No sites excluded from tab sleep yet.
                        </p>
                      ) : (
                        <div className="space-y-1.5">
                          {keepActive.map((host) => (
                            <div
                              key={host}
                              className="flex items-center justify-between rounded-lg border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] px-3 py-2 text-xs"
                            >
                              <span className="truncate font-mono">{host}</span>
                              <button
                                type="button"
                                onClick={() =>
                                  onUpdateSettings({
                                    memorySaverKeepActiveHosts: keepActive.filter(
                                      (h) => h !== host
                                    ),
                                  })
                                }
                                aria-label={`Remove ${host} from always active`}
                                className="text-[var(--diynosk-muted)] hover:text-[#F87171]"
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </SettingsCard>

                  <SettingsCard title="Speed">
                    <SettingRow
                      label="Preload pages"
                      description="Prepares frequently visited links to load faster during navigation."
                    >
                      <ToggleSwitch
                        checked={settings.preloadPages !== false}
                        label="Preload pages"
                        accentColor={settings.accentColor}
                        onChange={(preloadPages) => onUpdateSettings({ preloadPages })}
                      />
                    </SettingRow>
                  </SettingsCard>
                </>
              );
            })()}

            {section === 'downloads' && (
              <>
                <div>
                  <h2 className="text-lg font-semibold">Downloads</h2>
                  <p className="mt-1 text-xs text-[var(--diynosk-muted)]">
                    Configure download behavior, prompts, and toolbar visibility.
                  </p>
                </div>

                <SettingsCard title="Download Preferences">
                  <SettingRow
                    label="Location"
                    description="Default folder used for browser downloads and page exports."
                  >
                    <input
                      type="text"
                      value={settings.downloadLocationLabel ?? 'Downloads'}
                      onChange={(e) =>
                        onUpdateSettings({ downloadLocationLabel: e.target.value })
                      }
                      aria-label="Default download folder name"
                      className="h-9 w-52 rounded-lg border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] px-3 font-mono text-xs focus:border-[var(--diynosk-accent)] focus:outline-none"
                    />
                  </SettingRow>

                  <SettingRow
                    label="Ask where to save each file before downloading"
                    description="Show a destination confirmation dialog before starting desktop downloads."
                  >
                    <ToggleSwitch
                      checked={Boolean(settings.downloadAskWhereToSave)}
                      label="Ask where to save each file"
                      accentColor={settings.accentColor}
                      onChange={(downloadAskWhereToSave) =>
                        onUpdateSettings({ downloadAskWhereToSave })
                      }
                    />
                  </SettingRow>

                  <SettingRow
                    label="Show downloads bubble when download starts"
                    description="Highlights progress cleanly from the toolbar download ring."
                  >
                    <ToggleSwitch
                      checked={settings.downloadShowBubble !== false}
                      label="Show downloads bubble when download starts"
                      accentColor={settings.accentColor}
                      onChange={(downloadShowBubble) =>
                        onUpdateSettings({ downloadShowBubble })
                      }
                    />
                  </SettingRow>

                  <SettingRow
                    label="Clear finished downloads on exit"
                    description="Keeps your download history clean when starting a new session."
                  >
                    <ToggleSwitch
                      checked={Boolean(settings.downloadClearOnExit)}
                      label="Clear finished downloads on exit"
                      accentColor={settings.accentColor}
                      onChange={(downloadClearOnExit) =>
                        onUpdateSettings({ downloadClearOnExit })
                      }
                    />
                  </SettingRow>

                  {onOpenDownloads && (
                    <SettingRow
                      label="Download Manager"
                      description="Track active transfers, speeds, pause/resume controls, and history."
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenDownloads();
                        }}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--diynosk-border)] px-3 text-xs font-medium hover:bg-[var(--diynosk-hover)]"
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        Open Downloads
                        <kbd className="ml-0.5 rounded bg-[var(--diynosk-hover)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--diynosk-muted)]">
                          Ctrl+J
                        </kbd>
                      </button>
                    </SettingRow>
                  )}
                </SettingsCard>
              </>
            )}

            {section === 'accessibility' && (
              <>
                <div>
                  <h2 className="text-lg font-semibold">Accessibility &amp; Language</h2>
                  <p className="mt-1 text-xs text-[var(--diynosk-muted)]">
                    Tune typography scale, default zoom, language, and motion comfort.
                  </p>
                </div>

                <SettingsCard title="Display & Reading">
                  <SettingRow label="Font size" description="Recommended: Medium">
                    <SelectMenu
                      ariaLabel="Default font size"
                      value={settings.fontSizePreset ?? 'medium'}
                      menuWidthClass="min-w-[188px]"
                      options={[
                        { value: 'small', label: 'Small' },
                        { value: 'medium', label: 'Medium (Recommended)' },
                        { value: 'large', label: 'Large' },
                        { value: 'x-large', label: 'Very large' },
                      ]}
                      onChange={(next) =>
                        onUpdateSettings({
                          fontSizePreset: next as BrowserFontSize,
                        })
                      }
                    />
                  </SettingRow>

                  <SettingRow label="Default page zoom">
                    <SelectMenu
                      mono
                      ariaLabel="Default page zoom"
                      value={String(settings.defaultZoomPercent ?? 100)}
                      menuWidthClass="min-w-[120px]"
                      options={[75, 80, 90, 100, 110, 125, 150].map((pct) => ({
                        value: String(pct),
                        label: `${pct}%`,
                      }))}
                      onChange={(next) =>
                        onUpdateSettings({ defaultZoomPercent: Number(next) })
                      }
                    />
                  </SettingRow>

                  <SettingRow
                    label="Reduce animations"
                    description="Minimizes motion and transitions across the Dwok interface."
                  >
                    <ToggleSwitch
                      checked={Boolean(settings.reduceMotion)}
                      label="Reduce animations"
                      accentColor={settings.accentColor}
                      onChange={(reduceMotion) => onUpdateSettings({ reduceMotion })}
                    />
                  </SettingRow>
                </SettingsCard>

                <SettingsCard title="Language & Input">
                  <SettingRow label="Preferred language">
                    <SelectMenu
                      ariaLabel="Preferred browser language"
                      value={settings.preferredLanguage ?? 'en-US'}
                      menuWidthClass="min-w-[196px]"
                      options={[
                        { value: 'en-US', label: 'English (United States)' },
                        { value: 'en-GB', label: 'English (United Kingdom)' },
                        { value: 'fr', label: 'Français' },
                        { value: 'de', label: 'Deutsch' },
                        { value: 'es', label: 'Español' },
                        { value: 'ar', label: 'العربية' },
                        { value: 'ja', label: '日本語' },
                      ]}
                      onChange={(next) =>
                        onUpdateSettings({ preferredLanguage: next })
                      }
                    />
                  </SettingRow>

                  <SettingRow
                    label="Check spelling while typing"
                    description="Highlights misspelled words in text fields using your OS dictionary."
                  >
                    <ToggleSwitch
                      checked={settings.spellCheckEnabled !== false}
                      label="Check spelling while typing"
                      accentColor={settings.accentColor}
                      onChange={(spellCheckEnabled) =>
                        onUpdateSettings({ spellCheckEnabled })
                      }
                    />
                  </SettingRow>
                </SettingsCard>
              </>
            )}

            {section === 'shortcuts' && (
              <ShortcutsSettingsSection
                settings={settings}
                onUpdateSettings={onUpdateSettings}
              />
            )}

            {section === 'about' && (
              <>
                <div>
                  <h2 className="text-lg font-semibold">About &amp; Storage</h2>
                  <p className="mt-1 text-xs text-[var(--diynosk-muted)]">
                    Version details, signed updates, local storage footprint, and factory reset.
                  </p>
                </div>

                <SettingsCard title="Dwok Browser">
                  <SettingRow label="Current version">
                    <span className="font-mono-tabular text-xs font-semibold">v{version}</span>
                  </SettingRow>
                  <SettingRow label="Local storage usage">
                    <span className="font-mono-tabular text-xs text-[var(--diynosk-muted)]">
                      {formatByteSize(storageUsageBytes)}
                    </span>
                  </SettingRow>
                  <SettingRow label="Updates" description={updateState.message || 'Verify Ed25519 signed desktop releases.'}>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={onCheckUpdates}
                        disabled={
                          updateState.status === 'checking' ||
                          updateState.status === 'installing'
                        }
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--diynosk-border)] px-3 text-xs font-medium hover:bg-[var(--diynosk-hover)] disabled:opacity-50"
                      >
                        {updateState.status === 'up-to-date' ? (
                          <CheckCircle2 className="h-3.5 w-3.5 text-[#10B981]" />
                        ) : (
                          <RefreshCw
                            className={`h-3.5 w-3.5 ${
                              updateState.status === 'checking' ? 'animate-spin' : ''
                            }`}
                          />
                        )}
                        Check for updates
                      </button>
                      {updateState.status === 'available' && (
                        <button
                          type="button"
                          onClick={onInstallUpdate}
                          className="inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-medium text-white"
                          style={{ backgroundColor: settings.accentColor }}
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          Install
                        </button>
                      )}
                    </div>
                  </SettingRow>
                  {onOpenShortcuts && (
                    <SettingRow
                      label="Keyboard shortcuts"
                      description="View and use quick navigation, tab, and privacy shortcuts."
                    >
                      <button
                        type="button"
                        onClick={onOpenShortcuts}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--diynosk-border)] px-3 text-xs font-medium hover:bg-[var(--diynosk-hover)]"
                      >
                        View shortcuts
                      </button>
                    </SettingRow>
                  )}
                </SettingsCard>

                {(onExportSettingsBackup || onImportSettingsBackup) && (
                  <SettingsCard title="Backup & Restore">
                    <SettingRow
                      label="Settings backup (.json)"
                      description="Exports preferences, bookmarks, and pinned shortcuts without passwords or account tokens."
                    >
                      <div className="flex items-center gap-2">
                        {onExportSettingsBackup && (
                          <button
                            type="button"
                            onClick={onExportSettingsBackup}
                            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--diynosk-border)] px-3 text-xs font-medium hover:bg-[var(--diynosk-hover)]"
                          >
                            <Download className="h-3.5 w-3.5" aria-hidden="true" />
                            Export backup
                          </button>
                        )}
                        {onImportSettingsBackup && (
                          <>
                            <input
                              ref={backupFileInputRef}
                              type="file"
                              accept=".json,application/json"
                              className="hidden"
                              onChange={(event) => {
                                const file = event.target.files?.[0];
                                if (!file) return;
                                const reader = new FileReader();
                                reader.onload = () => {
                                  if (typeof reader.result === 'string') {
                                    onImportSettingsBackup(reader.result, file.name);
                                  }
                                };
                                reader.readAsText(file);
                                event.target.value = '';
                              }}
                            />
                            <button
                              type="button"
                              onClick={() => backupFileInputRef.current?.click()}
                              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--diynosk-border)] px-3 text-xs font-medium hover:bg-[var(--diynosk-hover)]"
                            >
                              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                              Import backup
                            </button>
                          </>
                        )}
                      </div>
                    </SettingRow>
                  </SettingsCard>
                )}

                <SettingsCard title="Reset">
                  <SettingRow
                    label="Reset browser to defaults"
                    description="Clears saved bookmarks, shortcuts, custom rules, and preferences back to clean defaults."
                  >
                    {!confirmReset ? (
                      <button
                        type="button"
                        onClick={() => setConfirmReset(true)}
                        className="h-8 rounded-lg border border-[#F87171]/40 px-3 text-xs font-medium text-[#F87171] hover:bg-[#F87171]/10"
                      >
                        Reset defaults…
                      </button>
                    ) : (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setConfirmReset(false)}
                          className="h-8 rounded-lg border border-[var(--diynosk-border)] px-2.5 text-xs"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmReset(false);
                            onResetBrowser();
                          }}
                          className="h-8 rounded-lg bg-[#DC2626] px-3 text-xs font-medium text-white hover:bg-[#B91C1C]"
                        >
                          Confirm reset
                        </button>
                      </div>
                    )}
                  </SettingRow>
                </SettingsCard>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
