import {
  BlockedRequestLog,
  BrowserSettings,
  HistoryEntry,
  NEWTAB_URL,
  PageExportFormat,
} from '../types/browser';
import { evaluateUrlShields } from './adblock';
import { getPreviewPageContent, resolveSiteRule } from './browserState';
import { isPrivateOrMetadataHost, maybeUpgradeHttps, stripTrackingParams } from './url';

export interface TopBlockedDomain {
  domain: string;
  count: number;
  percent: number;
}

export interface PipelineTraceStep {
  stage: string;
  status: 'pass' | 'modified' | 'blocked' | 'skipped';
  detail: string;
}

/**
 * Extracts active preview page content to Markdown (`obscura`-style clean export).
 */
export function extractPageAsMarkdown(rawUrl: string): string {
  const page = getPreviewPageContent(rawUrl);
  const lines: string[] = [
    `# ${page.title}`,
    '',
    `> Source: ${rawUrl}`,
    '',
    page.subtitle,
    '',
  ];
  for (const section of page.sections) {
    lines.push(`## ${section.heading}`, '', section.body, '');
  }
  if (page.quickLinks.length > 0) {
    lines.push('## Links', '');
    for (const link of page.quickLinks) {
      lines.push(`- [${link.label}](${link.url})`);
    }
    lines.push('');
  }
  return lines.join('\n');
}

export function extractPageAsText(rawUrl: string): string {
  const page = getPreviewPageContent(rawUrl);
  const lines: string[] = [
    page.title,
    `Source: ${rawUrl}`,
    '',
    page.subtitle,
    '',
  ];
  for (const section of page.sections) {
    lines.push(section.heading.toUpperCase(), section.body, '');
  }
  if (page.quickLinks.length > 0) {
    lines.push('LINKS');
    for (const link of page.quickLinks) {
      lines.push(`- ${link.label}: ${link.url}`);
    }
  }
  return lines.join('\n').trim() + '\n';
}

export function extractPageLinks(rawUrl: string): string {
  const page = getPreviewPageContent(rawUrl);
  const seen = new Set<string>();
  const urls: string[] = [];
  for (const link of page.quickLinks) {
    if (!seen.has(link.url)) {
      seen.add(link.url);
      urls.push(link.url);
    }
  }
  return urls.join('\n') + (urls.length ? '\n' : '');
}

export function exportPageContent(
  rawUrl: string,
  format: PageExportFormat
): { content: string; ext: string; mime: string } {
  if (format === 'markdown') {
    return {
      content: extractPageAsMarkdown(rawUrl),
      ext: 'md',
      mime: 'text/markdown;charset=utf-8',
    };
  }
  if (format === 'text') {
    return {
      content: extractPageAsText(rawUrl),
      ext: 'txt',
      mime: 'text/plain;charset=utf-8',
    };
  }
  return {
    content: extractPageLinks(rawUrl),
    ext: 'txt',
    mime: 'text/plain;charset=utf-8',
  };
}

function escapeCsvCell(value: string): string {
  // Neutralize spreadsheet formula prefixes (CSV injection defense)
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function exportHistoryToJson(history: HistoryEntry[]): string {
  return JSON.stringify(
    history.map((item) => ({
      title: item.title,
      url: item.url,
      visitedAt: new Date(item.visitedAt).toISOString(),
    })),
    null,
    2
  );
}

export function exportHistoryToCsv(history: HistoryEntry[]): string {
  const rows = ['"title","url","visitedAt"'];
  for (const item of history) {
    rows.push(
      [
        escapeCsvCell(item.title),
        escapeCsvCell(item.url),
        escapeCsvCell(new Date(item.visitedAt).toISOString()),
      ].join(',')
    );
  }
  return rows.join('\n') + '\n';
}

export function computeTopBlockedDomains(
  logs: BlockedRequestLog[],
  limit: number = 6
): TopBlockedDomain[] {
  if (logs.length === 0) return [];
  const counts = new Map<string, number>();
  for (const log of logs) {
    counts.set(log.domain, (counts.get(log.domain) ?? 0) + 1);
  }
  const sorted = [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit);
  const max = sorted[0]?.[1] ?? 1;
  return sorted.map(([domain, count]) => ({
    domain,
    count,
    percent: Math.max(8, Math.round((count / max) * 100)),
  }));
}

export function traceUrlPipeline(
  rawUrl: string,
  settings: BrowserSettings
): PipelineTraceStep[] {
  if (!rawUrl || rawUrl === NEWTAB_URL) {
    return [
      { stage: '1. Protocol Guard', status: 'pass', detail: 'Internal new-tab page (no network)' },
      { stage: '2. Private-Network Guard', status: 'skipped', detail: 'Skipped for internal page' },
      { stage: '3. HTTPS Upgrade', status: 'skipped', detail: 'Skipped for internal page' },
      { stage: '4. Tracking-Param Strip', status: 'skipped', detail: 'No query parameters' },
      { stage: '5. Site Rule', status: 'skipped', detail: 'Default global settings' },
      { stage: '6. Tracker Match', status: 'pass', detail: '0 trackers on internal page' },
    ];
  }

  let protocol = '';
  try {
    protocol = new URL(rawUrl).protocol;
  } catch {
    protocol = 'invalid';
  }
  const protoOk = protocol === 'http:' || protocol === 'https:';

  const isPriv = isPrivateOrMetadataHost(rawUrl);
  const privBlocked = Boolean(settings.blockPrivateNetworks) && isPriv;

  const matchedRule = resolveSiteRule(settings.siteRules ?? [], rawUrl);
  const httpsEnabled = matchedRule ? matchedRule.httpsUpgrade : settings.httpsUpgrade;
  const upgraded = maybeUpgradeHttps(rawUrl, httpsEnabled);
  const didUpgrade = upgraded !== rawUrl;

  const stripped = stripTrackingParams(upgraded, settings.stripTrackingParams !== false);
  const shieldsEnabled = matchedRule ? matchedRule.shieldsEnabled : settings.adblockEnabled;

  const evalResult = evaluateUrlShields(
    stripped.url,
    shieldsEnabled,
    settings.customBlockedDomains,
    stripped.url,
    settings.shieldsPausedHosts ?? [],
    {
      enabledFilterLists: settings.enabledFilterLists,
      shieldsMode: settings.shieldsMode,
    }
  );

  return [
    {
      stage: '1. Protocol Guard',
      status: protoOk ? 'pass' : 'blocked',
      detail: protoOk ? `Allowed (${protocol.replace(':', '').toUpperCase()})` : `Blocked (${protocol})`,
    },
    {
      stage: '2. Private-Network Guard',
      status: privBlocked ? 'blocked' : isPriv ? 'modified' : 'pass',
      detail: privBlocked
        ? 'Blocked local/metadata host (SSRF guard)'
        : isPriv
          ? 'Local host detected (guard off)'
          : 'Public host',
    },
    {
      stage: '3. HTTPS Upgrade',
      status: didUpgrade ? 'modified' : httpsEnabled ? 'pass' : 'skipped',
      detail: didUpgrade
        ? 'Upgraded HTTP -> HTTPS'
        : protocol === 'https:'
          ? 'Already HTTPS'
          : httpsEnabled
            ? 'Kept HTTP (local host)'
            : 'Disabled',
    },
    {
      stage: '4. Tracking-Param Strip',
      status: stripped.strippedCount > 0 ? 'modified' : 'pass',
      detail:
        stripped.strippedCount > 0
          ? `Stripped ${stripped.strippedCount} param(s)`
          : 'Clean query string',
    },
    {
      stage: '5. Site Rule',
      status: matchedRule ? 'modified' : 'pass',
      detail: matchedRule
        ? `Override: ${matchedRule.host} (${matchedRule.fingerprintMode})`
        : 'Global defaults',
    },
    {
      stage: '6. Tracker Match',
      status: evalResult.matchedDomain
        ? 'blocked'
        : evalResult.isAllowlisted
          ? 'skipped'
          : 'pass',
      detail: evalResult.matchedDomain
        ? `Blocked: ${evalResult.matchedDomain}${evalResult.matchedList ? ` (${evalResult.matchedList})` : ''}`
        : evalResult.isAllowlisted
          ? 'Allowlisted / paused'
          : shieldsEnabled
            ? `No match (${settings.shieldsMode ?? 'standard'})`
            : 'Shields off',
    },
  ];
}
