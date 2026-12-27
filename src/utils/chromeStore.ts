import { BrowserExtensionItem } from '../types/browser';

export const CHROME_WEB_STORE_ID_REGEX = /^[a-p]{32}$/;
export const DEFAULT_CHROME_PROD_VERSION = '131.0.0.0';

export interface FeaturedChromeExtension {
  storeId: string;
  name: string;
  version: string;
  category: string;
  description: string;
  permissions: string[];
  hostPermissions: string[];
  estimatedBytes: number;
  accent: string;
}

/**
 * Curated popular Chrome Web Store extensions using verified store IDs.
 */
export const CHROME_STORE_FEATURED: FeaturedChromeExtension[] = [
  {
    storeId: 'ddkjiahejlhfcafbddmgiahcphecmpfh',
    name: 'uBlock Origin Lite',
    version: '2024.12',
    category: 'Privacy',
    description: 'MV3 content blocker with minimal permissions.',
    permissions: ['declarativeNetRequest', 'storage'],
    hostPermissions: ['<all_urls>'],
    estimatedBytes: 4_820_000,
    accent: '#9D174D',
  },
  {
    storeId: 'pkehgijcmpdhfbdbbnkijodmdjhbjlgp',
    name: 'Privacy Badger',
    version: '2024.11',
    category: 'Privacy',
    description: 'Learns and blocks third-party trackers automatically.',
    permissions: ['alarms', 'storage', 'tabs', 'declarativeNetRequest'],
    hostPermissions: ['<all_urls>'],
    estimatedBytes: 2_210_000,
    accent: '#EA580C',
  },
  {
    storeId: 'eimadpbcbfnmbkopoojfekhnkhdbieeh',
    name: 'Dark Reader',
    version: '4.9.96',
    category: 'Appearance',
    description: 'Dark theme overlay for sites with brightness controls.',
    permissions: ['alarms', 'fontSettings', 'storage', 'tabs'],
    hostPermissions: ['<all_urls>'],
    estimatedBytes: 1_940_000,
    accent: '#C81E45',
  },
  {
    storeId: 'clngdbkpkpeebahjckkjfobafhncgmne',
    name: 'Stylus',
    version: '2.2.0',
    category: 'Appearance',
    description: 'Custom CSS userstyles manager for individual sites.',
    permissions: ['alarms', 'storage', 'tabs', 'contextMenus'],
    hostPermissions: ['<all_urls>'],
    estimatedBytes: 1_620_000,
    accent: '#0D9488',
  },
  {
    storeId: 'nngceckbapebfimnlniiiahkandclblb',
    name: 'Bitwarden',
    version: '2024.11',
    category: 'Security',
    description: 'Open-source password vault and form autofill.',
    permissions: ['activeTab', 'clipboardWrite', 'contextMenus', 'storage'],
    hostPermissions: ['<all_urls>'],
    estimatedBytes: 11_400_000,
    accent: '#2563EB',
  },
  {
    storeId: 'mnjggcdmjocbbbhaepdhchncahnbgone',
    name: 'SponsorBlock',
    version: '5.9.5',
    category: 'Video',
    description: 'Skips sponsored segments and intros on YouTube.',
    permissions: ['storage', 'scripting'],
    hostPermissions: ['https://*.youtube.com/*'],
    estimatedBytes: 3_150_000,
    accent: '#DC2626',
  },
  {
    storeId: 'fmkadmapgofadopljbjfkapdkoienihi',
    name: 'React Developer Tools',
    version: '6.0.1',
    category: 'Developer',
    description: 'Inspect React component trees, props, and hooks.',
    permissions: ['scripting', 'storage'],
    hostPermissions: ['<all_urls>'],
    estimatedBytes: 2_680_000,
    accent: '#0891B2',
  },
];

/**
 * Extracts a 32-character Chrome Web Store extension ID from either:
 * - Raw ID (`ddkjiahejlhfcafbddmgiahcphecmpfh`)
 * - New Chrome Web Store URL (`https://chromewebstore.google.com/detail/<slug>/<id>`)
 * - Legacy Chrome Web Store URL (`https://chrome.google.com/webstore/detail/<slug>/<id>`)
 */
export function extractChromeExtensionId(rawInput: string): string | null {
  const trimmed = rawInput.trim().toLowerCase();
  if (!trimmed) return null;

  if (CHROME_WEB_STORE_ID_REGEX.test(trimmed)) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.replace(/^www\./, '');
    if (host !== 'chromewebstore.google.com' && host !== 'chrome.google.com') {
      return null;
    }
    const segments = parsed.pathname.split('/').filter(Boolean);
    for (let i = segments.length - 1; i >= 0; i -= 1) {
      if (CHROME_WEB_STORE_ID_REGEX.test(segments[i])) {
        return segments[i];
      }
    }
    return null;
  } catch {
    return null;
  }
}

export function extractNameFromStoreUrl(rawInput: string): string | null {
  try {
    const parsed = new URL(rawInput.trim());
    const segments = parsed.pathname.split('/').filter(Boolean);
    const detailIdx = segments.indexOf('detail');
    if (detailIdx === -1 || detailIdx + 1 >= segments.length) return null;
    const slug = segments[detailIdx + 1];
    if (CHROME_WEB_STORE_ID_REGEX.test(slug.toLowerCase())) return null;
    const words = decodeURIComponent(slug)
      .split(/[-_\s]+/)
      .filter(Boolean)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1));
    return words.length > 0 ? words.join(' ').slice(0, 64) : null;
  } catch {
    return null;
  }
}

/**
 * Builds the official Google update2 CRX3 package download URL for an extension ID.
 */
export function buildCrxDownloadUrl(
  extensionId: string,
  prodVersion: string = DEFAULT_CHROME_PROD_VERSION
): string {
  const safeId = extractChromeExtensionId(extensionId);
  if (!safeId) {
    throw new Error('Invalid Chrome Web Store extension ID');
  }
  const encodedX = encodeURIComponent(`id=${safeId}&installsource=ondemand&uc`);
  return `https://clients2.google.com/service/update2/crx?response=redirect&prodversion=${encodeURIComponent(prodVersion)}&acceptformat=crx2,crx3&x=${encodedX}`;
}

export function buildChromeStoreUrl(extensionId: string): string {
  const safeId = extractChromeExtensionId(extensionId);
  if (!safeId) return 'https://chromewebstore.google.com/';
  return `https://chromewebstore.google.com/detail/${safeId}`;
}

export interface CrxHeaderValidation {
  valid: boolean;
  format: 'crx2' | 'crx3' | 'zip' | 'unknown';
  headerBytes: number;
  error: string | null;
}

/**
 * Validates the binary header of a `.crx` (CRX2/CRX3 `Cr24`) or `.zip` (`PK\x03\x04`)
 * extension archive strictly by magic bytes — never executes code inside the shell.
 */
export function validateCrxHeader(buffer: ArrayBuffer): CrxHeaderValidation {
  if (buffer.byteLength < 12) {
    return { valid: false, format: 'unknown', headerBytes: 0, error: 'File is too small to be a valid CRX or ZIP extension.' };
  }
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);

  // Check standard ZIP magic bytes PK\x03\x04
  if (bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04) {
    return { valid: true, format: 'zip', headerBytes: 0, error: null };
  }

  // Check CRX magic bytes `Cr24`
  const isCr24 = bytes[0] === 0x43 && bytes[1] === 0x72 && bytes[2] === 0x32 && bytes[3] === 0x34;
  if (!isCr24) {
    return { valid: false, format: 'unknown', headerBytes: 0, error: 'Unrecognized extension package header (expected Cr24 CRX or ZIP).' };
  }

  const version = view.getUint32(4, true);
  if (version === 3) {
    const headerLen = view.getUint32(8, true);
    if (12 + headerLen >= buffer.byteLength) {
      return { valid: false, format: 'unknown', headerBytes: 0, error: 'Corrupt CRX3 header length.' };
    }
    return { valid: true, format: 'crx3', headerBytes: 12 + headerLen, error: null };
  }

  if (version === 2) {
    if (buffer.byteLength < 16) {
      return { valid: false, format: 'unknown', headerBytes: 0, error: 'Truncated CRX2 header.' };
    }
    const pubKeyLen = view.getUint32(8, true);
    const sigLen = view.getUint32(12, true);
    const totalHeader = 16 + pubKeyLen + sigLen;
    if (totalHeader >= buffer.byteLength) {
      return { valid: false, format: 'unknown', headerBytes: 0, error: 'Corrupt CRX2 header length.' };
    }
    return { valid: true, format: 'crx2', headerBytes: totalHeader, error: null };
  }

  return { valid: false, format: 'unknown', headerBytes: 0, error: `Unsupported CRX format version: ${version}.` };
}

export function createWebStoreExtensionItem(
  rawInput: string,
  meta?: Partial<FeaturedChromeExtension>
): { extension: BrowserExtensionItem | null; crxUrl: string | null; fileName: string | null; error: string | null } {
  const storeId = extractChromeExtensionId(rawInput);
  if (!storeId) {
    return {
      extension: null,
      crxUrl: null,
      fileName: null,
      error: 'Enter a valid Chrome Web Store URL or 32-character extension ID.',
    };
  }

  const featured = CHROME_STORE_FEATURED.find((item) => item.storeId === storeId);
  const name =
    meta?.name ||
    featured?.name ||
    extractNameFromStoreUrl(rawInput) ||
    `Chrome Extension (${storeId.slice(0, 8)})`;
  const crxUrl = buildCrxDownloadUrl(storeId);
  const slug =
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 32) || storeId.slice(0, 12);

  const extension: BrowserExtensionItem = {
    id: `ext-cws-${storeId}`,
    name,
    version: meta?.version ?? featured?.version ?? 'Latest',
    description:
      meta?.description ??
      featured?.description ??
      'Extension downloaded from the Chrome Web Store (.crx package).',
    manifestVersion: 3,
    enabled: true,
    pinned: true,
    source: 'webstore',
    permissions: meta?.permissions ?? featured?.permissions ?? ['storage'],
    hostPermissions: meta?.hostPermissions ?? featured?.hostPermissions ?? ['<all_urls>'],
    storeId,
    storeUrl: buildChromeStoreUrl(storeId),
    installPath: `Downloads/${slug}-${storeId.slice(0, 8)}.crx`,
    accent: meta?.accent ?? featured?.accent ?? '#C81E45',
  };

  return {
    extension,
    crxUrl,
    fileName: `${slug}-${storeId.slice(0, 8)}.crx`,
    error: null,
  };
}
