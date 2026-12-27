import { FilterListId, ShieldsMode } from '../types/browser';

export interface AdblockEvalResult {
  matchedDomain: string | null;
  matchedList: FilterListId | 'custom' | null;
  isAllowlisted: boolean;
}

export interface FilterListMeta {
  id: FilterListId;
  name: string;
  description: string;
  domains: readonly string[];
}

/**
 * Categorized Brave-style filter lists mirroring `src-tauri/src/adblock.rs`
 * so users can toggle individual lists (Ads, Trackers, Social, Annoyances)
 * and see live matched list attribution inside Shields and Settings.
 */
export const FILTER_LIST_CATALOG: readonly FilterListMeta[] = [
  {
    id: 'easylist-ads',
    name: 'EasyList (Ads)',
    description: 'Banner ads, ad exchanges, and retargeting scripts.',
    domains: [
      'doubleclick.net',
      'googlesyndication.com',
      'googleadservices.com',
      'adservice.google.com',
      'pagead2.googlesyndication.com',
      'ads.pubmatic.com',
      'adnxs.com',
      'criteo.com',
      'criteo.net',
      'outbrain.com',
      'taboola.com',
      'amazon-adsystem.com',
      'rubiconproject.com',
      'openx.net',
      'casalemedia.com',
      'pubmatic.com',
      'bat.bing.com',
      'ads-twitter.com',
    ],
  },
  {
    id: 'easyprivacy-trackers',
    name: 'EasyPrivacy (Trackers)',
    description: 'Cross-site analytics, session replay, and beacons.',
    domains: [
      'googletagmanager.com',
      'google-analytics.com',
      'scorecardresearch.com',
      'quantserve.com',
      'hotjar.com',
      'fullstory.com',
      'mixpanel.com',
      'segment.io',
      'amplitude.com',
      'collector.github.com',
    ],
  },
  {
    id: 'social-trackers',
    name: 'Social Trackers',
    description: 'Embedded social pixels and share widgets.',
    domains: [
      'analytics.tiktok.com',
      'pixel.facebook.com',
      'connect.facebook.net',
      'ads.linkedin.com',
      'snap.licdn.com',
    ],
  },
  {
    id: 'annoyances-cookies',
    name: 'Cookie Notices & Popups',
    description: 'Cookie consent overlays and floating banners.',
    domains: [
      'cdn.cookielaw.org',
      'consent.cookiebot.com',
      'consent.trustarc.com',
      'cmp.quantcast.com',
    ],
  },
  {
    id: 'cryptomining-block',
    name: 'Cryptominers',
    description: 'Browser-based crypto mining scripts.',
    domains: [
      'coinhive.com',
      'coin-hive.com',
      'cryptoloot.pro',
      'jsecoin.com',
      'minero.cc',
      'webminepool.com',
    ],
  },
  {
    id: 'regional-telemetry',
    name: 'Telemetry & Crash Reporters',
    description: 'Third-party error and performance ingestion endpoints.',
    domains: [
      'sentry.io',
      'browser-intake-datadoghq.com',
      'nr-data.net',
      'bam.nr-data.net',
      'bugsnag.com',
    ],
  },
];

export const ALL_FILTER_LIST_IDS: readonly FilterListId[] = FILTER_LIST_CATALOG.map(
  (list) => list.id
);

export const BUILTIN_BLOCKED_DOMAINS: readonly string[] = FILTER_LIST_CATALOG.flatMap(
  (list) => list.domains
);

export function getFilterListForDomain(domain: string): FilterListId | 'custom' {
  const clean = normalizeHost(domain);
  for (const list of FILTER_LIST_CATALOG) {
    if (list.domains.some((d) => matchesDomain(clean, d))) {
      return list.id;
    }
  }
  return 'custom';
}

export function getFilterListLabel(id: FilterListId | 'custom'): string {
  if (id === 'custom') return 'Custom rule';
  return FILTER_LIST_CATALOG.find((l) => l.id === id)?.name.split(' — ')[0] ?? id;
}

/**
 * Normalizes a user-entered domain or simple ABP rule (`||example.com^`, `@@example.com`)
 * into a canonical lowercase rule string.
 */
export function normalizeDomainRule(raw: string): string {
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return '';
  if (trimmed.startsWith('@@')) {
    const inner = trimmed
      .slice(2)
      .replace(/^\|\|/, '')
      .replace(/\^$/, '')
      .replace(/^https?:\/\//, '')
      .split('/')[0]
      .replace(/^www\./, '')
      .replace(/\.+$/, '');
    return inner && inner.includes('.') ? `@@${inner}` : '';
  }
  const stripped = trimmed
    .replace(/^\|\|/, '')
    .replace(/\^$/, '')
    .replace(/^https?:\/\//, '')
    .split('/')[0]
    .replace(/^www\./, '')
    .replace(/\.+$/, '');
  if (!stripped || /\s/.test(stripped) || !stripped.includes('.')) {
    return '';
  }
  return stripped;
}

export function normalizeHost(raw: string): string {
  const lower = raw.trim().toLowerCase().replace(/^www\./, '').replace(/\.+$/, '');
  if (!lower) return '';
  if (lower.includes('://')) {
    try {
      return new URL(lower).hostname.toLowerCase().replace(/^www\./, '').replace(/\.+$/, '');
    } catch {
      return lower;
    }
  }
  return lower.split('/')[0].split(':')[0];
}

export function matchesDomain(host: string, rule: string): boolean {
  const cleanHost = normalizeHost(host);
  const cleanRule = rule
    .trim()
    .toLowerCase()
    .replace(/^@@/, '')
    .replace(/^\|\|/, '')
    .replace(/\^$/, '')
    .replace(/^www\./, '')
    .replace(/\.+$/, '');
  if (!cleanHost || !cleanRule) return false;
  if (cleanHost === cleanRule) return true;
  return cleanHost.endsWith(`.${cleanRule}`);
}

export const matchesDomainRule = matchesDomain;

export function isHostPaused(hostOrUrl: string, pausedHosts: string[]): boolean {
  if (!pausedHosts.length) return false;
  const host = normalizeHost(hostOrUrl);
  if (!host) return false;
  return pausedHosts.some((paused) => matchesDomain(host, paused));
}

/**
 * Evaluates whether a target URL should be blocked by Brave-style Shields:
 * - global `enabled` flag and `shieldsMode` ('disabled' | 'standard' | 'aggressive')
 * - per-site `shieldsPausedHosts` allowlist
 * - `@@` exception rules inside `customRules`
 * - active `enabledFilterLists` catalog categories
 * - custom block rules (exact and subdomain matching, no suffix false positives)
 */
export function evaluateUrlShields(
  rawUrl: string,
  enabled: boolean,
  customRules: string[],
  sourceUrl?: string,
  pausedHosts: string[] = [],
  options?: {
    enabledFilterLists?: FilterListId[];
    shieldsMode?: ShieldsMode;
  }
): AdblockEvalResult {
  const mode = options?.shieldsMode ?? (enabled ? 'standard' : 'disabled');
  if (!enabled || mode === 'disabled') {
    return { matchedDomain: null, matchedList: null, isAllowlisted: false };
  }
  const contextUrl = sourceUrl || rawUrl;
  if (isHostPaused(contextUrl, pausedHosts)) {
    return { matchedDomain: null, matchedList: null, isAllowlisted: true };
  }

  let host = '';
  try {
    host = new URL(rawUrl).hostname;
  } catch {
    return { matchedDomain: null, matchedList: null, isAllowlisted: false };
  }
  if (!host) return { matchedDomain: null, matchedList: null, isAllowlisted: false };

  // Exception rules (`@@domain`) override both built-in and custom block rules.
  for (const rule of customRules) {
    if (rule.trim().startsWith('@@') && matchesDomain(host, rule)) {
      return { matchedDomain: null, matchedList: null, isAllowlisted: true };
    }
  }

  const activeLists = options?.enabledFilterLists ?? [...ALL_FILTER_LIST_IDS];

  for (const list of FILTER_LIST_CATALOG) {
    if (!activeLists.includes(list.id)) continue;
    for (const rule of list.domains) {
      if (matchesDomain(host, rule)) {
        return { matchedDomain: rule, matchedList: list.id, isAllowlisted: false };
      }
    }
  }

  for (const rule of customRules) {
    const trimmed = rule.trim();
    if (!trimmed || trimmed.startsWith('@@')) continue;
    if (matchesDomain(host, trimmed)) {
      return {
        matchedDomain: normalizeDomainRule(trimmed) || trimmed,
        matchedList: 'custom',
        isAllowlisted: false,
      };
    }
  }

  // Aggressive mode also flags common third-party ad/pixel path signatures
  if (mode === 'aggressive') {
    try {
      const parsed = new URL(rawUrl);
      const pathLower = parsed.pathname.toLowerCase();
      if (
        /(^|\/)(adserver|prebid|tracker|pixel\.gif|beacon\.js|telemetry)(\/|$|\?)/.test(
          pathLower
        )
      ) {
        return {
          matchedDomain: normalizeHost(host),
          matchedList: 'easyprivacy-trackers',
          isAllowlisted: false,
        };
      }
    } catch {
      // Ignore URL parse edge case
    }
  }

  return { matchedDomain: null, matchedList: null, isAllowlisted: false };
}

export function getBlockedDomainForUrl(
  rawUrl: string,
  enabled: boolean,
  customRules: string[],
  pausedHosts: string[] = []
): string | null {
  return evaluateUrlShields(rawUrl, enabled, customRules, rawUrl, pausedHosts).matchedDomain;
}

/**
 * Parses a plain-text ABP/hosts filter list (.txt), skipping comments and blank lines.
 */
export function parseFilterListFile(rawText: string): string[] {
  const unique = new Set<string>();
  for (const rawLine of rawText.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('!') || line.startsWith('#') || line.startsWith('[')) {
      continue;
    }
    // Support basic hosts syntax (`0.0.0.0 ads.example.com`)
    const hostsMatch = line.match(/^(?:0\.0\.0\.0|127\.0\.0\.1)\s+(\S+)/);
    const candidate = hostsMatch ? hostsMatch[1] : line;
    const normalized = normalizeDomainRule(candidate);
    if (normalized) {
      unique.add(normalized);
    }
  }
  return Array.from(unique);
}
