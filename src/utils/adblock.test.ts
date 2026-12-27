import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getBlockedDomainForUrl,
  matchesDomainRule,
  normalizeDomainRule,
} from './adblock';

test('matchesDomainRule matches exact hosts and subdomains without false suffixes', () => {
  assert.equal(matchesDomainRule('doubleclick.net', 'doubleclick.net'), true);
  assert.equal(matchesDomainRule('stats.g.doubleclick.net', 'doubleclick.net'), true);
  assert.equal(matchesDomainRule('notdoubleclick.net', 'doubleclick.net'), false);
});

test('getBlockedDomainForUrl respects toggle and custom domain rules', () => {
  assert.equal(
    getBlockedDomainForUrl('https://pagead2.googlesyndication.com/ad.js', true, []),
    'googlesyndication.com'
  );
  assert.equal(
    getBlockedDomainForUrl('https://pagead2.googlesyndication.com/ad.js', false, []),
    null
  );
  assert.equal(
    getBlockedDomainForUrl('https://metrics.mytracker.test/ping', true, ['mytracker.test']),
    'mytracker.test'
  );
});

test('normalizeDomainRule extracts clean lowercase hostnames', () => {
  assert.equal(normalizeDomainRule('https://www.Ads.Example.com/path'), 'ads.example.com');
  assert.equal(normalizeDomainRule('  Tracker.IO/  '), 'tracker.io');
});
