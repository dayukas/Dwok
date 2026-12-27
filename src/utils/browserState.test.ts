import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampZoom,
  countFindMatches,
  createDefaultStore,
  cycleTabId,
  resolveSitePermission,
  sortTabsPinnedFirst,
  stepZoom,
} from './browserState.ts';
import { TabMeta } from '../types/browser.ts';
import { maybeUpgradeHttps } from './url.ts';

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

test('default settings reflect Chrome Dark topbar and Brave Shields baseline', () => {
  const store = createDefaultStore();
  assert.equal(store.settings.theme, 'chrome-dark');
  assert.equal(store.settings.tabLayout, 'topbar');
  assert.equal(store.settings.bookmarksBarVisible, true);
  assert.equal(store.settings.fingerprintProtection, 'standard');
  assert.equal(store.settings.httpsUpgrade, true);
  assert.equal(store.settings.activeProfile, 'Default');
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

test('cycleTabId wraps cleanly in both directions', () => {
  const tabs = [makeTab('t1'), makeTab('t2'), makeTab('t3')];
  assert.equal(cycleTabId(tabs, 't3', 1), 't1');
  assert.equal(cycleTabId(tabs, 't1', -1), 't3');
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
