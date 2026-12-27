export type OperatingSystem = 'macos' | 'linux' | 'windows';

export interface WaitlistFormInput {
  name: string;
  email: string;
  os: OperatingSystem;
  role: string;
}

export interface WaitlistEntry extends WaitlistFormInput {
  id: string;
  queuePosition: number;
  submittedAt: string;
}

export interface ValidationErrors {
  name?: string;
  email?: string;
}

export const WAITLIST_STORAGE_KEY = 'diynosk_waitlist_entry_v1';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validateWaitlistInput(input: WaitlistFormInput): ValidationErrors {
  const errors: ValidationErrors = {};
  const trimmedName = input.name.trim();
  const trimmedEmail = input.email.trim();

  if (trimmedName.length < 2) {
    errors.name = 'Please enter your name (at least 2 characters).';
  }

  if (!trimmedEmail) {
    errors.email = 'Please enter your email address.';
  } else if (!EMAIL_PATTERN.test(trimmedEmail)) {
    errors.email = 'Please enter a valid email address (for example, alex@domain.com).';
  }

  return errors;
}

export function computeQueuePosition(email: string): number {
  const normalized = email.trim().toLowerCase();
  let hash = 0;
  for (let i = 0; i < normalized.length; i += 1) {
    hash = (hash * 31 + normalized.charCodeAt(i)) % 900;
  }
  return 1120 + hash;
}

export function createWaitlistEntry(
  input: WaitlistFormInput,
  now: Date = new Date()
): WaitlistEntry {
  const trimmedEmail = input.email.trim().toLowerCase();
  return {
    id: `dyn-${computeQueuePosition(trimmedEmail)}`,
    name: input.name.trim(),
    email: trimmedEmail,
    os: input.os,
    role: input.role.trim(),
    queuePosition: computeQueuePosition(trimmedEmail),
    submittedAt: now.toISOString(),
  };
}

export function formatOperatingSystem(os: OperatingSystem): string {
  switch (os) {
    case 'macos':
      return 'macOS (Apple Silicon & Intel)';
    case 'linux':
      return 'Linux (x86_64 & ARM64)';
    case 'windows':
      return 'Windows 11 / 10';
  }
}

export function parseStoredWaitlistEntry(raw: string | null): WaitlistEntry | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<WaitlistEntry>;
    if (
      typeof parsed.id === 'string' &&
      typeof parsed.name === 'string' &&
      typeof parsed.email === 'string' &&
      (parsed.os === 'macos' || parsed.os === 'linux' || parsed.os === 'windows') &&
      typeof parsed.queuePosition === 'number' &&
      typeof parsed.submittedAt === 'string'
    ) {
      return {
        id: parsed.id,
        name: parsed.name,
        email: parsed.email,
        os: parsed.os,
        role: typeof parsed.role === 'string' ? parsed.role : '',
        queuePosition: parsed.queuePosition,
        submittedAt: parsed.submittedAt,
      };
    }
    return null;
  } catch {
    return null;
  }
}
