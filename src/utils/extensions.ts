import { BrowserExtensionItem, BrowserTheme } from '../types/browser';

export interface ThemeSwatchMeta {
  id: BrowserTheme;
  label: string;
  description: string;
  frame: string;
  toolbar: string;
  canvas: string;
  accent: string;
  gradient: string;
}

export const THEME_SWATCHES: ThemeSwatchMeta[] = [
  {
    id: 'diynosk-crimson',
    label: 'Diynosk Crimson',
    description: 'Obsidian & crimson',
    frame: '#050507',
    toolbar: '#13131A',
    canvas: '#09090D',
    accent: '#C81E45',
    gradient: 'linear-gradient(135deg, #C22248 0%, #831431 54%, #4B0D1E 100%)',
  },
  {
    id: 'chrome-dark',
    label: 'Chrome Dark',
    description: 'Warm slate dark',
    frame: '#14161A',
    toolbar: '#2B2E34',
    canvas: '#1E2024',
    accent: '#D9531E',
    gradient: 'linear-gradient(135deg, #E05B24 0%, #A63712 100%)',
  },
  {
    id: 'obsidian',
    label: 'Obsidian',
    description: 'Midnight graphite',
    frame: '#07080C',
    toolbar: '#161923',
    canvas: '#0C0E14',
    accent: '#7C3AED',
    gradient: 'linear-gradient(135deg, #7C3AED 0%, #4C1D95 100%)',
  },
  {
    id: 'pure-black',
    label: 'Pure Black',
    description: 'OLED true black',
    frame: '#000000',
    toolbar: '#0B0B0F',
    canvas: '#000000',
    accent: '#C81E45',
    gradient: 'linear-gradient(135deg, #C22248 0%, #6F1129 100%)',
  },
  {
    id: 'light',
    label: 'Light',
    description: 'Clean daylight',
    frame: '#E3E5EA',
    toolbar: '#FFFFFF',
    canvas: '#FBFBFC',
    accent: '#B81D42',
    gradient: 'linear-gradient(135deg, #C22248 0%, #7D132E 100%)',
  },
];

export const BUILTIN_EXTENSIONS: BrowserExtensionItem[] = [
  {
    id: 'ext-dark-reader',
    name: 'Dark Reader Lite',
    version: '1.4.2',
    description: 'Softens bright pages in Light theme preview and boosts reading contrast.',
    manifestVersion: 3,
    enabled: false,
    pinned: true,
    source: 'builtin',
    permissions: ['activeTab', 'scripting'],
    hostPermissions: ['<all_urls>'],
    accent: '#C81E45',
    effectKey: 'dark-reader',
  },
  {
    id: 'ext-cookie-reject',
    name: 'Cookie Auto-Reject',
    version: '2.1.0',
    description: 'Enables the Cookie & Annoyance filter list automatically inside Shields.',
    manifestVersion: 3,
    enabled: true,
    pinned: true,
    source: 'builtin',
    permissions: ['declarativeNetRequest'],
    hostPermissions: ['*://*/*'],
    accent: '#10B981',
    effectKey: 'cookie-reject',
  },
  {
    id: 'ext-clean-reader',
    name: 'Clean Reader Auto',
    version: '1.2.0',
    description: 'Highlights distraction-free reading actions and typography controls on articles.',
    manifestVersion: 3,
    enabled: false,
    pinned: false,
    source: 'builtin',
    permissions: ['activeTab'],
    hostPermissions: ['https://*/*'],
    accent: '#3B82F6',
    effectKey: 'clean-reader',
  },
  {
    id: 'ext-json-view',
    name: 'JSON Formatter',
    version: '0.9.5',
    description: 'Marks structured API responses and docs previews with clean monospace blocks.',
    manifestVersion: 3,
    enabled: true,
    pinned: false,
    source: 'builtin',
    permissions: ['clipboardWrite'],
    hostPermissions: ['https://*/*'],
    accent: '#F59E0B',
    effectKey: 'json-view',
  },
];

const HIGH_RISK_PERMISSIONS = new Set([
  '<all_urls>',
  'cookies',
  'history',
  'management',
  'proxy',
  'webRequest',
  'webRequestBlocking',
  'debugger',
  'clipboardRead',
  'nativeMessaging',
  'tabs',
]);

const UNPACKED_ACCENTS = ['#C81E45', '#9D174D', '#3B82F6', '#10B981', '#8B5CF6', '#F59E0B'];

export interface ManifestParseResult {
  extension: BrowserExtensionItem | null;
  error: string | null;
}

function sanitizeText(value: unknown, fallback: string, maxLen: number): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.replace(/[\r\n\t]+/g, ' ').trim();
  return trimmed ? trimmed.slice(0, maxLen) : fallback;
}

function sanitizeStringArray(value: unknown, maxItems = 24): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((entry): entry is string => typeof entry === 'string')
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0 && entry.length <= 120)
    .slice(0, maxItems);
}

/**
 * Strictly parses and validates a Chromium MV2/MV3 `manifest.json` file.
 * Never evaluates uploaded JavaScript; returns safe display metadata only.
 */
export function parseExtensionManifest(
  rawJson: string,
  installPath?: string
): ManifestParseResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return {
      extension: null,
      error: 'Invalid JSON in manifest.json. Check syntax and try again.',
    };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {
      extension: null,
      error: 'manifest.json must be a JSON object.',
    };
  }

  const manifest = parsed as Record<string, unknown>;
  const mv = manifest.manifest_version;
  if (mv !== 2 && mv !== 3) {
    return {
      extension: null,
      error: 'Unsupported manifest_version. Expected 2 or 3.',
    };
  }

  const name = sanitizeText(manifest.name, '', 80);
  if (!name) {
    return {
      extension: null,
      error: 'manifest.json is missing a valid "name" field.',
    };
  }

  const version = sanitizeText(manifest.version, '', 32);
  if (!version) {
    return {
      extension: null,
      error: 'manifest.json is missing a valid "version" field.',
    };
  }

  const description = sanitizeText(
    manifest.description,
    'Unpacked Chromium extension loaded locally.',
    220
  );

  const rawPerms = sanitizeStringArray(manifest.permissions);
  const rawHosts = sanitizeStringArray(manifest.host_permissions);

  // MV2 stores match patterns inside `permissions`
  const permissions =
    mv === 2
      ? rawPerms.filter((p) => !p.includes('://') && p !== '<all_urls>')
      : rawPerms;
  const hostPermissions =
    mv === 2
      ? [
          ...rawHosts,
          ...rawPerms.filter((p) => p.includes('://') || p === '<all_urls>'),
        ]
      : rawHosts;

  const slug =
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 32) || 'extension';

  const colorIndex = Math.abs(
    Array.from(name).reduce((acc, ch) => acc + ch.charCodeAt(0), 0)
  ) % UNPACKED_ACCENTS.length;

  return {
    extension: {
      id: `ext-unpacked-${slug}-${Date.now().toString(36)}`,
      name,
      version,
      description,
      manifestVersion: mv,
      enabled: true,
      pinned: true,
      source: 'unpacked',
      permissions,
      hostPermissions,
      installPath: installPath?.trim() || undefined,
      accent: UNPACKED_ACCENTS[colorIndex],
    },
    error: null,
  };
}

export function hasElevatedPermissions(ext: BrowserExtensionItem): boolean {
  const all = [...ext.permissions, ...ext.hostPermissions];
  return all.some((perm) => HIGH_RISK_PERMISSIONS.has(perm) || perm === '*://*/*');
}

export function toggleExtensionById(
  extensions: BrowserExtensionItem[],
  id: string
): BrowserExtensionItem[] {
  return extensions.map((ext) =>
    ext.id === id ? { ...ext, enabled: !ext.enabled } : ext
  );
}

export function toggleExtensionPinById(
  extensions: BrowserExtensionItem[],
  id: string
): BrowserExtensionItem[] {
  return extensions.map((ext) =>
    ext.id === id ? { ...ext, pinned: !ext.pinned } : ext
  );
}

export function removeExtensionById(
  extensions: BrowserExtensionItem[],
  id: string
): BrowserExtensionItem[] {
  return extensions.filter((ext) => ext.id !== id || ext.source === 'builtin');
}

export function isExtensionEffectActive(
  extensions: BrowserExtensionItem[] | undefined,
  effectKey: NonNullable<BrowserExtensionItem['effectKey']>
): boolean {
  if (!extensions || extensions.length === 0) return false;
  return extensions.some((ext) => ext.effectKey === effectKey && ext.enabled);
}
