import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildOmniboxSuggestions,
  clampZoom,
  closeOtherTabs,
  closeTabsToRight,
  countFindMatches,
  createDefaultStore,
  cycleTabId,
  deriveFingerprintSeed,
  filterCutoffForTimeRange,
  reorderTabs,
  resolveSitePermission,
  sortTabsPinnedFirst,
  stepZoom,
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
  assert.equal(store.settings.startupBehavior, 'newtab');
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
