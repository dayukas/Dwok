import { Bookmark } from '../types/browser';
import { isDangerousScheme } from './url';

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function unescapeHtml(input: string): string {
  return input
    .replace(/&quot;/g, '"')
    .replace(/&gt;/g, '>')
    .replace(/&lt;/g, '<')
    .replace(/&amp;/g, '&');
}

function isSafeHttpUrl(url: string): boolean {
  if (!url || isDangerousScheme(url)) return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Exports bookmarks as a standard Netscape Bookmark HTML file compatible with
 * Chrome, Brave, Firefox, and Edge.
 */
export function exportBookmarksToNetscapeHtml(bookmarks: Bookmark[]): string {
  const lines = [
    '<!DOCTYPE NETSCAPE-Bookmark-file-1>',
    '<!-- This is an automatically generated file.',
    '     It will be read and overwritten.',
    '     DO NOT EDIT! -->',
    '<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">',
    '<TITLE>Diynosk Bookmarks</TITLE>',
    '<H1>Bookmarks</H1>',
    '<DL><p>',
    '    <DT><H3 PERSONAL_TOOLBAR_FOLDER="true">Bookmarks Bar</H3>',
    '    <DL><p>',
  ];

  const byFolder = new Map<string, Bookmark[]>();
  for (const bm of bookmarks) {
    if (!isSafeHttpUrl(bm.url)) continue;
    const folder = bm.folder?.trim() || '';
    const bucket = byFolder.get(folder) ?? [];
    bucket.push(bm);
    byFolder.set(folder, bucket);
  }

  const rootItems = byFolder.get('') ?? [];
  for (const bm of rootItems) {
    const ts = Math.floor((bm.createdAt || Date.now()) / 1000);
    lines.push(
      `        <DT><A HREF="${escapeHtml(bm.url)}" ADD_DATE="${ts}">${escapeHtml(bm.title)}</A>`
    );
  }

  byFolder.forEach((items, folder) => {
    if (!folder) return;
    lines.push(`        <DT><H3>${escapeHtml(folder)}</H3>`);
    lines.push('        <DL><p>');
    for (const bm of items) {
      const ts = Math.floor((bm.createdAt || Date.now()) / 1000);
      lines.push(
        `            <DT><A HREF="${escapeHtml(bm.url)}" ADD_DATE="${ts}">${escapeHtml(bm.title)}</A>`
      );
    }
    lines.push('        </DL><p>');
  });

  lines.push('    </DL><p>', '</DL><p>');
  return `${lines.join('\n')}\n`;
}

export function exportBookmarksToJson(bookmarks: Bookmark[]): string {
  const safe = bookmarks.filter((bm) => isSafeHttpUrl(bm.url));
  return JSON.stringify(
    {
      format: 'diynosk-bookmarks-v1',
      exportedAt: new Date().toISOString(),
      bookmarks: safe,
    },
    null,
    2
  );
}

/**
 * Parses either a Netscape Bookmark HTML file (Chrome/Brave/Firefox/Edge) or
 * a JSON bookmark export into validated `Bookmark` entries.
 */
export function parseImportedBookmarks(raw: string): Bookmark[] {
  const trimmed = raw.trim();
  if (!trimmed) return [];

  const results: Bookmark[] = [];
  const seen = new Set<string>();

  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed) as unknown;
      const list = Array.isArray(parsed)
        ? parsed
        : parsed && typeof parsed === 'object' && Array.isArray((parsed as { bookmarks?: unknown[] }).bookmarks)
          ? (parsed as { bookmarks: unknown[] }).bookmarks
          : [];
      for (let i = 0; i < list.length; i += 1) {
        const entry = list[i] as Partial<Bookmark>;
        const url = typeof entry.url === 'string' ? entry.url.trim() : '';
        if (!isSafeHttpUrl(url) || seen.has(url)) continue;
        seen.add(url);
        results.push({
          id: `bm-imp-${Date.now()}-${i}`,
          title:
            typeof entry.title === 'string' && entry.title.trim()
              ? entry.title.trim()
              : url,
          url,
          createdAt:
            typeof entry.createdAt === 'number' && Number.isFinite(entry.createdAt)
              ? entry.createdAt
              : Date.now(),
          folder:
            typeof entry.folder === 'string' && entry.folder.trim()
              ? entry.folder.trim()
              : undefined,
        });
      }
      return results;
    } catch {
      return [];
    }
  }

  // Netscape HTML parser that works identically in Node unit tests and browsers.
  const anchorRegex = /<A\b[^>]*HREF="([^"]+)"[^>]*>([\s\S]*?)<\/A>/gi;
  const addDateRegex = /ADD_DATE="(\d+)"/i;
  let match: RegExpExecArray | null;
  let idx = 0;
  while ((match = anchorRegex.exec(trimmed)) !== null) {
    const tag = match[0];
    const url = unescapeHtml(match[1]).trim();
    const title = unescapeHtml(match[2].replace(/<[^>]+>/g, '')).trim();
    if (!isSafeHttpUrl(url) || seen.has(url)) continue;
    seen.add(url);
    const tsMatch = addDateRegex.exec(tag);
    const createdAt = tsMatch ? Number(tsMatch[1]) * 1000 : Date.now();
    results.push({
      id: `bm-imp-${Date.now()}-${idx}`,
      title: title || url,
      url,
      createdAt,
    });
    idx += 1;
  }

  return results;
}
