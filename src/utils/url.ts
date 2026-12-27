import { NEWTAB_URL, SearchEngineId } from '../types/browser';

export interface SearchEngineOption {
  id: SearchEngineId;
  label: string;
  searchTemplate: string;
  homeUrl: string;
}

export const SEARCH_ENGINES: SearchEngineOption[] = [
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
    id: 'brave',
    label: 'Brave Search',
    searchTemplate: 'https://search.brave.com/search?q=',
    homeUrl: 'https://search.brave.com/',
  },
  {
    id: 'kagi',
    label: 'Kagi',
    searchTemplate: 'https://kagi.com/search?q=',
    homeUrl: 'https://kagi.com/',
  },
];

const BLOCKED_SCHEMES = ['javascript:', 'data:', 'vbscript:', 'file:'];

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
