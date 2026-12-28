import assert from 'node:assert/strict';
import test from 'node:test';
import {
  deAmpUrl,
  getCleanUrl,
  getFaviconCandidates,
  isLikelyArticleUrl,
} from './url';

test('getFaviconCandidates returns resilient HTTPS candidates for web URLs', () => {
  const candidates = getFaviconCandidates('https://github.com/dayukas/Dwok');
  assert.equal(candidates.length, 3);
  assert.equal(
    candidates[0],
    'https://www.google.com/s2/favicons?domain=github.com&sz=64'
  );
  assert.equal(candidates[1], 'https://icons.duckduckgo.com/ip3/github.com.ico');
  assert.equal(candidates[2], 'https://github.com/favicon.ico');
});

test('getFaviconCandidates rejects internal and non-web schemes', () => {
  assert.deepEqual(getFaviconCandidates('diynosk://newtab'), []);
  assert.deepEqual(getFaviconCandidates('javascript:alert(1)'), []);
  assert.deepEqual(getFaviconCandidates('not a url'), []);
});

test('deAmpUrl bypasses Google AMP viewer, CDN cache, and amp query params', () => {
  assert.deepEqual(
    deAmpUrl('https://www.google.com/amp/s/example.com/news/story-1'),
    { url: 'https://example.com/news/story-1', rewritten: true }
  );
  assert.deepEqual(
    deAmpUrl('https://example-com.cdn.ampproject.org/c/s/example.com/blog/post'),
    { url: 'https://example.com/blog/post', rewritten: true }
  );
  assert.deepEqual(
    deAmpUrl('https://example.com/article?id=42&amp=1'),
    { url: 'https://example.com/article?id=42', rewritten: true }
  );
  assert.deepEqual(
    deAmpUrl('https://example.com/article?id=42', false),
    { url: 'https://example.com/article?id=42', rewritten: false }
  );
});

test('getCleanUrl chains De-AMP and tracking parameter stripping', () => {
  assert.equal(
    getCleanUrl('https://www.google.com/amp/s/example.com/post?utm_source=x&fbclid=y&keep=1'),
    'https://example.com/post?keep=1'
  );
});

test('isLikelyArticleUrl detects article and docs pages without triggering on homepages', () => {
  assert.equal(isLikelyArticleUrl('https://example.com/'), false);
  assert.equal(isLikelyArticleUrl('https://search.brave.com/search?q=rust'), false);
  assert.equal(isLikelyArticleUrl('https://github.com/dayukas/Dwok'), false);
  assert.equal(isLikelyArticleUrl('https://example.com/blog/speedreader'), true);
  assert.equal(isLikelyArticleUrl('https://example.com/2026/05/release-notes'), true);
  assert.equal(isLikelyArticleUrl('https://v2.tauri.app/docs/start/'), true);
  assert.equal(isLikelyArticleUrl('https://news.substack.com/p/hello'), true);
});
