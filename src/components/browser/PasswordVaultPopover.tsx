import { useState } from 'react';
import { Check, Copy, KeyRound, Settings, ShieldCheck } from 'lucide-react';
import { TabMeta } from '../../types/browser';
import {
  findVaultEntriesForUrl,
  getHostFromVaultUrl,
  VaultEntryMetadata,
  VaultStatus,
} from '../../utils/passwordVault';

interface PasswordVaultPopoverProps {
  style: React.CSSProperties;
  activeTab: TabMeta | null;
  isDesktop: boolean;
  vaultStatus: VaultStatus;
  entries: VaultEntryMetadata[];
  autofillEnabled: boolean;
  accentColor: string;
  onCopyUsername: (username: string) => void;
  onCopyPassword: (id: string) => Promise<void>;
  onAutofillEntry: (entry: VaultEntryMetadata) => Promise<void>;
  onOpenVaultSettings: () => void;
  onClose: () => void;
}

export function PasswordVaultPopover({
  style,
  activeTab,
  isDesktop,
  vaultStatus,
  entries,
  autofillEnabled,
  accentColor,
  onCopyUsername,
  onCopyPassword,
  onAutofillEntry,
  onOpenVaultSettings,
  onClose,
}: PasswordVaultPopoverProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [error, setError] = useState('');

  const vaultAvailable = isDesktop && vaultStatus.available;
  const activeUrl = activeTab && !activeTab.isInternal ? activeTab.url : '';
  const activeHost = activeUrl ? getHostFromVaultUrl(activeUrl) : '';
  const matchingEntries =
    vaultAvailable && activeUrl ? findVaultEntriesForUrl(entries, activeUrl) : [];

  const triggerCopied = (key: string) => {
    setCopiedId(key);
    window.setTimeout(() => setCopiedId((prev) => (prev === key ? null : prev)), 1600);
  };

  return (
    <div
      role="dialog"
      aria-label="Password vault"
      onClick={(e) => e.stopPropagation()}
      style={style}
      className="fixed w-[336px] rounded-2xl border border-[var(--diynosk-border)] bg-[var(--diynosk-surface-elevated)] p-4 text-[var(--diynosk-text)] shadow-2xl"
    >
      <div className="flex items-center justify-between gap-2 border-b border-[var(--diynosk-border)] pb-3">
        <div className="flex items-center gap-2">
          <div
            className="flex h-7 w-7 items-center justify-center rounded-lg"
            style={{ backgroundColor: `${accentColor}1f`, color: accentColor }}
          >
            <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
          </div>
          <div>
            <div className="text-xs font-semibold">Password Vault</div>
            <div className="text-[10px] text-[var(--diynosk-muted)]">
              {vaultAvailable
                ? `OS Keyring · ${entries.length} saved`
                : isDesktop
                  ? 'Credential store unavailable'
                  : 'Disabled in web preview'}
            </div>
          </div>
        </div>
        {vaultAvailable && (
          <ShieldCheck className="h-4 w-4 text-[#10B981]" aria-hidden="true" />
        )}
      </div>

      {!vaultAvailable ? (
        <div className="space-y-3 pt-3.5 text-xs">
          <p className="leading-relaxed text-[var(--diynosk-muted)]">
            {isDesktop
              ? vaultStatus.error ?? 'Windows Credential Manager is unavailable.'
              : 'Passwords are never saved to browser storage. Use the Diynosk Windows desktop app for encrypted OS-keyring storage.'}
          </p>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenVaultSettings();
            }}
            className="flex h-8.5 w-full items-center justify-center gap-1.5 rounded-lg border border-[var(--diynosk-border)] text-xs font-medium hover:bg-[var(--diynosk-hover)]"
          >
            <Settings className="h-3.5 w-3.5" aria-hidden="true" />
            Open Passwords settings
          </button>
        </div>
      ) : (
        <div className="space-y-3 pt-3">
          {error && <p className="text-[11px] text-[#F87171]">{error}</p>}

          {activeHost && (
            <div className="space-y-2">
              <div className="text-[11px] font-medium text-[var(--diynosk-muted)]">
                Logins for {activeHost}
              </div>
              {matchingEntries.length === 0 ? (
                <p className="rounded-lg border border-dashed border-[var(--diynosk-border)] px-3 py-3 text-center text-[11px] text-[var(--diynosk-muted)]">
                  No saved logins match this site.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {matchingEntries.map((entry) => (
                    <div
                      key={entry.id}
                      className="rounded-xl border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] p-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-xs font-semibold">
                            {entry.siteName || getHostFromVaultUrl(entry.url)}
                          </div>
                          <div className="truncate text-[11px] text-[var(--diynosk-muted)]">
                            {entry.username}
                          </div>
                        </div>
                        {autofillEnabled && (
                          <button
                            type="button"
                            onClick={() => {
                              setError('');
                              onAutofillEntry(entry)
                                .then(() => onClose())
                                .catch((err) =>
                                  setError(err instanceof Error ? err.message : 'Unable to reveal password.')
                                );
                            }}
                            className="shrink-0 rounded-md px-2.5 py-1 text-[11px] font-medium text-white"
                            style={{ backgroundColor: accentColor }}
                          >
                            Fill
                          </button>
                        )}
                      </div>
                      <div className="mt-2 flex items-center gap-3 border-t border-[var(--diynosk-border)]/70 pt-2 text-[11px]">
                        <button
                          type="button"
                          onClick={() => {
                            onCopyUsername(entry.username);
                            triggerCopied(`user-${entry.id}`);
                          }}
                          className="inline-flex items-center gap-1 text-[var(--diynosk-muted)] hover:text-[var(--diynosk-text)]"
                        >
                          {copiedId === `user-${entry.id}` ? (
                            <Check className="h-3 w-3 text-[#10B981]" aria-hidden="true" />
                          ) : (
                            <Copy className="h-3 w-3" aria-hidden="true" />
                          )}
                          User
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setError('');
                            onCopyPassword(entry.id)
                              .then(() => triggerCopied(`pw-${entry.id}`))
                              .catch((err) =>
                                setError(err instanceof Error ? err.message : 'Unable to reveal password.')
                              );
                          }}
                          className="inline-flex items-center gap-1 text-[var(--diynosk-muted)] hover:text-[var(--diynosk-text)]"
                        >
                          {copiedId === `pw-${entry.id}` ? (
                            <Check className="h-3 w-3 text-[#10B981]" aria-hidden="true" />
                          ) : (
                            <Copy className="h-3 w-3" aria-hidden="true" />
                          )}
                          Password
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {!activeHost && entries.length > 0 && (
            <div className="max-h-48 space-y-1.5 overflow-y-auto">
              <div className="text-[11px] font-medium text-[var(--diynosk-muted)]">
                Recent saved logins
              </div>
              {entries.slice(0, 4).map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-center justify-between gap-2 rounded-lg bg-[var(--diynosk-omnibox)] px-2.5 py-2 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">
                      {entry.siteName || getHostFromVaultUrl(entry.url)}
                    </div>
                    <div className="truncate text-[10px] text-[var(--diynosk-muted)]">
                      {entry.username}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setError('');
                      onCopyPassword(entry.id)
                        .then(() => triggerCopied(`recent-${entry.id}`))
                        .catch((err) =>
                          setError(err instanceof Error ? err.message : 'Unable to reveal password.')
                        );
                    }}
                    aria-label={`Copy password for ${entry.siteName}`}
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
                  >
                    {copiedId === `recent-${entry.id}` ? (
                      <Check className="h-3.5 w-3.5 text-[#10B981]" aria-hidden="true" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </button>
                </div>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenVaultSettings();
            }}
            className="flex h-8.5 w-full items-center justify-center gap-1.5 rounded-lg border border-[var(--diynosk-border)] text-xs font-medium text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
          >
            <Settings className="h-3.5 w-3.5" aria-hidden="true" />
            Manage passwords
          </button>
        </div>
      )}
    </div>
  );
}
