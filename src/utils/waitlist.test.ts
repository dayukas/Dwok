import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createWaitlistEntry,
  formatOperatingSystem,
  parseStoredWaitlistEntry,
  validateWaitlistInput,
} from './waitlist';

test('validateWaitlistInput rejects empty name and invalid email', () => {
  const errors = validateWaitlistInput({
    name: ' ',
    email: 'not-an-email',
    os: 'linux',
    role: '',
  });
  assert.ok(errors.name);
  assert.ok(errors.email);
});

test('validateWaitlistInput passes valid submission', () => {
  const errors = validateWaitlistInput({
    name: 'Maya Patel',
    email: 'maya@diynosk.dev',
    os: 'macos',
    role: 'Systems Engineer',
  });
  assert.deepEqual(errors, {});
});

test('createWaitlistEntry normalizes fields and produces deterministic queue position', () => {
  const now = new Date('2026-12-26T12:00:00.000Z');
  const first = createWaitlistEntry(
    { name: '  Leo  ', email: 'LEO@Example.COM ', os: 'windows', role: ' Builder ' },
    now
  );
  const second = createWaitlistEntry(
    { name: 'Leo', email: 'leo@example.com', os: 'windows', role: 'Builder' },
    now
  );
  assert.equal(first.email, 'leo@example.com');
  assert.equal(first.name, 'Leo');
  assert.equal(first.role, 'Builder');
  assert.equal(first.queuePosition, second.queuePosition);
  assert.equal(first.submittedAt, now.toISOString());
});

test('parseStoredWaitlistEntry returns valid entry or null for malformed payloads', () => {
  const entry = createWaitlistEntry({
    name: 'Sam',
    email: 'sam@diynosk.dev',
    os: 'linux',
    role: '',
  });
  assert.deepEqual(parseStoredWaitlistEntry(JSON.stringify(entry)), entry);
  assert.equal(parseStoredWaitlistEntry('{broken json'), null);
  assert.equal(parseStoredWaitlistEntry(null), null);
  assert.equal(parseStoredWaitlistEntry(JSON.stringify({ email: 'only' })), null);
});

test('formatOperatingSystem returns full platform description', () => {
  assert.equal(formatOperatingSystem('macos'), 'macOS (Apple Silicon & Intel)');
  assert.equal(formatOperatingSystem('linux'), 'Linux (x86_64 & ARM64)');
});
