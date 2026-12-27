import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildOmniboxSuggestions,
  computeMostVisitedSites,
  createDefaultStore,
  formatByteSize,
  getBrowserCommands,
  reorderBookmarks,
  resolveSiteRule,
  stripLegacySeedData,
} from './browserState.ts';
import {
  evaluateUrlShields,
  FILTER_LIST_CATALOG,
  getFilterListForDomain,
  getFilterListLabel,
} from './adblock.ts';
import {
  BUILTIN_EXTENSIONS,
  hasElevatedPermissions,
  isExtensionEffectActive,
  parseExtensionManifest,
  removeExtensionById,
  THEME_SWATCHES,
  toggleExtensionById,
  toggleExtensionPinById,
} from './extensions.ts';
import {
  computeTopBlockedDomains,
  exportHistoryToCsv,
  exportHistoryToJson,
  extractPageAsMarkdown,
  extractPageAsText,
  extractPageLinks,
  traceUrlPipeline,
} from './pageExtractor.ts';
import {
  getCleanUrl,
  isPrivateOrMetadataHost,
  resolveSearchBang,
} from './url.ts';
import {
  buildChromeStoreUrl,
  buildCrxDownloadUrl,
  CHROME_STORE_FEATURED,
  createWebStoreExtensionItem,
  extractChromeExtensionId,
  extractNameFromStoreUrl,
  validateCrxHeader,
} from './chromeStore.ts';
import {
  advanceDownloadTick,
  cancelDownloadById,
  clearCompletedDownloads,
  computeAggregateSpeed,
  createTrackedDownload,
  extractFileNameFromUrl,
  formatEta,
  formatDownloadDateHeading,
  formatTransferSpeed,
  getDownloadProgressPercent,
  getFileCategory,
  groupDownloadsByDate,
  isValidDownloadUrl,
  pauseDownloadById,
  resumeDownloadById,
  retryDownloadById,
} from './downloads.ts';
import { SiteRule } from '../types/browser.ts';

test('resolveSearchBang resolves built-in and custom shortcuts safely', () => {
  const gh = resolveSearchBang('!gh tauri v2');
  assert.ok(gh);
  assert.equal(gh.shortcut.label, 'GitHub');
  assert.equal(gh.url, 'https://github.com/search?q=tauri%20v2');

  const rs = resolveSearchBang('!rs HashMap');
  assert.ok(rs);
  assert.equal(rs.url, 'https://doc.rust-lang.org/std/?search=HashMap');

  const custom = resolveSearchBang('!npm react', [
    { id: 'c1', keyword: '!npm', label: 'npm', templateUrl: 'https://www.npmjs.com/search?q=' },
  ]);
  assert.ok(custom);
  assert.equal(custom.url, 'https://www.npmjs.com/search?q=react');

  // Blocks dangerous scheme in custom shortcut template
  const unsafe = resolveSearchBang('!evil x', [
    { id: 'c2', keyword: '!evil', label: 'Evil', templateUrl: 'javascript:alert({q})' },
  ]);
  assert.equal(unsafe, null);

  // Unknown bang returns null
  assert.equal(resolveSearchBang('!doesnotexist hello'), null);
});

test('isPrivateOrMetadataHost detects loopback, RFC1918, link-local, and cloud metadata hosts', () => {
  assert.equal(isPrivateOrMetadataHost('http://localhost:3000/'), true);
  assert.equal(isPrivateOrMetadataHost('http://127.0.0.1:8080/api'), true);
  assert.equal(isPrivateOrMetadataHost('http://10.20.30.40/'), true);
  assert.equal(isPrivateOrMetadataHost('http://172.16.0.5/'), true);
  assert.equal(isPrivateOrMetadataHost('http://172.31.255.1/'), true);
  assert.equal(isPrivateOrMetadataHost('http://192.168.1.1/'), true);
  assert.equal(isPrivateOrMetadataHost('http://169.254.169.254/latest/meta-data/'), true);
  assert.equal(isPrivateOrMetadataHost('http://metadata.google.internal/'), true);
  assert.equal(isPrivateOrMetadataHost('http://[::1]:5000/'), true);

  assert.equal(isPrivateOrMetadataHost('https://www.rust-lang.org/'), false);
  assert.equal(isPrivateOrMetadataHost('https://172.32.0.1/'), false);
  assert.equal(isPrivateOrMetadataHost('https://github.com/'), false);
});

test('getCleanUrl strips tracking params while preserving functional query params', () => {
  assert.equal(
    getCleanUrl('https://docs.rs/tokio?utm_source=x&fbclid=123&search=spawn'),
    'https://docs.rs/tokio?search=spawn'
  );
});

test('resolveSiteRule selects most specific matching host override', () => {
  const rules: SiteRule[] = [
    { host: 'example.com', shieldsEnabled: true, blockScripts: false, fingerprintMode: 'standard', httpsUpgrade: true },
    { host: 'app.example.com', shieldsEnabled: false, blockScripts: false, fingerprintMode: 'off', httpsUpgrade: false },
  ];
  assert.equal(resolveSiteRule(rules, 'https://sub.example.com/')?.host, 'example.com');
  assert.equal(resolveSiteRule(rules, 'https://app.example.com/home')?.fingerprintMode, 'off');
  assert.equal(resolveSiteRule(rules, 'https://other.org/'), null);
});

test('buildOmniboxSuggestions shows bang suggestions when typing ! prefix', () => {
  const sugs = buildOmniboxSuggestions('!g', [], [], [], 'duckduckgo');
  assert.ok(sugs.some((s) => s.kind === 'bang' && s.title.includes('!g')));
  assert.ok(sugs.some((s) => s.kind === 'bang' && s.title.includes('!gh')));
});

test('pageExtractor produces clean Markdown, plain text, and deduplicated links', () => {
  const md = extractPageAsMarkdown('https://www.rust-lang.org/');
  assert.ok(md.includes('# Rust Programming Language'));
  assert.ok(md.includes('> Source: https://www.rust-lang.org/'));
  assert.ok(md.includes('## Links'));

  const txt = extractPageAsText('https://www.rust-lang.org/');
  assert.ok(txt.includes('PERFORMANCE'));
  assert.ok(txt.includes('LINKS'));

  const links = extractPageLinks('https://www.rust-lang.org/');
  assert.ok(links.includes('https://crates.io/'));
  assert.ok(links.includes('https://v2.tauri.app/'));
});

test('exportHistoryToCsv escapes formula injection prefixes and exportHistoryToJson round-trips', () => {
  const sample = [
    { id: '1', title: '=SUM(A1:A2)', url: 'https://example.com/', visitedAt: 1735200000000 },
  ];
  const csv = exportHistoryToCsv(sample);
  assert.ok(csv.includes('"\'=SUM(A1:A2)"'));

  const json = JSON.parse(exportHistoryToJson(sample));
  assert.equal(json.length, 1);
  assert.equal(json[0].url, 'https://example.com/');
});

test('computeTopBlockedDomains ranks domains with normalized bar widths', () => {
  const top = computeTopBlockedDomains([
    { id: '1', tabId: 't1', domain: 'doubleclick.net', resourceType: 'script', timestamp: 1 },
    { id: '2', tabId: 't1', domain: 'doubleclick.net', resourceType: 'script', timestamp: 2 },
    { id: '3', tabId: 't1', domain: 'hotjar.com', resourceType: 'script', timestamp: 3 },
  ]);
  assert.equal(top[0].domain, 'doubleclick.net');
  assert.equal(top[0].count, 2);
  assert.equal(top[0].percent, 100);
  assert.equal(top[1].domain, 'hotjar.com');
  assert.equal(top[1].percent, 50);
});

test('traceUrlPipeline reports SSRF blocks, HTTPS upgrades, param stripping, and tracker matches', () => {
  const defaults = createDefaultStore().settings;
  const trace = traceUrlPipeline('http://doubleclick.net/pixel?utm_source=ad', {
    ...defaults,
    httpsUpgrade: true,
    stripTrackingParams: true,
    adblockEnabled: true,
  });
  assert.equal(trace.find((s) => s.stage.includes('HTTPS'))?.status, 'modified');
  assert.equal(trace.find((s) => s.stage.includes('Tracking-Param'))?.status, 'modified');
  assert.equal(trace.find((s) => s.stage.includes('Tracker Match'))?.status, 'blocked');

  const ssrfTrace = traceUrlPipeline('http://169.254.169.254/latest/meta-data/', {
    ...defaults,
    blockPrivateNetworks: true,
  });
  assert.equal(ssrfTrace.find((s) => s.stage.includes('Private-Network'))?.status, 'blocked');
});

test('formatByteSize and getBrowserCommands return clean values', () => {
  assert.equal(formatByteSize(0), '0 B');
  assert.equal(formatByteSize(512), '512 B');
  assert.equal(formatByteSize(2048), '2.0 KB');
  assert.equal(formatByteSize(2 * 1024 * 1024), '2.00 MB');
  assert.ok(getBrowserCommands().length >= 10);
  assert.ok(getBrowserCommands().some((c) => c.id === 'cmd-open-settings'));
});

test('categorized filter lists and aggressive Shields mode evaluate accurately', () => {
  assert.equal(FILTER_LIST_CATALOG.length, 6);
  assert.equal(getFilterListForDomain('sub.doubleclick.net'), 'easylist-ads');
  assert.equal(getFilterListForDomain('hotjar.com'), 'easyprivacy-trackers');
  assert.equal(getFilterListForDomain('pixel.facebook.com'), 'social-trackers');
  assert.equal(getFilterListForDomain('cdn.cookielaw.org'), 'annoyances-cookies');
  assert.equal(getFilterListForDomain('coinhive.com'), 'cryptomining-block');
  assert.equal(getFilterListForDomain('sentry.io'), 'regional-telemetry');
  assert.equal(getFilterListForDomain('custom-ad.example'), 'custom');
  assert.equal(getFilterListLabel('easylist-ads'), 'EasyList (Ads)');
  assert.equal(getFilterListLabel('custom'), 'Custom rule');

  // Disabling easylist-ads allows doubleclick.net while EasyPrivacy still blocks hotjar.com
  const withoutAds = evaluateUrlShields(
    'https://doubleclick.net/ad.js',
    true,
    [],
    'https://news.example/',
    [],
    { enabledFilterLists: ['easyprivacy-trackers'], shieldsMode: 'standard' }
  );
  assert.equal(withoutAds.matchedDomain, null);

  const trackerStillBlocked = evaluateUrlShields(
    'https://hotjar.com/h.js',
    true,
    [],
    'https://news.example/',
    [],
    { enabledFilterLists: ['easyprivacy-trackers'], shieldsMode: 'standard' }
  );
  assert.equal(trackerStillBlocked.matchedDomain, 'hotjar.com');
  assert.equal(trackerStillBlocked.matchedList, 'easyprivacy-trackers');

  // Aggressive mode flags ad/pixel/telemetry paths even on unlisted domains
  const standardPath = evaluateUrlShields(
    'https://metrics.example.org/pixel.gif',
    true,
    [],
    'https://news.example/',
    [],
    { shieldsMode: 'standard' }
  );
  assert.equal(standardPath.matchedDomain, null);

  const aggressivePath = evaluateUrlShields(
    'https://metrics.example.org/pixel.gif',
    true,
    [],
    'https://news.example/',
    [],
    { shieldsMode: 'aggressive' }
  );
  assert.equal(aggressivePath.matchedDomain, 'metrics.example.org');
  assert.equal(aggressivePath.matchedList, 'easyprivacy-trackers');
});

test('reorderBookmarks moves item cleanly and preserves list integrity', () => {
  const sample = [
    { id: 'a', title: 'A', url: 'https://a.example/', createdAt: 1 },
    { id: 'b', title: 'B', url: 'https://b.example/', createdAt: 2 },
    { id: 'c', title: 'C', url: 'https://c.example/', createdAt: 3 },
  ];
  const movedForward = reorderBookmarks(sample, 'a', 'c');
  assert.deepEqual(
    movedForward.map((b) => b.id),
    ['b', 'c', 'a']
  );

  const movedBack = reorderBookmarks(sample, 'c', 'a');
  assert.deepEqual(
    movedBack.map((b) => b.id),
    ['c', 'a', 'b']
  );

  // Unknown IDs return array untouched
  assert.deepEqual(
    reorderBookmarks(sample, 'missing', 'a').map((b) => b.id),
    ['a', 'b', 'c']
  );
});

test('parseExtensionManifest validates MV3/MV2 manifests and rejects invalid payloads', () => {
  const mv3 = parseExtensionManifest(
    JSON.stringify({
      manifest_version: 3,
      name: 'Privacy Helper',
      version: '1.2.3',
      description: 'Cleans noisy page elements.',
      permissions: ['activeTab', 'storage'],
      host_permissions: ['https://example.com/*'],
    }),
    'privacy-helper/manifest.json'
  );
  assert.equal(mv3.error, null);
  assert.ok(mv3.extension);
  assert.equal(mv3.extension.name, 'Privacy Helper');
  assert.equal(mv3.extension.manifestVersion, 3);
  assert.equal(mv3.extension.source, 'unpacked');
  assert.deepEqual(mv3.extension.permissions, ['activeTab', 'storage']);
  assert.deepEqual(mv3.extension.hostPermissions, ['https://example.com/*']);

  const mv2 = parseExtensionManifest(
    JSON.stringify({
      manifest_version: 2,
      name: 'Legacy Reader',
      version: '0.4.0',
      permissions: ['tabs', 'https://*.example.org/*', '<all_urls>'],
    })
  );
  assert.equal(mv2.error, null);
  assert.ok(mv2.extension);
  assert.equal(mv2.extension.manifestVersion, 2);
  assert.deepEqual(mv2.extension.permissions, ['tabs']);
  assert.deepEqual(mv2.extension.hostPermissions, ['https://*.example.org/*', '<all_urls>']);
  assert.equal(hasElevatedPermissions(mv2.extension), true);

  assert.ok(parseExtensionManifest('{not json').error);
  assert.ok(parseExtensionManifest('[]').error);
  assert.ok(
    parseExtensionManifest(JSON.stringify({ manifest_version: 1, name: 'Old', version: '1.0' })).error
  );
  assert.ok(
    parseExtensionManifest(JSON.stringify({ manifest_version: 3, version: '1.0' })).error
  );
  assert.ok(
    parseExtensionManifest(JSON.stringify({ manifest_version: 3, name: 'NoVer' })).error
  );
});

test('extension state helpers toggle, pin, remove safely, and start empty for user-only installs', () => {
  const defaults = createDefaultStore();
  assert.equal(defaults.settings.theme, 'diynosk-crimson');
  assert.equal(defaults.settings.accentColor, '#C81E45');
  assert.ok(THEME_SWATCHES.some((s) => s.id === 'diynosk-crimson'));
  assert.equal(BUILTIN_EXTENSIONS.length, 0);
  assert.equal(defaults.extensions?.length, 0);
  assert.equal(isExtensionEffectActive(defaults.extensions, 'cookie-reject'), false);
  assert.equal(isExtensionEffectActive(defaults.extensions, 'dark-reader'), false);

  const sampleList = [
    {
      id: 'ext-dark-reader',
      name: 'Dark Reader Lite',
      version: '1.0.0',
      description: 'Test',
      manifestVersion: 3 as const,
      enabled: false,
      pinned: true,
      source: 'builtin' as const,
      permissions: [],
      hostPermissions: [],
      accent: '#C81E45',
      effectKey: 'dark-reader' as const,
    },
    {
      id: 'ext-unpacked-demo',
      name: 'Demo',
      version: '1.0.0',
      description: 'Test',
      manifestVersion: 3 as const,
      enabled: true,
      pinned: true,
      source: 'unpacked' as const,
      permissions: [],
      hostPermissions: [],
      accent: '#C81E45',
    },
  ];

  const toggled = toggleExtensionById(sampleList, 'ext-dark-reader');
  assert.equal(isExtensionEffectActive(toggled, 'dark-reader'), true);

  const unpinned = toggleExtensionPinById(toggled, 'ext-dark-reader');
  assert.equal(unpinned.find((e) => e.id === 'ext-dark-reader')?.pinned, false);

  // Built-in source entries cannot be removed accidentally
  assert.equal(
    removeExtensionById(unpinned, 'ext-dark-reader').some((e) => e.id === 'ext-dark-reader'),
    true
  );

  // Unpacked extensions can be removed cleanly
  assert.equal(
    removeExtensionById(unpinned, 'ext-unpacked-demo').some((e) => e.id === 'ext-unpacked-demo'),
    false
  );
});

test('chromeStore extracts valid 32-char IDs, builds CRX3 URLs, and rejects unsafe inputs', () => {
  const validId = 'ddkjiahejlhfcafbddmgiahcphecmpfh';
  assert.equal(extractChromeExtensionId(validId), validId);
  assert.equal(extractChromeExtensionId(validId.toUpperCase()), validId);
  assert.equal(
    extractChromeExtensionId(`https://chromewebstore.google.com/detail/ublock-origin-lite/${validId}?hl=en`),
    validId
  );
  assert.equal(
    extractChromeExtensionId(`https://chrome.google.com/webstore/detail/ublock-origin-lite/${validId}`),
    validId
  );

  // Reject wrong hosts, invalid alphabet (q-z), or short IDs
  assert.equal(extractChromeExtensionId(`https://evil.example/detail/foo/${validId}`), null);
  assert.equal(extractChromeExtensionId('zzzziahejlhfcafbddmgiahcphecmpfh'), null);
  assert.equal(extractChromeExtensionId('shortid'), null);

  assert.equal(
    extractNameFromStoreUrl(`https://chromewebstore.google.com/detail/dark-reader/${validId}`),
    'Dark Reader'
  );
  assert.equal(
    extractNameFromStoreUrl(`https://chromewebstore.google.com/detail/${validId}`),
    null
  );

  const crxUrl = buildCrxDownloadUrl(validId);
  assert.ok(crxUrl.startsWith('https://clients2.google.com/service/update2/crx?'));
  assert.ok(crxUrl.includes('acceptformat=crx2,crx3'));
  assert.ok(crxUrl.includes(encodeURIComponent(`id=${validId}&installsource=ondemand&uc`)));
  assert.throws(() => buildCrxDownloadUrl('not-valid'));

  assert.equal(buildChromeStoreUrl(validId), `https://chromewebstore.google.com/detail/${validId}`);

  // Curated catalog IDs must all pass strict Chrome Web Store regex validation
  for (const item of CHROME_STORE_FEATURED) {
    assert.equal(extractChromeExtensionId(item.storeId), item.storeId);
  }

  const built = createWebStoreExtensionItem(validId);
  assert.equal(built.error, null);
  assert.equal(built.extension?.source, 'webstore');
  assert.equal(built.extension?.storeId, validId);
  assert.ok(built.fileName?.endsWith('.crx'));
  assert.ok(createWebStoreExtensionItem('invalid-input').error);
});

test('validateCrxHeader verifies CRX3, CRX2, and ZIP magic bytes safely', () => {
  // Valid CRX3 header: 'Cr24' + version 3 (LE) + headerLen 4 (LE) + header + payload
  const crx3 = new ArrayBuffer(32);
  const v3 = new DataView(crx3);
  new Uint8Array(crx3).set([0x43, 0x72, 0x32, 0x34], 0);
  v3.setUint32(4, 3, true);
  v3.setUint32(8, 4, true);
  const res3 = validateCrxHeader(crx3);
  assert.equal(res3.valid, true);
  assert.equal(res3.format, 'crx3');
  assert.equal(res3.headerBytes, 16);

  // Valid CRX2 header: 'Cr24' + version 2 (LE) + pubKeyLen 4 + sigLen 4 + data
  const crx2 = new ArrayBuffer(40);
  const v2 = new DataView(crx2);
  new Uint8Array(crx2).set([0x43, 0x72, 0x32, 0x34], 0);
  v2.setUint32(4, 2, true);
  v2.setUint32(8, 4, true);
  v2.setUint32(12, 4, true);
  const res2 = validateCrxHeader(crx2);
  assert.equal(res2.valid, true);
  assert.equal(res2.format, 'crx2');
  assert.equal(res2.headerBytes, 24);

  // Valid ZIP magic header: PK\x03\x04
  const zip = new ArrayBuffer(20);
  new Uint8Array(zip).set([0x50, 0x4b, 0x03, 0x04], 0);
  const resZip = validateCrxHeader(zip);
  assert.equal(resZip.valid, true);
  assert.equal(resZip.format, 'zip');

  // Corrupt CRX3 header exceeding file length & unknown magic bytes
  const badLen = new ArrayBuffer(20);
  const vBad = new DataView(badLen);
  new Uint8Array(badLen).set([0x43, 0x72, 0x32, 0x34], 0);
  vBad.setUint32(4, 3, true);
  vBad.setUint32(8, 999, true);
  assert.equal(validateCrxHeader(badLen).valid, false);
  assert.equal(validateCrxHeader(new ArrayBuffer(4)).valid, false);
  assert.equal(validateCrxHeader(new ArrayBuffer(20)).valid, false);
});

test('download manager helpers format metrics and transition states cleanly', () => {
  assert.equal(formatTransferSpeed(0), '—');
  assert.equal(formatTransferSpeed(512), '512 B/s');
  assert.equal(formatTransferSpeed(256 * 1024), '256 KB/s');
  assert.equal(formatTransferSpeed(2.5 * 1024 * 1024), '2.5 MB/s');

  assert.equal(formatEta(10_000, 10_000, 1000), 'Finishing…');
  assert.equal(formatEta(10_000, 0, 1000), '10s left');
  assert.equal(formatEta(125_000, 0, 1000), '2m 5s left');
  assert.equal(formatEta(undefined, 0, 0), 'Calculating…');

  assert.equal(getFileCategory('ublock.crx'), 'extension');
  assert.equal(getFileCategory('archive.tar.gz'), 'archive');
  assert.equal(getFileCategory('report.pdf'), 'document');
  assert.equal(getFileCategory('setup.exe'), 'binary');
  assert.equal(extractFileNameFromUrl('https://example.com/files/my%20app.zip'), 'my app.zip');
  assert.equal(isValidDownloadUrl('https://example.com/a.zip'), true);
  assert.equal(isValidDownloadUrl('javascript:alert(1)'), false);

  const dl = createTrackedDownload({
    url: 'https://example.com/release.zip',
    fileName: 'release.zip',
    totalBytes: 2_000_000,
    sourceLabel: 'example.com',
  });
  assert.equal(dl.status, 'downloading');
  assert.equal(getDownloadProgressPercent(dl), 0);

  // Advance one tick -> progresses while remaining downloading
  const ticked = advanceDownloadTick([dl], 250, 1);
  assert.ok((ticked[0].receivedBytes ?? 0) > 0);
  assert.ok(computeAggregateSpeed(ticked) > 0);

  // Pause stops speed and prevents further ticks from advancing
  const paused = pauseDownloadById(ticked, dl.id);
  assert.equal(paused[0].status, 'paused');
  assert.equal(paused[0].speedBytesPerSec, 0);
  assert.equal(computeAggregateSpeed(paused), 0);
  const pausedBytes = paused[0].receivedBytes;
  assert.equal(advanceDownloadTick(paused, 1000, 2)[0].receivedBytes, pausedBytes);

  // Resume and finish
  const resumed = resumeDownloadById(paused, dl.id);
  assert.equal(resumed[0].status, 'downloading');
  const finished = advanceDownloadTick(resumed, 2000, 3);
  assert.equal(finished[0].status, 'completed');
  assert.equal(getDownloadProgressPercent(finished[0]), 100);
  assert.equal(clearCompletedDownloads(finished).length, 0);

  // Cancel and retry reset cleanly
  const canceled = cancelDownloadById([dl], dl.id);
  assert.equal(canceled[0].status, 'canceled');
  const retried = retryDownloadById(canceled, dl.id);
  assert.equal(retried[0].status, 'downloading');
  assert.equal(retried[0].receivedBytes, 0);
});

test('formatDownloadDateHeading and groupDownloadsByDate bucket downloads cleanly', () => {
  const nowMs = new Date(2026, 11, 27, 15, 0, 0).getTime(); // Dec 27, 2026 local
  const todayItem = new Date(2026, 11, 27, 9, 30, 0).getTime();
  const yesterdayItem = new Date(2026, 11, 26, 22, 15, 0).getTime();
  const olderItem = new Date(2026, 11, 13, 12, 0, 0).getTime();

  assert.equal(formatDownloadDateHeading(todayItem, nowMs), 'Today');
  assert.equal(formatDownloadDateHeading(yesterdayItem, nowMs), 'Yesterday');
  assert.equal(formatDownloadDateHeading(olderItem, nowMs), 'December 13, 2026');

  const items = [
    {
      id: 'd1',
      fileName: 'latest.zip',
      path: 'Downloads/latest.zip',
      url: 'https://example.com/latest.zip',
      receivedBytes: 100,
      totalBytes: 100,
      status: 'completed' as const,
      startedAt: todayItem,
    },
    {
      id: 'd2',
      fileName: 'second-today.pdf',
      path: 'Downloads/second-today.pdf',
      url: 'https://example.com/second-today.pdf',
      receivedBytes: 50,
      totalBytes: 50,
      status: 'completed' as const,
      startedAt: todayItem - 60_000,
    },
    {
      id: 'd3',
      fileName: 'yesterday.exe',
      path: 'Downloads/yesterday.exe',
      url: 'https://example.com/yesterday.exe',
      receivedBytes: 0,
      totalBytes: 200,
      status: 'canceled' as const,
      startedAt: yesterdayItem,
    },
    {
      id: 'd4',
      fileName: 'older.html',
      path: 'Downloads/older.html',
      url: 'https://example.com/older.html',
      receivedBytes: 10,
      totalBytes: 10,
      status: 'completed' as const,
      startedAt: olderItem,
    },
  ];

  const groups = groupDownloadsByDate(items, nowMs);
  assert.equal(groups.length, 3);
  assert.equal(groups[0].label, 'Today');
  assert.deepEqual(groups[0].items.map((i) => i.id), ['d1', 'd2']);
  assert.equal(groups[1].label, 'Yesterday');
  assert.deepEqual(groups[1].items.map((i) => i.id), ['d3']);
  assert.equal(groups[2].label, 'December 13, 2026');
  assert.deepEqual(groups[2].items.map((i) => i.id), ['d4']);
});

test('stripLegacySeedData clears demo seeds once while preserving real user items', () => {
  const dirty = createDefaultStore();
  dirty.totalBlocked = 16;
  dirty.bookmarks = [
    { id: 'bm-rust', title: 'Rust', url: 'https://www.rust-lang.org/', createdAt: 1 },
    { id: 'bm-user', title: 'My Site', url: 'https://mysite.org/', createdAt: 2 },
  ];
  dirty.pinnedSites = [
    { id: 'pin-github', title: 'GitHub', url: 'https://github.com/', accent: '#4B5563' },
    { id: 'pin-user', title: 'Docs', url: 'https://docs.mysite.org/', accent: '#C81E45' },
  ];
  const cleaned = stripLegacySeedData(dirty);
  assert.equal(cleaned.totalBlocked, 0);
  assert.deepEqual(cleaned.bookmarks.map((b) => b.id), ['bm-user']);
  assert.deepEqual(cleaned.pinnedSites.map((p) => p.id), ['pin-user']);
});

test('computeMostVisitedSites ranks real history hosts excluding pinned sites', () => {
  const history = [
    { id: '1', title: 'Alpha', url: 'https://alpha.org/a', visitedAt: 100 },
    { id: '2', title: 'Alpha Home', url: 'https://alpha.org/', visitedAt: 200 },
    { id: '3', title: 'Beta', url: 'https://beta.org/', visitedAt: 300 },
    { id: '4', title: 'Pinned', url: 'https://pinned.org/', visitedAt: 400 },
  ];
  const pins = [{ id: 'p1', title: 'Pinned', url: 'https://pinned.org/', accent: '#C81E45' }];
  const top = computeMostVisitedSites(history, pins, 4);
  assert.deepEqual(top.map((s) => s.host), ['alpha.org', 'beta.org']);
  assert.equal(top[0].visits, 2);
});
