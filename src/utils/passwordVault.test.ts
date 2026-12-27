import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluatePasswordStrength,
  findVaultEntriesForUrl,
  generateStrongPassword,
  getHostFromVaultUrl,
  LEGACY_PASSWORD_VAULT_STORAGE_KEY,
  normalizeVaultUrl,
  purgeLegacyVaultStorage,
  validatePasswordsCsvDryRun,
  VaultEntryMetadata,
} from './passwordVault.ts';

function sampleMeta(overrides: Partial<VaultEntryMetadata> = {}): VaultEntryMetadata {
  const now = 1_735_200_000_000;
  return {
    id: 'cred-1',
    siteName: 'GitHub',
    url: 'https://github.com/login',
    username: 'developer',
    hasNotes: false,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

test('normalizeVaultUrl blocks unsafe schemes and findVaultEntriesForUrl matches hosts cleanly', () => {
  assert.equal(normalizeVaultUrl('github.com/login'), 'https://github.com/login');
  assert.equal(normalizeVaultUrl('javascript:alert(1)'), '');
  assert.equal(normalizeVaultUrl('data:text/html,hi'), '');
  assert.equal(getHostFromVaultUrl('https://www.github.com/login'), 'github.com');

  const entries = [
    sampleMeta({ id: 'gh', url: 'https://github.com/login' }),
    sampleMeta({ id: 'ex', url: 'https://example.org' }),
  ];

  assert.deepEqual(
    findVaultEntriesForUrl(entries, 'https://gist.github.com/').map((e) => e.id),
    ['gh']
  );
  assert.deepEqual(findVaultEntriesForUrl(entries, 'diynosk://newtab'), []);
  assert.deepEqual(findVaultEntriesForUrl(entries, 'https://notgithub.com/'), []);
});

test('generateStrongPassword respects length bounds and enabled character classes', () => {
  const pw = generateStrongPassword({
    length: 24,
    uppercase: true,
    lowercase: true,
    numbers: true,
    symbols: true,
  });
  assert.equal(pw.length, 24);
  assert.match(pw, /[A-Z]/);
  assert.match(pw, /[a-z]/);
  assert.match(pw, /[0-9]/);
  assert.match(pw, /[!@#$%^&*\-_=+?]/);

  const clamped = generateStrongPassword({
    length: 3,
    uppercase: false,
    lowercase: true,
    numbers: false,
    symbols: false,
  });
  assert.equal(clamped.length, 8);
  assert.match(clamped, /^[a-z]+$/);
});

test('evaluatePasswordStrength scores weak and strong passwords accurately', () => {
  assert.equal(evaluatePasswordStrength('').score, 0);
  assert.equal(evaluatePasswordStrength('abc').score, 0);
  assert.ok(evaluatePasswordStrength('CorrectHorse!2026').score >= 3);
  assert.equal(evaluatePasswordStrength('V9#kQ2!mX7@pL4$zR8').score, 4);
});

test('validatePasswordsCsvDryRun validates Chrome/Google CSV exports without returning secrets', () => {
  const csv = [
    '\uFEFFname,url,username,password,note',
    'GitHub,https://github.com/login,octocat,"p@ss,with""quotes","Work, primary"',
    'GitHubDup,https://www.github.com/settings,octocat,other,dup',
    'Evil,javascript:alert(1),attacker,secret,bad',
    'MissingPw,https://example.com,user,,none',
    'Example,example.org,alice,Strong!123,',
  ].join('\r\n');

  const res = validatePasswordsCsvDryRun(csv);
  assert.deepEqual(res, { valid: 2, duplicates: 1, skipped: 2 });
  assert.throws(
    () => validatePasswordsCsvDryRun('foo,bar,baz\n1,2,3'),
    /url, username, and password/
  );
});

test('purgeLegacyVaultStorage deletes legacy localStorage and sessionStorage vault keys', () => {
  const storeLocal = new Map<string, string>([
    [LEGACY_PASSWORD_VAULT_STORAGE_KEY, '{"version":1}'],
    ['other_key', 'keep'],
  ]);
  const storeSession = new Map<string, string>([
    [LEGACY_PASSWORD_VAULT_STORAGE_KEY, '{"version":1}'],
  ]);
  const prevWindow = (globalThis as { window?: unknown }).window;
  (globalThis as { window?: unknown }).window = {
    localStorage: {
      getItem: (k: string) => storeLocal.get(k) ?? null,
      removeItem: (k: string) => {
        storeLocal.delete(k);
      },
    },
    sessionStorage: {
      getItem: (k: string) => storeSession.get(k) ?? null,
      removeItem: (k: string) => {
        storeSession.delete(k);
      },
    },
  };
  try {
    assert.equal(purgeLegacyVaultStorage(), true);
    assert.equal(storeLocal.has(LEGACY_PASSWORD_VAULT_STORAGE_KEY), false);
    assert.equal(storeSession.has(LEGACY_PASSWORD_VAULT_STORAGE_KEY), false);
    assert.equal(storeLocal.get('other_key'), 'keep');
    assert.equal(purgeLegacyVaultStorage(), false);
  } finally {
    if (prevWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = prevWindow;
    }
  }
});
