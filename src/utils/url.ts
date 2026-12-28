import { NEWTAB_URL, SearchEngineId, SearchShortcut } from '../types/browser';

export interface SearchEngineOption {
  id: SearchEngineId;
  label: string;
  searchTemplate: string;
  homeUrl: string;
}

export const SEARCH_ENGINES: SearchEngineOption[] = [
  {
    id: 'brave',
    label: 'Brave Search',
    searchTemplate: 'https://search.brave.com/search?q=',
    homeUrl: 'https://search.brave.com/',
  },
  {
    id: 'duckduckgo',
    label: 'DuckDuckGo',
    searchTemplate: 'https://duckduckgo.com/?q=',
    homeUrl: 'https://duckduckgo.com/',
  },
  {
    id: 'google',
    label: 'Google',
    searchTemplate: 'https://www.google.com/search?q=',
    homeUrl: 'https://www.google.com/',
  },
  {
    id: 'kagi',
    label: 'Kagi',
    searchTemplate: 'https://kagi.com/search?q=',
    homeUrl: 'https://kagi.com/',
  },
];

export const BUILTIN_SEARCH_BANGS: readonly SearchShortcut[] = [
  { id: 'bang-g', keyword: '!g', label: 'Google', templateUrl: 'https://www.google.com/search?q=' },
  { id: 'bang-d', keyword: '!d', label: 'DuckDuckGo', templateUrl: 'https://duckduckgo.com/?q=' },
  { id: 'bang-b', keyword: '!b', label: 'Brave Search', templateUrl: 'https://search.brave.com/search?q=' },
  { id: 'bang-k', keyword: '!k', label: 'Kagi', templateUrl: 'https://kagi.com/search?q=' },
  { id: 'bang-gh', keyword: '!gh', label: 'GitHub', templateUrl: 'https://github.com/search?q=' },
  { id: 'bang-mdn', keyword: '!mdn', label: 'MDN Web Docs', templateUrl: 'https://developer.mozilla.org/en-US/search?q=' },
  { id: 'bang-rs', keyword: '!rs', label: 'Rust Std Docs', templateUrl: 'https://doc.rust-lang.org/std/?search=' },
  { id: 'bang-cr', keyword: '!cr', label: 'Crates.io', templateUrl: 'https://crates.io/search?q=' },
  { id: 'bang-w', keyword: '!w', label: 'Wikipedia', templateUrl: 'https://en.wikipedia.org/w/index.php?search=' },
];

const BLOCKED_SCHEMES = ['javascript:', 'data:', 'vbscript:', 'file:'];

const TRACKING_PARAM_EXACT = new Set([
  'fbclid',
  'gclid',
  'dclid',
  'msclkid',
  'mc_eid',
  'mc_cid',
  'ref_src',
  'igshid',
  'yclid',
  '_hsenc',
  '_hsmi',
  'vero_id',
  'mkt_tok',
]);

export function buildSearchUrl(query: string, engineId: SearchEngineId): string {
  const engine =
    SEARCH_ENGINES.find((item) => item.id === engineId) ?? SEARCH_ENGINES[0];
  return `${engine.searchTemplate}${encodeURIComponent(query.trim())}`;
}

export function isDangerousScheme(raw: string): boolean {
  const lower = raw.trim().toLowerCase();
  return BLOCKED_SCHEMES.some((scheme) => lower.startsWith(scheme));
}

export function maybeUpgradeHttps(rawUrl: string, enabled: boolean): string {
  if (!enabled || !rawUrl.startsWith('http://')) {
    return rawUrl;
  }
  try {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.toLowerCase();
    if (host === 'localhost' || host === '127.0.0.1' || host.startsWith('192.168.')) {
      return rawUrl;
    }
    parsed.protocol = 'https:';
    return parsed.toString();
  } catch {
    return rawUrl;
  }
}

/**
 * Strips known ad/campaign tracking query parameters (UTM, fbclid, gclid, etc.)
 * while leaving all functional query parameters untouched.
 */
export function stripTrackingParams(
  rawUrl: string,
  enabled: boolean
): { url: string; strippedCount: number } {
  if (!enabled || !rawUrl || rawUrl === NEWTAB_URL || !rawUrl.includes('?')) {
    return { url: rawUrl, strippedCount: 0 };
  }
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { url: rawUrl, strippedCount: 0 };
    }
    const keysToRemove: string[] = [];
    parsed.searchParams.forEach((_value, key) => {
      const lower = key.toLowerCase();
      if (lower.startsWith('utm_') || TRACKING_PARAM_EXACT.has(lower)) {
        keysToRemove.push(key);
      }
    });
    if (keysToRemove.length === 0) {
      return { url: rawUrl, strippedCount: 0 };
    }
    for (const key of keysToRemove) {
      parsed.searchParams.delete(key);
    }
    return { url: parsed.toString(), strippedCount: keysToRemove.length };
  } catch {
    return { url: rawUrl, strippedCount: 0 };
  }
}

export function resolveOmniboxInput(
  raw: string,
  searchEngine: SearchEngineId,
  httpsUpgrade: boolean = false
): string {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.toLowerCase() === NEWTAB_URL) {
    return NEWTAB_URL;
  }

  if (isDangerousScheme(trimmed)) {
    return NEWTAB_URL;
  }

  const lower = trimmed.toLowerCase();
  if (lower.startsWith('http://') || lower.startsWith('https://')) {
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return maybeUpgradeHttps(parsed.toString(), httpsUpgrade);
      }
      return NEWTAB_URL;
    } catch {
      return buildSearchUrl(trimmed, searchEngine);
    }
  }

  const hasWhitespace = /\s/.test(trimmed);
  const looksLikeLocalhost =
    lower === 'localhost' ||
    lower.startsWith('localhost:') ||
    lower.startsWith('localhost/') ||
    lower.startsWith('127.0.0.1');

  if (!hasWhitespace && looksLikeLocalhost) {
    try {
      const parsed = new URL(`http://${trimmed}`);
      return parsed.toString();
    } catch {
      return buildSearchUrl(trimmed, searchEngine);
    }
  }

  const looksLikeDomain =
    !hasWhitespace &&
    trimmed.includes('.') &&
    !trimmed.startsWith('.') &&
    !trimmed.endsWith('.');

  if (looksLikeDomain) {
    try {
      const parsed = new URL(`https://${trimmed}`);
      if (parsed.hostname.includes('.')) {
        return parsed.toString();
      }
    } catch {
      // Fall through to search URL
    }
  }

  return buildSearchUrl(trimmed, searchEngine);
}

export function getDisplayHost(rawUrl: string): string {
  if (!rawUrl || rawUrl === NEWTAB_URL) return 'New Tab';
  try {
    const parsed = new URL(rawUrl);
    return parsed.hostname.replace(/^www\./, '');
  } catch {
    return rawUrl;
  }
}

export function getOriginKey(rawUrl: string): string {
  if (!rawUrl || rawUrl === NEWTAB_URL) return 'diynosk://newtab';
  try {
    return new URL(rawUrl).origin;
  } catch {
    return rawUrl;
  }
}

export function formatOmniboxDisplay(rawUrl: string): string {
  if (!rawUrl || rawUrl === NEWTAB_URL) return '';
  return rawUrl;
}

export function isSecureUrl(rawUrl: string): boolean {
  return rawUrl.startsWith('https://');
}

export function extractInitials(title: string): string {
  const clean = title.trim();
  if (!clean) return 'D';
  const words = clean.split(/\s+/);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase();
}

export function resolveSearchBang(
  rawInput: string,
  customShortcuts: SearchShortcut[] = []
): { url: string; shortcut: SearchShortcut; query: string } | null {
  const trimmed = rawInput.trim();
  if (!trimmed.startsWith('!') && !trimmed.startsWith('@')) return null;

  const firstSpace = trimmed.search(/\s/);
  const token = (firstSpace === -1 ? trimmed : trimmed.slice(0, firstSpace)).toLowerCase();
  const query = firstSpace === -1 ? '' : trimmed.slice(firstSpace + 1).trim();

  const pool = [...customShortcuts, ...BUILTIN_SEARCH_BANGS];
  const matched = pool.find((item) => item.keyword.trim().toLowerCase() === token);
  if (!matched) return null;

  if (!query) {
    try {
      const origin = new URL(matched.templateUrl).origin;
      return { url: `${origin}/`, shortcut: matched, query: '' };
    } catch {
      return null;
    }
  }

  const targetUrl = matched.templateUrl.includes('{q}')
    ? matched.templateUrl.replace('{q}', encodeURIComponent(query))
    : `${matched.templateUrl}${encodeURIComponent(query)}`;

  if (isDangerousScheme(targetUrl)) return null;
  try {
    const parsed = new URL(targetUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    return { url: parsed.toString(), shortcut: matched, query };
  } catch {
    return null;
  }
}

/**
 * Checks whether a URL or host points at loopback, RFC1918 private networks,
 * link-local addresses, or cloud instance metadata endpoints (SSRF guard).
 */
export function isPrivateOrMetadataHost(rawUrlOrHost: string): boolean {
  const trimmed = rawUrlOrHost.trim();
  if (!trimmed || trimmed === NEWTAB_URL) return false;

  let host = trimmed.toLowerCase();
  if (host.includes('://')) {
    try {
      host = new URL(host).hostname.toLowerCase();
    } catch {
      return false;
    }
  } else {
    host = host.split('/')[0];
    if (host.startsWith('[')) {
      const closeBracket = host.indexOf(']');
      host = closeBracket !== -1 ? host.slice(1, closeBracket) : host.slice(1);
    } else if (host.includes(':') && host.indexOf(':') === host.lastIndexOf(':')) {
      host = host.split(':')[0];
    }
  }

  host = host.replace(/^\[|\]$/g, '').replace(/\.+$/, '');
  if (!host) return false;

  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host === 'metadata.google.internal' ||
    host === 'metadata.azure.internal' ||
    host === 'metadata' ||
    host === '0.0.0.0' ||
    host === '::1' ||
    host === '::'
  ) {
    return true;
  }

  if (host.startsWith('fc') || host.startsWith('fd') || host.startsWith('fe80:')) {
    return true;
  }

  const ipv4Match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (ipv4Match) {
    const a = Number(ipv4Match[1]);
    const b = Number(ipv4Match[2]);
    if (a > 255 || b > 255 || Number(ipv4Match[3]) > 255 || Number(ipv4Match[4]) > 255) {
      return false;
    }
    if (a === 127 || a === 10 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 192 && b === 168) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
  }

  return false;
}

/**
 * Returns an ordered list of safe HTTP(S) favicon URLs for a site so bars,
 * tabs, and shortcuts reliably show the real site logo even when `/favicon.ico` fails.
 */
export function getFaviconCandidates(rawUrl: string): string[] {
  if (!rawUrl || rawUrl === NEWTAB_URL || rawUrl.startsWith('diynosk://')) {
    return [];
  }
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return [];
    }
    const host = parsed.hostname.trim().toLowerCase();
    if (!host) return [];
    const encodedHost = encodeURIComponent(host);
    const candidates = [
      `https://www.google.com/s2/favicons?domain=${encodedHost}&sz=64`,
      `https://icons.duckduckgo.com/ip3/${encodedHost}.ico`,
      `${parsed.origin}/favicon.ico`,
    ];
    return Array.from(new Set(candidates));
  } catch {
    return [];
  }
}

/**
 * Brave-style De-AMP: rewrites Google AMP viewer/cache wrapper URLs and strips
 * `amp=1` flags so navigation and copied links point to the direct publisher page.
 */
export function deAmpUrl(
  rawUrl: string,
  enabled: boolean = true
): { url: string; rewritten: boolean } {
  if (!enabled || !rawUrl || rawUrl === NEWTAB_URL) {
    return { url: rawUrl, rewritten: false };
  }
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { url: rawUrl, rewritten: false };
    }
    const host = parsed.hostname.toLowerCase();

    // 1. Google AMP viewer: https://www.google.com/amp/s/example.com/article
    if ((host === 'google.com' || host.endsWith('.google.com')) && parsed.pathname.startsWith('/amp/')) {
      const rest = parsed.pathname.slice('/amp/'.length);
      const targetStr = rest.startsWith('s/')
        ? `https://${rest.slice(2)}`
        : `https://${rest}`;
      try {
        const direct = new URL(targetStr);
        if (direct.hostname.includes('.') && !isDangerousScheme(direct.toString())) {
          if (!direct.search && parsed.search) {
            direct.search = parsed.search;
          }
          if (!direct.hash && parsed.hash) {
            direct.hash = parsed.hash;
          }
          return { url: direct.toString(), rewritten: true };
        }
      } catch {
        // Fall through
      }
    }

    // 2. AMP Project CDN cache: https://example-com.cdn.ampproject.org/c/s/example.com/path
    if (host.endsWith('.cdn.ampproject.org')) {
      const match = /^\/[cv]\/s\/(.+)$/i.exec(parsed.pathname);
      if (match) {
        try {
          const direct = new URL(`https://${match[1]}`);
          if (direct.hostname.includes('.') && !isDangerousScheme(direct.toString())) {
            if (!direct.search && parsed.search) {
              direct.search = parsed.search;
            }
            if (!direct.hash && parsed.hash) {
              direct.hash = parsed.hash;
            }
            return { url: direct.toString(), rewritten: true };
          }
        } catch {
          // Fall through
        }
      }
    }

    // 3. Explicit `?amp=1` or `?outputType=amp` query parameter
    let modified = false;
    for (const key of ['amp', 'outputType']) {
      if (parsed.searchParams.has(key)) {
        const val = parsed.searchParams.get(key)?.toLowerCase() ?? '';
        if (key === 'amp' || val === 'amp') {
          parsed.searchParams.delete(key);
          modified = true;
        }
      }
    }
    if (modified) {
      return { url: parsed.toString(), rewritten: true };
    }
    return { url: rawUrl, rewritten: false };
  } catch {
    return { url: rawUrl, rewritten: false };
  }
}

/**
 * Lightweight heuristic for Brave-style Speedreader auto-distill mode.
 */
export function isLikelyArticleUrl(rawUrl: string): boolean {
  if (!rawUrl || rawUrl === NEWTAB_URL) return false;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
    const path = parsed.pathname.toLowerCase();
    if (!path || path === '/') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host.includes('search.brave.com') ||
      host.includes('duckduckgo.com') ||
      host.includes('google.com') ||
      host.includes('mail.google.com') ||
      host.includes('github.com') ||
      host.includes('youtube.com')
    ) {
      return false;
    }
    if (/\/(article|articles|blog|news|post|posts|story|stories|guide|docs|wiki)\//.test(path)) {
      return true;
    }
    if (/\/20\d{2}\/\d{2}\//.test(path)) {
      return true;
    }
    return host.endsWith('.substack.com') || host === 'medium.com';
  } catch {
    return false;
  }
}

export function getCleanUrl(rawUrl: string): string {
  const { url: direct } = deAmpUrl(rawUrl, true);
  return stripTrackingParams(direct, true).url;
}
