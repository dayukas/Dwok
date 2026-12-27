import { ChangeEvent, FormEvent, useRef, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { BrowserSettings } from '../../types/browser';
import {
  evaluatePasswordStrength,
  generateStrongPassword,
  getHostFromVaultUrl,
  normalizeVaultUrl,
  PasswordGeneratorOptions,
  validatePasswordsCsvDryRun,
  VaultEntryInput,
  VaultEntryMetadata,
  VaultImportResult,
  VaultStatus,
} from '../../utils/passwordVault';
import { GoogleSignInButton } from './GoogleSignInButton';

interface PasswordVaultSectionProps {
  isDesktop: boolean;
  vaultStatus: VaultStatus;
  entries: VaultEntryMetadata[];
  settings: BrowserSettings;
  onUpdateSettings: (patch: Partial<BrowserSettings>) => void;
  onSaveEntry: (entry: VaultEntryInput) => Promise<void>;
  onDeleteEntry: (id: string) => Promise<void>;
  onRevealPassword: (id: string) => Promise<string>;
  onImportPasswordsCsv: (rawCsv: string) => Promise<VaultImportResult>;
  onWipeVault: () => Promise<void>;
  onCopyText: (text: string, label: string) => void;
  onNavigate: (url: string) => void;
  googleEmail?: string | null;
  googleSigningIn?: boolean;
  onGoogleSignIn?: () => void;
  onGoogleSignOut?: () => void;
}

const STRENGTH_COLORS = ['#EF4444', '#F97316', '#EAB308', '#22C55E', '#10B981'];

export function PasswordVaultSection({
  isDesktop,
  vaultStatus,
  entries,
  settings,
  onUpdateSettings,
  onSaveEntry,
  onDeleteEntry,
  onRevealPassword,
  onImportPasswordsCsv,
  onWipeVault,
  onCopyText,
  onNavigate,
  googleEmail = null,
  googleSigningIn = false,
  onGoogleSignIn,
  onGoogleSignOut,
}: PasswordVaultSectionProps) {
  const csvImportRef = useRef<HTMLInputElement>(null);
  const dryRunCsvRef = useRef<HTMLInputElement>(null);

  const [csvStatus, setCsvStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const [search, setSearch] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [siteName, setSiteName] = useState('');
  const [siteUrl, setSiteUrl] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState('');

  // Revealed password exists ONLY for the single explicitly toggled entry and is cleared on hide
  const [revealedEntry, setRevealedEntry] = useState<{ id: string; value: string } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const [genOpts, setGenOpts] = useState<PasswordGeneratorOptions>({
    length: 20,
    uppercase: true,
    lowercase: true,
    numbers: true,
    symbols: true,
  });
  const [standaloneGenerated, setStandaloneGenerated] = useState(() =>
    generateStrongPassword({
      length: 20,
      uppercase: true,
      lowercase: true,
      numbers: true,
      symbols: true,
    })
  );
  const [showGenerator, setShowGenerator] = useState(false);
  const [confirmWipe, setConfirmWipe] = useState(false);

  const vaultAvailable = isDesktop && vaultStatus.available;
  const formPasswordStrength = evaluatePasswordStrength(password);
  const genStrength = evaluatePasswordStrength(standaloneGenerated);

  const q = search.trim().toLowerCase();
  const visibleEntries = q
    ? entries.filter(
        (e) =>
          e.siteName.toLowerCase().includes(q) ||
          e.url.toLowerCase().includes(q) ||
          e.username.toLowerCase().includes(q)
      )
    : entries;

  const markCopied = (key: string) => {
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1600);
  };

  const resetForm = () => {
    setEditingId(null);
    setSiteName('');
    setSiteUrl('');
    setUsername('');
    setPassword('');
    setNotes('');
    setFormError('');
    setShowGenerator(false);
  };

  const handleSaveCredential = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const normalizedUrl = normalizeVaultUrl(siteUrl);
    if (!normalizedUrl) {
      setFormError('Enter a valid http:// or https:// website URL.');
      return;
    }
    if (!username.trim() || !password) {
      setFormError('Enter both a username and password.');
      return;
    }
    setBusy(true);
    setFormError('');
    try {
      await onSaveEntry({
        id: editingId ?? undefined,
        siteName: siteName.trim() || getHostFromVaultUrl(normalizedUrl),
        url: normalizedUrl,
        username: username.trim(),
        password,
        notes: notes.trim() || undefined,
      });
      setRevealedEntry(null);
      resetForm();
      setShowAddForm(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save login.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleReveal = async (id: string) => {
    if (revealedEntry?.id === id) {
      setRevealedEntry(null);
      return;
    }
    try {
      const secret = await onRevealPassword(id);
      setRevealedEntry({ id, value: secret });
    } catch (err) {
      setCsvStatus({
        type: 'err',
        text: err instanceof Error ? err.message : 'Could not decrypt entry.',
      });
    }
  };

  const handleCopyPassword = async (id: string) => {
    try {
      const secret = await onRevealPassword(id);
      onCopyText(secret, 'Password copied to clipboard');
      markCopied(`pw-${id}`);
    } catch (err) {
      setCsvStatus({
        type: 'err',
        text: err instanceof Error ? err.message : 'Could not decrypt entry.',
      });
    }
  };

  const handleStartEdit = async (entry: VaultEntryMetadata) => {
    setFormError('');
    setEditingId(entry.id);
    setSiteName(entry.siteName);
    setSiteUrl(entry.url);
    setUsername(entry.username);
    setPassword('');
    setNotes('');
    setShowAddForm(true);
    try {
      const currentPw = await onRevealPassword(entry.id);
      setPassword(currentPw);
    } catch {
      setFormError('Enter a new password to update this entry.');
    }
  };

  const handleCsvImportFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result !== 'string') return;
      setBusy(true);
      setCsvStatus(null);
      try {
        const res = await onImportPasswordsCsv(reader.result);
        const parts = [`Imported ${res.added} ${res.added === 1 ? 'login' : 'logins'}`];
        if (res.duplicates > 0) parts.push(`${res.duplicates} duplicate${res.duplicates === 1 ? '' : 's'} skipped`);
        if (res.skipped > 0) parts.push(`${res.skipped} invalid skipped`);
        setCsvStatus({ type: 'ok', text: `${parts.join(' · ')}.` });
      } catch (err) {
        setCsvStatus({
          type: 'err',
          text: err instanceof Error ? err.message : 'Could not import CSV file.',
        });
      } finally {
        setBusy(false);
      }
    };
    reader.readAsText(file);
  };

  const handleCsvDryRunFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      try {
        const res = validatePasswordsCsvDryRun(reader.result);
        const parts = [`Format valid: ${res.valid} ${res.valid === 1 ? 'login' : 'logins'}`];
        if (res.duplicates > 0) parts.push(`${res.duplicates} duplicate${res.duplicates === 1 ? '' : 's'}`);
        if (res.skipped > 0) parts.push(`${res.skipped} skipped`);
        setCsvStatus({
          type: 'ok',
          text: `${parts.join(' · ')}. Nothing was saved in the web preview.`,
        });
      } catch (err) {
        setCsvStatus({
          type: 'err',
          text: err instanceof Error ? err.message : 'Invalid CSV format.',
        });
      }
    };
    reader.readAsText(file);
  };

  const handleWipeConfirm = async () => {
    setBusy(true);
    try {
      await onWipeVault();
      setRevealedEntry(null);
      setConfirmWipe(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold">Passwords &amp; Autofill</h2>
          <p className="mt-1 text-xs text-[var(--diynosk-muted)]">
            {vaultAvailable
              ? `AES-256-GCM encrypted vault · Key protected by ${vaultStatus.backend}.`
              : 'Local password storage requires the Windows desktop app with Windows Credential Manager.'}
          </p>
        </div>

        {vaultAvailable && (
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={csvImportRef}
              type="file"
              accept=".csv,text/csv"
              onChange={handleCsvImportFile}
              className="hidden"
            />
            <button
              type="button"
              disabled={busy}
              onClick={() => csvImportRef.current?.click()}
              className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-[var(--diynosk-border)] px-3 text-xs font-medium hover:bg-[var(--diynosk-hover)] whitespace-nowrap disabled:opacity-50"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              Import CSV
            </button>
            <button
              type="button"
              onClick={() => {
                resetForm();
                setShowAddForm((prev) => !prev);
              }}
              className="inline-flex h-8.5 items-center gap-1.5 rounded-lg px-3 text-xs font-medium text-white whitespace-nowrap"
              style={{ backgroundColor: settings.accentColor }}
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Add login
            </button>
          </div>
        )}
      </div>

      {/* Google Account & CSV Import Row */}
      <section className="rounded-xl border border-[var(--diynosk-border)] bg-[var(--diynosk-surface)] px-5 py-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs font-semibold">
              {googleEmail ? `Google Account · ${googleEmail}` : 'Import from Google / Chrome'}
            </div>
            <p className="mt-0.5 text-[11px] text-[var(--diynosk-muted)]">
              Google blocks apps from pulling saved passwords directly. Export a CSV from passwords.google.com and import it into the encrypted desktop vault.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate('https://passwords.google.com/options')}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--diynosk-border)] px-2.5 text-[11px] font-medium hover:bg-[var(--diynosk-hover)] whitespace-nowrap"
            >
              <ExternalLink className="h-3 w-3 text-[var(--diynosk-muted)]" aria-hidden="true" />
              passwords.google.com
            </button>
            {googleEmail ? (
              onGoogleSignOut && (
                <button
                  type="button"
                  onClick={onGoogleSignOut}
                  className="h-8 rounded-lg border border-[var(--diynosk-border)] px-2.5 text-[11px] text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)] whitespace-nowrap"
                >
                  Sign out
                </button>
              )
            ) : (
              onGoogleSignIn && (
                <GoogleSignInButton
                  compact
                  disabled={googleSigningIn}
                  label={googleSigningIn ? 'Connecting…' : 'Connect Google'}
                  onClick={onGoogleSignIn}
                />
              )
            )}
          </div>
        </div>
        {csvStatus && (
          <p
            className={`mt-2.5 border-t border-[var(--diynosk-border)] pt-2 text-[11px] ${
              csvStatus.type === 'ok' ? 'text-[#10B981]' : 'text-[#F87171]'
            }`}
          >
            {csvStatus.text}
          </p>
        )}
      </section>

      {/* Web preview / unavailable keyring notice — never stores passwords in localStorage */}
      {!vaultAvailable && (
        <section className="rounded-xl border border-[var(--diynosk-border)] bg-[var(--diynosk-surface)] px-5 py-5">
          <div className="flex items-start gap-3">
            <div
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
              style={{ backgroundColor: `${settings.accentColor}1f`, color: settings.accentColor }}
            >
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1 space-y-2">
              <h3 className="text-sm font-semibold">
                {isDesktop ? 'OS credential store unavailable' : 'Password storage disabled in web preview'}
              </h3>
              <p className="text-xs leading-relaxed text-[var(--diynosk-muted)]">
                {isDesktop
                  ? vaultStatus.error ??
                    'Windows Credential Manager could not be reached. Passwords are never saved to plaintext files or browser storage as a fallback.'
                  : 'For security, passwords are never saved in localStorage, sessionStorage, or plain JSON files. Run the Diynosk Windows desktop app to store logins encrypted with AES-256-GCM and a 256-bit key in Windows Credential Manager (DPAPI).'}
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <input
                  ref={dryRunCsvRef}
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleCsvDryRunFile}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => dryRunCsvRef.current?.click()}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--diynosk-border)] px-3 text-[11px] font-medium hover:bg-[var(--diynosk-hover)]"
                >
                  <Upload className="h-3 w-3" aria-hidden="true" />
                  Check CSV format (no save)
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Desktop OS-Keyring Vault */}
      {vaultAvailable && (
        <>
          {showAddForm && (
            <section className="rounded-xl border border-[var(--diynosk-border)] bg-[var(--diynosk-surface)]">
              <div className="flex items-center justify-between border-b border-[var(--diynosk-border)] px-5 py-3">
                <h3 className="text-sm font-semibold">
                  {editingId ? 'Edit saved login' : 'Add saved login'}
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    resetForm();
                    setShowAddForm(false);
                  }}
                  aria-label="Close login form"
                  className="flex h-7 w-7 items-center justify-center rounded-md text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <form onSubmit={handleSaveCredential} className="space-y-3.5 px-5 py-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="space-y-1 text-xs">
                    <span className="font-medium">Website URL</span>
                    <input
                      type="text"
                      value={siteUrl}
                      onChange={(e) => setSiteUrl(e.target.value)}
                      placeholder="https://github.com"
                      className="h-9 w-full rounded-lg border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] px-3 font-mono text-xs focus:border-[var(--diynosk-accent)] focus:outline-none"
                    />
                  </label>
                  <label className="space-y-1 text-xs">
                    <span className="font-medium">Site name (optional)</span>
                    <input
                      type="text"
                      value={siteName}
                      onChange={(e) => setSiteName(e.target.value)}
                      placeholder="GitHub"
                      className="h-9 w-full rounded-lg border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] px-3 text-xs focus:border-[var(--diynosk-accent)] focus:outline-none"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="space-y-1 text-xs">
                    <span className="font-medium">Username or email</span>
                    <input
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="name@example.com"
                      className="h-9 w-full rounded-lg border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] px-3 text-xs focus:border-[var(--diynosk-accent)] focus:outline-none"
                    />
                  </label>
                  <div className="space-y-1 text-xs">
                    <div className="flex items-center justify-between">
                      <label htmlFor="vault-cred-pw" className="font-medium">
                        Password
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setShowGenerator((prev) => !prev);
                          if (!password) setPassword(generateStrongPassword(genOpts));
                        }}
                        className="inline-flex items-center gap-1 text-[11px] font-medium hover:underline"
                        style={{ color: settings.accentColor }}
                      >
                        <RefreshCw className="h-3 w-3" aria-hidden="true" />
                        Generator
                      </button>
                    </div>
                    <input
                      id="vault-cred-pw"
                      type="password"
                      autoComplete="new-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter or generate password"
                      className="h-9 w-full rounded-lg border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] px-3 font-mono text-xs focus:border-[var(--diynosk-accent)] focus:outline-none"
                    />
                  </div>
                </div>

                {password && (
                  <div className="flex items-center gap-2">
                    <div className="flex flex-1 gap-1">
                      {[0, 1, 2, 3].map((idx) => (
                        <span
                          key={idx}
                          className="h-1 flex-1 rounded-full"
                          style={{
                            backgroundColor:
                              idx <= formPasswordStrength.score - 1 || (idx === 0 && password.length > 0)
                                ? STRENGTH_COLORS[formPasswordStrength.score]
                                : 'var(--diynosk-border)',
                          }}
                        />
                      ))}
                    </div>
                    <span className="text-[10px] text-[var(--diynosk-muted)]">
                      {formPasswordStrength.label}
                    </span>
                  </div>
                )}

                {showGenerator && (
                  <div className="space-y-2.5 rounded-lg border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] p-3 text-xs">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-[11px] font-medium">
                        Length: <span className="font-mono-tabular">{genOpts.length}</span>
                      </span>
                      <input
                        type="range"
                        min={10}
                        max={40}
                        value={genOpts.length}
                        onChange={(e) => {
                          const next = { ...genOpts, length: Number(e.target.value) };
                          setGenOpts(next);
                          setPassword(generateStrongPassword(next));
                        }}
                        className="h-1.5 flex-1 accent-[var(--diynosk-accent)]"
                      />
                      <button
                        type="button"
                        onClick={() => setPassword(generateStrongPassword(genOpts))}
                        className="inline-flex h-7 items-center gap-1 rounded-md border border-[var(--diynosk-border)] px-2 text-[11px] hover:bg-[var(--diynosk-hover)]"
                      >
                        <RefreshCw className="h-3 w-3" />
                        New
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-4 text-[11px] text-[var(--diynosk-muted)]">
                      {(
                        [
                          { key: 'uppercase', label: 'A–Z' },
                          { key: 'lowercase', label: 'a–z' },
                          { key: 'numbers', label: '0–9' },
                          { key: 'symbols', label: '!@#' },
                        ] as const
                      ).map((opt) => (
                        <label key={opt.key} className="inline-flex cursor-pointer items-center gap-1.5">
                          <input
                            type="checkbox"
                            checked={genOpts[opt.key]}
                            onChange={(e) => {
                              const next = { ...genOpts, [opt.key]: e.target.checked };
                              setGenOpts(next);
                              setPassword(generateStrongPassword(next));
                            }}
                            className="h-3.5 w-3.5 accent-[var(--diynosk-accent)]"
                          />
                          {opt.label}
                        </label>
                      ))}
                    </div>
                  </div>
                )}

                <label className="block space-y-1 text-xs">
                  <span className="font-medium">Notes (optional, encrypted)</span>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder={editingId ? 'Leave blank to clear note' : 'Recovery hint or account note'}
                    className="h-9 w-full rounded-lg border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] px-3 text-xs focus:border-[var(--diynosk-accent)] focus:outline-none"
                  />
                </label>

                {formError && <p className="text-xs text-[#F87171]">{formError}</p>}

                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      resetForm();
                      setShowAddForm(false);
                    }}
                    className="h-8.5 rounded-lg border border-[var(--diynosk-border)] px-3 text-xs hover:bg-[var(--diynosk-hover)]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={busy}
                    className="h-8.5 rounded-lg px-4 text-xs font-medium text-white disabled:opacity-50"
                    style={{ backgroundColor: settings.accentColor }}
                  >
                    {editingId ? 'Save changes' : 'Save login'}
                  </button>
                </div>
              </form>
            </section>
          )}

          {/* Metadata-Only Saved Logins List */}
          <section className="rounded-xl border border-[var(--diynosk-border)] bg-[var(--diynosk-surface)]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--diynosk-border)] px-5 py-3.5">
              <h3 className="text-sm font-semibold">
                Saved Logins{' '}
                <span className="font-mono-tabular font-normal text-[var(--diynosk-muted)]">
                  ({entries.length})
                </span>
              </h3>
              {entries.length > 0 && (
                <div className="relative w-full sm:w-64">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--diynosk-muted)]"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Filter logins"
                    aria-label="Filter saved logins"
                    className="h-8 w-full rounded-full border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] pr-7 pl-8 text-xs focus:border-[var(--diynosk-accent)] focus:outline-none"
                  />
                  {search && (
                    <button
                      type="button"
                      onClick={() => setSearch('')}
                      aria-label="Clear login search"
                      className="absolute top-1/2 right-2 -translate-y-1/2 text-[var(--diynosk-muted)] hover:text-[var(--diynosk-text)]"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>
              )}
            </div>

            {visibleEntries.length === 0 ? (
              <div className="px-5 py-10 text-center">
                <p className="text-xs text-[var(--diynosk-muted)]">
                  {entries.length === 0
                    ? 'No saved logins yet. Add one or import a CSV directly into the encrypted vault.'
                    : `No matches for "${search}".`}
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[var(--diynosk-border)] px-5">
                {visibleEntries.map((entry) => {
                  const isRevealed = revealedEntry?.id === entry.id;
                  const host = getHostFromVaultUrl(entry.url);
                  return (
                    <div
                      key={entry.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-3.5"
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-3">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] text-xs font-semibold uppercase">
                          {(entry.siteName || host).charAt(0)}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate text-xs font-semibold">
                              {entry.siteName || host}
                            </span>
                            <button
                              type="button"
                              onClick={() => onNavigate(entry.url)}
                              title={`Open ${host}`}
                              className="text-[var(--diynosk-muted)] hover:text-[var(--diynosk-text)]"
                            >
                              <ExternalLink className="h-3 w-3" aria-hidden="true" />
                            </button>
                          </div>
                          <div className="truncate text-[11px] text-[var(--diynosk-muted)]">
                            {entry.username} · {host}
                          </div>
                          <div className="mt-0.5 font-mono text-[11px] text-[var(--diynosk-text)]/85">
                            {isRevealed ? revealedEntry.value : '••••••••••••'}
                          </div>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            void handleToggleReveal(entry.id);
                          }}
                          aria-label={isRevealed ? 'Hide password' : 'Show password'}
                          title={isRevealed ? 'Hide password' : 'Show password'}
                          className="flex h-7.5 w-7.5 items-center justify-center rounded-md text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
                        >
                          {isRevealed ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            void handleCopyPassword(entry.id);
                          }}
                          aria-label={`Copy password for ${entry.siteName}`}
                          title="Copy password"
                          className="flex h-7.5 w-7.5 items-center justify-center rounded-md text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
                        >
                          {copiedKey === `pw-${entry.id}` ? (
                            <Check className="h-3.5 w-3.5 text-[#10B981]" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            void handleStartEdit(entry);
                          }}
                          aria-label={`Edit ${entry.siteName}`}
                          title="Edit login"
                          className="flex h-7.5 w-7.5 items-center justify-center rounded-md text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (revealedEntry?.id === entry.id) setRevealedEntry(null);
                            void onDeleteEntry(entry.id);
                          }}
                          aria-label={`Delete ${entry.siteName}`}
                          title="Delete login"
                          className="flex h-7.5 w-7.5 items-center justify-center rounded-md text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)] hover:text-[#F87171]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Autofill & Storage Settings */}
          <section className="rounded-xl border border-[var(--diynosk-border)] bg-[var(--diynosk-surface)]">
            <div className="border-b border-[var(--diynosk-border)] px-5 py-3.5">
              <h3 className="text-sm font-semibold">Autofill &amp; Storage</h3>
            </div>
            <div className="divide-y divide-[var(--diynosk-border)] px-5">
              <div className="flex flex-wrap items-center justify-between gap-4 py-3.5">
                <div>
                  <div className="text-xs font-medium">Offer to autofill saved logins</div>
                  <p className="mt-0.5 text-[11px] text-[var(--diynosk-muted)]">
                    Shows matching entries in the address bar password popover.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.passwordAutofillEnabled !== false}
                  aria-label="Offer to autofill saved logins"
                  onClick={() =>
                    onUpdateSettings({
                      passwordAutofillEnabled: settings.passwordAutofillEnabled === false,
                    })
                  }
                  className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
                    settings.passwordAutofillEnabled !== false
                      ? ''
                      : 'bg-[var(--diynosk-muted)]/30'
                  }`}
                  style={
                    settings.passwordAutofillEnabled !== false
                      ? { backgroundColor: settings.accentColor }
                      : undefined
                  }
                >
                  <span
                    className={`block h-4.5 w-4.5 rounded-full bg-white shadow transition-transform ${
                      settings.passwordAutofillEnabled !== false
                        ? 'translate-x-5.5'
                        : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 py-3.5">
                <div>
                  <div className="text-xs font-medium">Erase encrypted vault</div>
                  <p className="mt-0.5 text-[11px] text-[var(--diynosk-muted)]">
                    Deletes vault.enc atomically from local app data.
                  </p>
                </div>
                {!confirmWipe ? (
                  <button
                    type="button"
                    onClick={() => setConfirmWipe(true)}
                    className="h-8 rounded-lg border border-[var(--diynosk-border)] px-3 text-xs font-medium text-[#F87171] hover:bg-[#DC2626]/10"
                  >
                    Erase vault
                  </button>
                ) : (
                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-[#F87171]">Delete all logins?</span>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        void handleWipeConfirm();
                      }}
                      className="rounded-lg bg-[#DC2626] px-3 py-1.5 font-medium text-white disabled:opacity-50"
                    >
                      Erase
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmWipe(false)}
                      className="rounded-lg border border-[var(--diynosk-border)] px-3 py-1.5"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            </div>
          </section>
        </>
      )}

      {/* Standalone CSPRNG Password Generator (available everywhere, zero storage) */}
      <section className="rounded-xl border border-[var(--diynosk-border)] bg-[var(--diynosk-surface)]">
        <div className="flex items-center justify-between border-b border-[var(--diynosk-border)] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-[var(--diynosk-muted)]" aria-hidden="true" />
            <h3 className="text-sm font-semibold">Password Generator</h3>
          </div>
          <span className="text-[11px] text-[var(--diynosk-muted)]">CSPRNG · In memory only</span>
        </div>
        <div className="space-y-3 px-5 py-4">
          <div className="flex flex-wrap items-center gap-2">
            <code className="min-w-0 flex-1 truncate rounded-lg border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] px-3 py-2 font-mono text-xs">
              {standaloneGenerated}
            </code>
            <button
              type="button"
              onClick={() => setStandaloneGenerated(generateStrongPassword(genOpts))}
              className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-[var(--diynosk-border)] px-3 text-xs hover:bg-[var(--diynosk-hover)]"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              New
            </button>
            <button
              type="button"
              onClick={() => {
                onCopyText(standaloneGenerated, 'Generated password copied');
                markCopied('gen');
              }}
              className="inline-flex h-8.5 items-center gap-1.5 rounded-lg px-3 text-xs font-medium text-white"
              style={{ backgroundColor: settings.accentColor }}
            >
              {copiedKey === 'gen' ? (
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              Copy
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-[11px] text-[var(--diynosk-muted)]">
            <div className="flex items-center gap-2">
              <span>
                Length <span className="font-mono-tabular">{genOpts.length}</span>
              </span>
              <input
                type="range"
                min={10}
                max={40}
                value={genOpts.length}
                onChange={(e) => {
                  const next = { ...genOpts, length: Number(e.target.value) };
                  setGenOpts(next);
                  setStandaloneGenerated(generateStrongPassword(next));
                }}
                className="h-1.5 w-28 accent-[var(--diynosk-accent)]"
              />
            </div>
            {(
              [
                { key: 'uppercase', label: 'A–Z' },
                { key: 'lowercase', label: 'a–z' },
                { key: 'numbers', label: '0–9' },
                { key: 'symbols', label: '!@#' },
              ] as const
            ).map((opt) => (
              <label key={opt.key} className="inline-flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={genOpts[opt.key]}
                  onChange={(e) => {
                    const next = { ...genOpts, [opt.key]: e.target.checked };
                    setGenOpts(next);
                    setStandaloneGenerated(generateStrongPassword(next));
                  }}
                  className="h-3.5 w-3.5 accent-[var(--diynosk-accent)]"
                />
                {opt.label}
              </label>
            ))}
            <span className="ml-auto font-medium" style={{ color: STRENGTH_COLORS[genStrength.score] }}>
              {genStrength.label}
            </span>
          </div>
        </div>
      </section>
    </>
  );
}
