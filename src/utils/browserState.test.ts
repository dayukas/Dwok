import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildOmniboxSuggestions,
  clampZoom,
  closeOtherTabs,
  closeTabsToLeft,
  closeTabsToRight,
  collectUniqueBookmarkableTabs,
  buildSettingsBackupPayload,
  countFindMatches,
  createDefaultStore,
  cycleTabId,
  deriveFingerprintSeed,
  estimateReadingMinutes,
  filterCutoffForTimeRange,
  findDuplicateTabIds,
  formatAllTabUrls,
  formatMarkdownLink,
  reorderTabs,
  resolveSitePermission,
  sanitizeRestoredSession,
  sanitizeSavedSessions,
  sanitizeSettingsBackup,
  sortTabsByDomain,
  sortTabsPinnedFirst,
  stepZoom,
  toggleHostInList,
} from './browserState.ts';
import {
  evaluateUrlShields,
  FILTER_LIST_CATALOG,
  getBlockedDomainForUrl,
  isHostPaused,
  normalizeDomainRule,
  parseFilterListFile,
} from './adblock.ts';
import {
  exportBookmarksToJson,
  exportBookmarksToNetscapeHtml,
  parseImportedBookmarks,
} from './bookmarksCodec.ts';
import { TabMeta } from '../types/browser.ts';
import { maybeUpgradeHttps, stripTrackingParams } from './url.ts';

function makeTab(id: string, overrides: Partial<TabMeta> = {}): TabMeta {
  return {
    id,
    webviewLabel: id,
    title: id,
    url: 'https://example.com',
    favicon: null,
    isLoading: false,
    isInternal: false,
    blockedCount: 0,
    isPinned: false,
    isMuted: false,
    isPrivate: false,
    zoomLevel: 1,
    ...overrides,
  };
}

test('default settings reflect Diynosk Crimson topbar and Shields privacy baseline', () => {
  const store = createDefaultStore();
  assert.equal(store.settings.theme, 'diynosk-crimson');
  assert.equal(store.settings.tabLayout, 'topbar');
  assert.equal(store.settings.bookmarksBarVisible, true);
  assert.equal(store.settings.fingerprintProtection, 'standard');
  assert.equal(store.settings.httpsUpgrade, true);
  assert.equal(store.settings.stripTrackingParams, true);
  assert.equal(store.settings.memorySaverEnabled, true);
  assert.equal(store.settings.searchEngine, 'brave');
  assert.equal(store.settings.showDownloadsButton, false);
  assert.equal(store.settings.globalPrivacyControl, true);
  assert.equal(store.settings.passwordAutofillEnabled, true);
  assert.equal(store.settings.vaultAutoLockMinutes, 10);
  assert.equal(store.settings.startupBehavior, 'restore');
  assert.equal(store.settings.closeWindowOnLastTab, true);
  assert.equal(store.settings.deAmpEnabled, true);
  assert.equal(store.settings.forgetfulBrowsing, false);
  assert.equal(store.settings.speedreaderAutoEnabled, false);
  assert.equal(store.settings.activeProfile, 'Default');
  assert.equal(store.totalBlocked, 0);
  assert.equal(store.pinnedSites.length, 0);
  assert.equal(store.bookmarks.length, 0);
  assert.equal(store.history.length, 0);
});

test('zoom clamping and stepping obey 50%..200% range', () => {
  assert.equal(clampZoom(0.1), 0.5);
  assert.equal(clampZoom(4.5), 2.0);
  assert.equal(stepZoom(1.0, 1), 1.1);
  assert.equal(stepZoom(1.0, -1), 0.9);
  assert.equal(stepZoom(2.0, 1), 2.0);
  assert.equal(stepZoom(0.5, -1), 0.5);
});

test('sortTabsPinnedFirst keeps pinned tabs first in relative order', () => {
  const tabs = [
    makeTab('a', { isPinned: false }),
    makeTab('b', { isPinned: true }),
    makeTab('c', { isPinned: false }),
    makeTab('d', { isPinned: true }),
  ];
  const sorted = sortTabsPinnedFirst(tabs).map((t) => t.id);
  assert.deepEqual(sorted, ['b', 'd', 'a', 'c']);
});

test('cycleTabId wraps cleanly in visual pinned-first order', () => {
  const tabs = [
    makeTab('unpinned-1', { isPinned: false }),
    makeTab('pinned-1', { isPinned: true }),
    makeTab('unpinned-2', { isPinned: false }),
  ];
  assert.equal(cycleTabId(tabs, 'pinned-1', 1), 'unpinned-1');
  assert.equal(cycleTabId(tabs, 'unpinned-2', 1), 'pinned-1');
  assert.equal(cycleTabId(tabs, 'pinned-1', -1), 'unpinned-2');
});

test('reorderTabs moves within section and protects pinned boundary', () => {
  const tabs = [
    makeTab('p1', { isPinned: true }),
    makeTab('a'),
    makeTab('b'),
    makeTab('c'),
  ];
  assert.deepEqual(
    reorderTabs(tabs, 'c', 'a').map((t) => t.id),
    ['p1', 'c', 'a', 'b']
  );
  // Cannot drag unpinned tab across pinned boundary
  assert.deepEqual(
    reorderTabs(tabs, 'c', 'p1').map((t) => t.id),
    ['p1', 'a', 'b', 'c']
  );
});

test('closeOtherTabs and closeTabsToRight always preserve pinned tabs', () => {
  const tabs = [
    makeTab('p1', { isPinned: true }),
    makeTab('a'),
    makeTab('b'),
    makeTab('c'),
  ];
  assert.deepEqual(
    closeOtherTabs(tabs, 'b').map((t) => t.id),
    ['p1', 'b']
  );
  assert.deepEqual(
    closeTabsToRight(tabs, 'b').map((t) => t.id),
    ['p1', 'a', 'b']
  );
});

test('resolveSitePermission defaults to zero-trust deny on unseen origins', () => {
  const rule = resolveSitePermission([], 'https://unknown.example');
  assert.equal(rule.camera, 'deny');
  assert.equal(rule.microphone, 'deny');
  assert.equal(rule.location, 'deny');
  assert.equal(rule.notifications, 'deny');

  const custom = resolveSitePermission(
    [
      {
        origin: 'https://meet.example',
        camera: 'allow',
        microphone: 'ask',
        location: 'deny',
        notifications: 'deny',
      },
    ],
    'https://meet.example'
  );
  assert.equal(custom.camera, 'allow');
  assert.equal(custom.microphone, 'ask');
});

test('countFindMatches counts case-insensitive occurrences accurately', () => {
  assert.equal(countFindMatches('Rust and rust-lang and RUST', 'rust'), 3);
  assert.equal(countFindMatches('Diynosk Browser', '   '), 0);
});

test('maybeUpgradeHttps upgrades public HTTP URLs while sparing localhost', () => {
  assert.equal(maybeUpgradeHttps('http://example.com/docs', true), 'https://example.com/docs');
  assert.equal(maybeUpgradeHttps('http://localhost:3000/app', true), 'http://localhost:3000/app');
  assert.equal(maybeUpgradeHttps('http://127.0.0.1:8080/', true), 'http://127.0.0.1:8080/');
  assert.equal(maybeUpgradeHttps('http://example.com', false), 'http://example.com');
});

test('stripTrackingParams removes ad/UTM parameters while keeping real params', () => {
  const res = stripTrackingParams(
    'https://example.com/post?id=42&utm_source=news&fbclid=abc&gclid=xyz&page=2',
    true
  );
  assert.equal(res.url, 'https://example.com/post?id=42&page=2');
  assert.equal(res.strippedCount, 3);

  const off = stripTrackingParams('https://example.com/?utm_campaign=x', false);
  assert.equal(off.strippedCount, 0);
});

test('adblock normalizes rules, respects @@ allowlist, avoids suffix false positives, and supports per-site pause', () => {
  assert.equal(normalizeDomainRule('||Ads.Example.com^'), 'ads.example.com');
  assert.equal(normalizeDomainRule('https://www.tracker.test/path'), 'tracker.test');
  assert.equal(normalizeDomainRule('@@allow.example.com'), '@@allow.example.com');
  assert.equal(normalizeDomainRule('not a domain'), '');

  assert.equal(
    getBlockedDomainForUrl('https://stats.g.doubleclick.net/collect', true, []),
    'doubleclick.net'
  );
  assert.equal(
    getBlockedDomainForUrl('https://mydoubleclick.net/home', true, []),
    null
  );
  assert.equal(
    evaluateUrlShields(
      'https://stats.doubleclick.net/a.js',
      true,
      ['@@doubleclick.net']
    ).isAllowlisted,
    true
  );
  assert.equal(isHostPaused('https://sub.news.example/article', ['news.example']), true);
  assert.equal(
    getBlockedDomainForUrl('https://stats.doubleclick.net/a.js', true, [], ['doubleclick.net']),
    null
  );
});

test('bookmarks codec round-trips Netscape HTML and JSON while blocking dangerous schemes', () => {
  const sample = [
    {
      id: '1',
      title: 'Rust & Cargo',
      url: 'https://www.rust-lang.org/',
      createdAt: 1735200000000,
    },
    {
      id: '2',
      title: 'Evil',
      url: 'javascript:alert(1)',
      createdAt: 1735200000000,
    },
  ];
  const html = exportBookmarksToNetscapeHtml(sample);
  assert.ok(html.includes('Rust &amp; Cargo'));
  assert.ok(!html.includes('javascript:'));

  const parsedHtml = parseImportedBookmarks(html);
  assert.equal(parsedHtml.length, 1);
  assert.equal(parsedHtml[0].title, 'Rust & Cargo');
  assert.equal(parsedHtml[0].url, 'https://www.rust-lang.org/');

  const json = exportBookmarksToJson(sample);
  const parsedJson = parseImportedBookmarks(json);
  assert.equal(parsedJson.length, 1);
  assert.equal(parsedJson[0].url, 'https://www.rust-lang.org/');
});

test('buildOmniboxSuggestions prioritizes direct URL/search, open tabs, bookmarks, and history', () => {
  const tabs = [makeTab('t1', { title: 'Tauri Docs', url: 'https://v2.tauri.app/' })];
  const bookmarks = [
    { id: 'b1', title: 'Rust Book', url: 'https://doc.rust-lang.org/', createdAt: 1 },
  ];
  const history = [
    { id: 'h1', title: 'Rust Crates', url: 'https://crates.io/', visitedAt: 1 },
  ];
  const matches = buildOmniboxSuggestions('rust', tabs, bookmarks, history, 'brave');
  assert.equal(matches[0].kind, 'search');
  assert.equal(matches.some((m) => m.kind === 'bookmark' && m.title === 'Rust Book'), true);

  const tabMatch = buildOmniboxSuggestions('tauri', tabs, bookmarks, history, 'duckduckgo');
  assert.equal(tabMatch.some((m) => m.kind === 'tab' && m.tabId === 't1'), true);
});

test('deriveFingerprintSeed is deterministic and filterCutoffForTimeRange returns valid thresholds', () => {
  assert.equal(deriveFingerprintSeed('Work'), deriveFingerprintSeed('work'));
  assert.notEqual(deriveFingerprintSeed('Work'), deriveFingerprintSeed('Research'));

  const now = 1_700_000_000_000;
  assert.equal(filterCutoffForTimeRange('all', now), 0);
  assert.equal(filterCutoffForTimeRange('hour', now), now - 3_600_000);
  assert.equal(filterCutoffForTimeRange('day', now), now - 86_400_000);
});

test('parseFilterListFile parses ABP and hosts lists while skipping comments and invalid lines', () => {
  const raw = [
    '! Title: Custom List',
    '# Comment line',
    '[Adblock Plus 2.0]',
    '||ads.example.com^',
    '@@allow.example.com',
    '0.0.0.0 tracker.example.net',
    '127.0.0.1 pixel.example.org',
    'ads.example.com',
    'not a valid rule',
  ].join('\n');

  assert.deepEqual(parseFilterListFile(raw), [
    'ads.example.com',
    '@@allow.example.com',
    'tracker.example.net',
    'pixel.example.org',
  ]);

  const ids = FILTER_LIST_CATALOG.map((l) => l.id);
  assert.ok(ids.includes('cryptomining-block'));
  assert.ok(ids.includes('regional-telemetry'));
  assert.equal(
    getBlockedDomainForUrl('https://cdn.coinhive.com/lib.js', true, []),
    'coinhive.com'
  );
});

test('sanitizeRestoredSession filters private/unsafe URLs, deduplicates IDs, cleans groups, and keeps valid activeSpaceId', () => {
  const result = sanitizeRestoredSession({
    tabs: [
      { id: 't1', webviewLabel: 't1', title: 'Rust', url: 'https://www.rust-lang.org/', isPrivate: false, groupId: 'g1' },
      { id: 't1', webviewLabel: 't1', title: 'Dup', url: 'https://example.com/', isPrivate: false },
      { id: 't2', webviewLabel: 't2', title: 'Priv', url: 'https://secret.example/', isPrivate: true },
      { id: 't3', webviewLabel: 't3', title: 'Bad', url: 'javascript:alert(1)', isPrivate: false },
      { id: 't4', webviewLabel: 't4', title: 'Tauri', url: 'https://v2.tauri.app/', isPrivate: false, groupId: 'missing' },
    ],
    groups: [
      { id: 'g1', name: 'Dev', color: 'rose', collapsed: false },
      { id: 'g1', name: 'Dup', color: 'blue', collapsed: true },
    ],
    activeTabId: 't2',
    activeSpaceId: 'work',
  });
  assert.ok(result);
  assert.deepEqual(result.tabs.map((t) => t.id), ['t1', 't4']);
  assert.equal(result.tabs[0].groupId, 'g1');
  assert.equal(result.tabs[1].groupId, null);
  assert.equal(result.groups.length, 1);
  assert.equal(result.activeTabId, 't1');
  assert.equal(result.activeSpaceId, 'work');
  assert.equal(sanitizeRestoredSession(null), null);
  assert.equal(sanitizeRestoredSession({ tabs: [] }), null);
});

test('toggleHostInList normalizes, deduplicates, adds, and removes hosts cleanly', () => {
  const added = toggleHostInList(undefined, 'https://Example.COM/page');
  assert.deepEqual(added, ['example.com']);
  const second = toggleHostInList(added, 'docs.rs');
  assert.deepEqual(second, ['example.com', 'docs.rs']);
  const removed = toggleHostInList(second, 'EXAMPLE.com');
  assert.deepEqual(removed, ['docs.rs']);
});

test('estimateReadingMinutes enforces 1 min floor and scales with word count', () => {
  assert.equal(estimateReadingMinutes('short text'), 1);
  const mediumText = Array.from({ length: 650 }, () => 'word').join(' ');
  assert.equal(estimateReadingMinutes(mediumText), 3);
  const longText = Array.from({ length: 720 }, () => 'word').join(' ');
  assert.equal(estimateReadingMinutes(longText), 4);
});

test('countFindMatches respects matchCase and wholeWord options', () => {
  assert.equal(countFindMatches('Rust rust rustic RUST', 'rust'), 4);
  assert.equal(countFindMatches('Rust rust rustic RUST', 'rust', { matchCase: true }), 2);
  assert.equal(countFindMatches('Rust rust rustic RUST', 'rust', { wholeWord: true }), 3);
  assert.equal(
    countFindMatches('Rust rust rustic RUST', 'rust', { matchCase: true, wholeWord: true }),
    1
  );
});

test('findDuplicateTabIds preserves pinned, active, and earliest tabs', () => {
  const tabs = [
    makeTab('t1', { url: 'https://example.com/' }),
    makeTab('t2', { url: 'https://example.com' }),
    makeTab('t3', { url: 'https://example.com/', isPinned: true }),
    makeTab('t4', { url: 'https://other.example/' }),
    makeTab('t5', { url: 'https://other.example/' }),
  ];
  assert.deepEqual(findDuplicateTabIds(tabs, 't5'), ['t1', 't2', 't4']);
});

test('formatAllTabUrls returns deduplicated clean URLs skipping internal and private tabs', () => {
  const tabs = [
    makeTab('t1', { url: 'diynosk://newtab', isInternal: true }),
    makeTab('t2', { url: 'https://example.com/?utm_source=x' }),
    makeTab('t3', { url: 'https://example.com/' }),
    makeTab('t4', { url: 'https://secret.example/', isPrivate: true }),
    makeTab('t5', { url: 'https://v2.tauri.app/' }),
  ];
  const out = formatAllTabUrls(tabs, (u) => u.replace(/\?.*$/, ''));
  assert.equal(out, 'https://example.com/\nhttps://v2.tauri.app/');
});

test('sanitizeSavedSessions and settings backup helpers validate safely and strip unsafe data', () => {
  const sessions = sanitizeSavedSessions([
    {
      id: 's1',
      name: 'Research',
      createdAt: 100,
      tabs: [
        { title: 'Rust', url: 'https://www.rust-lang.org/' },
        { title: 'Bad', url: 'javascript:alert(1)' },
      ],
    },
    { id: 's2', name: 'Empty', tabs: [] },
  ]);
  assert.equal(sessions.length, 1);
  assert.equal(sessions[0].tabs.length, 1);

  const store = createDefaultStore();
  store.settings.accentColor = '#10B981';
  const payload = buildSettingsBackupPayload(store);
  const parsed = sanitizeSettingsBackup(payload);
  assert.ok(parsed?.settings);
  assert.equal(parsed?.settings?.accentColor, '#10B981');
  assert.equal(sanitizeSettingsBackup({ app: 'other', settings: {} }), null);
});

test('closeTabsToLeft preserves pinned tabs, pivot tab, and tabs to the right', () => {
  const tabs = [
    makeTab('p1', { isPinned: true }),
    makeTab('t1'),
    makeTab('t2'),
    makeTab('t3'),
  ];
  const kept = closeTabsToLeft(tabs, 't2').map((t) => t.id);
  assert.deepEqual(kept, ['p1', 't2', 't3']);
});

test('sortTabsByDomain keeps pinned tabs first and sorts web tabs by host then title', () => {
  const tabs = [
    makeTab('p1', { isPinned: true, url: 'https://zeta.example/' }),
    makeTab('t1', { url: 'diynosk://newtab', isInternal: true, title: 'New Tab' }),
    makeTab('t2', { url: 'https://z.example/', title: 'Z' }),
    makeTab('t3', { url: 'https://a.example/', title: 'B' }),
    makeTab('t4', { url: 'https://a.example/', title: 'A' }),
  ];
  const sorted = sortTabsByDomain(tabs).map((t) => t.id);
  assert.deepEqual(sorted, ['p1', 't4', 't3', 't2', 't1']);
});

test('formatMarkdownLink escapes brackets and uses clean URL', () => {
  const out = formatMarkdownLink(
    'Docs [v2]',
    'https://example.com/guide?utm_source=x',
    (u) => u.replace(/\?.*$/, '')
  );
  assert.equal(out, '[Docs \\[v2\\]](https://example.com/guide)');
});

test('collectUniqueBookmarkableTabs skips internal, private, and already bookmarked URLs', () => {
  const tabs = [
    makeTab('t1', { url: 'diynosk://newtab', isInternal: true }),
    makeTab('t2', { url: 'https://secret.example/', isPrivate: true }),
    makeTab('t3', { url: 'https://example.com/?utm_source=a', title: 'Example' }),
    makeTab('t4', { url: 'https://example.com/', title: 'Example Dup' }),
    makeTab('t5', { url: 'https://v2.tauri.app/', title: 'Tauri' }),
  ];
  const existing = [{ id: 'b1', title: 'Example', url: 'https://example.com/', createdAt: 1 }];
  const collected = collectUniqueBookmarkableTabs(tabs, existing, (u) => u.replace(/\?.*$/, ''));
  assert.deepEqual(collected, [{ title: 'Tauri', url: 'https://v2.tauri.app/' }]);
});

test('buildOmniboxSuggestions prepends calc suggestion for arithmetic queries', () => {
  const suggestions = buildOmniboxSuggestions('12 * 4', [], [], [], 'brave');
  assert.equal(suggestions[0]?.kind, 'calc');
  assert.equal(suggestions[0]?.title, '= 48');
});



