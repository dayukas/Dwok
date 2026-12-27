export const BUILTIN_BLOCKED_DOMAINS: string[] = [
  'doubleclick.net',
  'googlesyndication.com',
  'googleadservices.com',
  'googletagmanager.com',
  'google-analytics.com',
  'adservice.google.com',
  'adnxs.com',
  'criteo.com',
  'outbrain.com',
  'taboola.com',
  'scorecardresearch.com',
  'hotjar.com',
  'fullstory.com',
  'mixpanel.com',
  'segment.io',
  'amplitude.com',
  'bat.bing.com',
  'pixel.facebook.com',
  'connect.facebook.net',
  'amazon-adsystem.com',
  'rubiconproject.com',
  'pubmatic.com',
];

export function matchesDomainRule(host: string, rule: string): boolean {
  const cleanHost = host.trim().replace(/\.$/, '').toLowerCase();
  const cleanRule = rule.trim().replace(/\.$/, '').toLowerCase();
  if (!cleanHost || !cleanRule) return false;
  if (cleanHost === cleanRule) return true;
  return cleanHost.endsWith(`.${cleanRule}`);
}

export function getBlockedDomainForUrl(
  rawUrl: string,
  enabled: boolean,
  customDomains: string[]
): string | null {
  if (!enabled) return null;
  let host = '';
  try {
    host = new URL(rawUrl).hostname;
  } catch {
    return null;
  }

  for (const rule of BUILTIN_BLOCKED_DOMAINS) {
    if (matchesDomainRule(host, rule)) {
      return rule;
    }
  }

  for (const rule of customDomains) {
    if (matchesDomainRule(host, rule)) {
      return rule.trim().toLowerCase();
    }
  }

  return null;
}

export function normalizeDomainRule(raw: string): string {
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return '';
  try {
    if (trimmed.includes('://')) {
      return new URL(trimmed).hostname.replace(/^www\./, '');
    }
  } catch {
    // Fall through to plain host normalization
  }
  return trimmed
    .replace(/^www\./, '')
    .split('/')[0]
    .replace(/[^a-z0-9.-]/g, '');
}
