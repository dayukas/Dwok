import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatOmniboxDisplay,
  getDisplayHost,
  isDangerousScheme,
  resolveOmniboxInput,
} from './url';
import { NEWTAB_URL } from '../types/browser';

test('resolveOmniboxInput turns bare domains into https URLs', () => {
  assert.equal(resolveOmniboxInput('rust-lang.org', 'duckduckgo'), 'https://rust-lang.org/');
  assert.equal(resolveOmniboxInput('github.com/tauri-apps', 'google'), 'https://github.com/tauri-apps');
});

test('resolveOmniboxInput routes plain phrases to configured search engine', () => {
  assert.equal(
    resolveOmniboxInput('obsidian browser design', 'duckduckgo'),
    'https://duckduckgo.com/?q=obsidian%20browser%20design'
  );
  assert.equal(
    resolveOmniboxInput('rust webview2', 'brave'),
    'https://search.brave.com/search?q=rust%20webview2'
  );
});

test('resolveOmniboxInput supports localhost dev servers', () => {
  assert.equal(resolveOmniboxInput('localhost:3000', 'duckduckgo'), 'http://localhost:3000/');
});

test('resolveOmniboxInput blocks dangerous external schemes', () => {
  assert.equal(isDangerousScheme('javascript:alert(1)'), true);
  assert.equal(resolveOmniboxInput('javascript:alert(1)', 'google'), NEWTAB_URL);
  assert.equal(resolveOmniboxInput('file:///C:/Windows/win.ini', 'google'), NEWTAB_URL);
  assert.equal(resolveOmniboxInput('data:text/html,<h1>hi</h1>', 'google'), NEWTAB_URL);
});

test('display helpers strip protocol clutter cleanly', () => {
  assert.equal(getDisplayHost('https://www.rust-lang.org/learn'), 'rust-lang.org');
  assert.equal(getDisplayHost(NEWTAB_URL), 'New Tab');
  assert.equal(formatOmniboxDisplay(NEWTAB_URL), '');
});
