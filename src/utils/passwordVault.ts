export interface VaultEntryMetadata {
  id: string;
  siteName: string;
  url: string;
  username: string;
  hasNotes: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface VaultEntryInput {
  id?: string;
  siteName: string;
  url: string;
  username: string;
  password: string;
  notes?: string;
}

export interface VaultStatus {
  available: boolean;
  entryCount: number;
  backend: string;
  error: string | null;
}

export interface VaultImportResult {
  added: number;
  duplicates: number;
  skipped: number;
}

export interface PasswordGeneratorOptions {
  length: number;
  uppercase: boolean;
  lowercase: boolean;
  numbers: boolean;
  symbols: boolean;
}

export interface PasswordStrength {
  score: 0 | 1 | 2 | 3 | 4;
  label: 'Very weak' | 'Weak' | 'Fair' | 'Strong' | 'Very strong';
}

export const LEGACY_PASSWORD_VAULT_STORAGE_KEY = 'diynosk_password_vault_v1';

/**
 * Removes any legacy browser-storage vault envelopes so no password data
 * can ever linger in localStorage or sessionStorage.
 */
export function purgeLegacyVaultStorage(): boolean {
  let removed = false;
  if (typeof window === 'undefined') return false;
  try {
    if (window.localStorage?.getItem(LEGACY_PASSWORD_VAULT_STORAGE_KEY) !== null) {
      window.localStorage.removeItem(LEGACY_PASSWORD_VAULT_STORAGE_KEY);
      removed = true;
    }
  } catch {
    // Storage access may be blocked in restricted frames.
  }
  try {
    if (window.sessionStorage?.getItem(LEGACY_PASSWORD_VAULT_STORAGE_KEY) !== null) {
      window.sessionStorage.removeItem(LEGACY_PASSWORD_VAULT_STORAGE_KEY);
      removed = true;
    }
  } catch {
    // Storage access may be blocked in restricted frames.
  }
  return removed;
}

function getWebCrypto(): Crypto {
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.getRandomValues === 'function') {
    return globalThis.crypto;
  }
  throw new Error('Secure Web Crypto API is unavailable in this environment.');
}

export function normalizeVaultUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const candidate = trimmed.includes('://') ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return '';
    }
    return parsed.toString();
  } catch {
    return '';
  }
}

export function getHostFromVaultUrl(raw: string): string {
  try {
    const normalized = normalizeVaultUrl(raw);
    if (!normalized) return raw.trim().toLowerCase();
    return new URL(normalized).hostname.replace(/^www\./i, '').toLowerCase();
  } catch {
    return raw.trim().toLowerCase();
  }
}

export function findVaultEntriesForUrl<T extends { url: string }>(
  entries: T[],
  activeUrl: string
): T[] {
  const activeHost = getHostFromVaultUrl(activeUrl);
  if (!activeHost || activeHost.startsWith('diynosk')) return [];
  return entries.filter((entry) => {
    const entryHost = getHostFromVaultUrl(entry.url);
    if (!entryHost) return false;
    return (
      activeHost === entryHost ||
      activeHost.endsWith(`.${entryHost}`) ||
      entryHost.endsWith(`.${activeHost}`)
    );
  });
}

function secureRandomIndex(max: number): number {
  const cryptoApi = getWebCrypto();
  const limit = Math.floor(0x1_0000_0000 / max) * max;
  const buf = new Uint32Array(1);
  let val = 0;
  do {
    cryptoApi.getRandomValues(buf);
    val = buf[0];
  } while (val >= limit);
  return val % max;
}

export function generateStrongPassword(options: PasswordGeneratorOptions): string {
  const length = Math.max(8, Math.min(64, Math.round(options.length || 20)));
  const pools: string[] = [];
  if (options.lowercase) pools.push('abcdefghijkmnopqrstuvwxyz');
  if (options.uppercase) pools.push('ABCDEFGHJKLMNPQRSTUVWXYZ');
  if (options.numbers) pools.push('23456789');
  if (options.symbols) pools.push('!@#$%^&*-_=+?');
  if (pools.length === 0) {
    pools.push('abcdefghijkmnopqrstuvwxyz', 'ABCDEFGHJKLMNPQRSTUVWXYZ', '23456789');
  }

  const combined = pools.join('');
  const chars: string[] = [];
  // Guarantee at least one character from each enabled pool
  for (const pool of pools) {
    chars.push(pool[secureRandomIndex(pool.length)]);
  }
  while (chars.length < length) {
    chars.push(combined[secureRandomIndex(combined.length)]);
  }
  // Fisher-Yates shuffle with CSPRNG
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = secureRandomIndex(i + 1);
    const tmp = chars[i];
    chars[i] = chars[j];
    chars[j] = tmp;
  }
  return chars.join('');
}

export function evaluatePasswordStrength(password: string): PasswordStrength {
  if (!password) return { score: 0, label: 'Very weak' };
  let points = 0;
  if (password.length >= 8) points += 1;
  if (password.length >= 12) points += 1;
  if (password.length >= 16) points += 1;
  let classes = 0;
  if (/[a-z]/.test(password)) classes += 1;
  if (/[A-Z]/.test(password)) classes += 1;
  if (/[0-9]/.test(password)) classes += 1;
  if (/[^a-zA-Z0-9]/.test(password)) classes += 1;
  if (classes >= 2) points += 1;
  if (classes >= 3) points += 1;
  if (classes === 4 && password.length >= 12) points += 1;

  if (password.length < 6 || points <= 1) return { score: 0, label: 'Very weak' };
  if (points === 2) return { score: 1, label: 'Weak' };
  if (points === 3) return { score: 2, label: 'Fair' };
  if (points === 4 || points === 5) return { score: 3, label: 'Strong' };
  return { score: 4, label: 'Very strong' };
}

function parseCsvRows(raw: string): string[][] {
  const input = raw.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    if (inQuotes) {
      if (ch === '"') {
        if (input[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r') {
      if (input[i + 1] === '\n') i += 1;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else if (ch === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((cell) => cell.trim().length > 0));
}

/**
 * Validates Chrome, Brave, Edge, Google Password Manager, or Firefox CSV exports
 * without storing or returning plaintext password values.
 * Real password imports always flow directly into the Rust OS-keyring vault on desktop.
 */
export function validatePasswordsCsvDryRun(rawCsv: string): {
  valid: number;
  duplicates: number;
  skipped: number;
} {
  const rows = parseCsvRows(rawCsv);
  if (rows.length < 2) {
    return { valid: 0, duplicates: 0, skipped: 0 };
  }

  const header = rows[0].map((col) => col.trim().toLowerCase());
  const idxUrl = header.findIndex((h) => h === 'url' || h === 'origin' || h === 'website');
  const idxUser = header.findIndex((h) => h === 'username' || h === 'login' || h === 'email');
  const idxPass = header.findIndex((h) => h === 'password' || h === 'pass');

  if (idxUrl === -1 || idxUser === -1 || idxPass === -1) {
    throw new Error('CSV must include url, username, and password columns.');
  }

  const seen = new Set<string>();
  let valid = 0;
  let duplicates = 0;
  let skipped = 0;

  for (let i = 1; i < rows.length; i += 1) {
    const r = rows[i];
    const normalizedUrl = normalizeVaultUrl(r[idxUrl] ?? '');
    const username = (r[idxUser] ?? '').trim();
    const hasPassword = (r[idxPass] ?? '').length > 0;
    if (!normalizedUrl || !username || !hasPassword) {
      skipped += 1;
      continue;
    }
    const key = `${getHostFromVaultUrl(normalizedUrl)}::${username.toLowerCase()}`;
    if (seen.has(key)) {
      duplicates += 1;
      continue;
    }
    seen.add(key);
    valid += 1;
  }

  return { valid, duplicates, skipped };
}
