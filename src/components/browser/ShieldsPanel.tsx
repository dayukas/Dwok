import { FormEvent, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Cpu,
  Plus,
  Settings,
  Shield,
  ShieldOff,
  Trash2,
  X,
} from 'lucide-react';
import {
  BlockedRequestLog,
  BrowserSettings,
  FingerprintMode,
  HttpsUpgradeMode,
  SettingsSection,
  ShieldsMode,
  TabMeta,
} from '../../types/browser';
import { SelectMenu } from './SelectMenu';
import {
  ALL_FILTER_LIST_IDS,
  getFilterListForDomain,
  getFilterListLabel,
  isHostPaused,
  normalizeDomainRule,
  normalizeHost,
} from '../../utils/adblock';

interface ShieldsPanelProps {
  style: React.CSSProperties;
  activeTab: TabMeta | null;
  settings: BrowserSettings;
  totalBlocked: number;
  blockedLogs: BlockedRequestLog[];
  onClose: () => void;
  onUpdateSettings: (patch: Partial<BrowserSettings>) => void;
  onToggleSiteShieldsPause: (host: string) => void;
  onOpenSettingsSection: (section: SettingsSection) => void;
  onOpenInspector: () => void;
  onShredHost?: (host: string) => void;
}

/**
 * Authentic Brave Shields panel with real-time per-tab & global blocked counts,
 * expandable blocked-request list with one-click allow/block rules,
 * aggressiveness controls, and custom domain rules.
 */
export function ShieldsPanel({
  style,
  activeTab,
  settings,
  totalBlocked,
  blockedLogs,
  onClose,
  onUpdateSettings,
  onToggleSiteShieldsPause,
  onOpenSettingsSection,
  onOpenInspector,
  onShredHost,
}: ShieldsPanelProps) {
  const [showBlockedList, setShowBlockedList] = useState(true);
  const [showAdvanced, setShowAdvanced] = useState(true);
  const [showRules, setShowRules] = useState(false);
  const [ruleInput, setRuleInput] = useState('');
  const [ruleError, setRuleError] = useState('');

  const currentHost =
    activeTab && !activeTab.isInternal ? normalizeHost(activeTab.url) : '';
  const pausedHosts = settings.shieldsPausedHosts ?? [];
  const sitePaused = currentHost ? isHostPaused(currentHost, pausedHosts) : false;
  const shieldsUp = currentHost
    ? settings.adblockEnabled && !sitePaused
    : settings.adblockEnabled;

  const tabLogs = activeTab
    ? blockedLogs.filter((entry) => entry.tabId === activeTab.id)
    : [];
  const displayedLogs = tabLogs.length > 0 ? tabLogs : blockedLogs.slice(0, 8);

  const uniqueDomains = Array.from(
    displayedLogs.reduce((map, entry) => {
      const prev = map.get(entry.domain);
      map.set(entry.domain, {
        domain: entry.domain,
        count: (prev?.count ?? 0) + 1,
        resourceType: entry.resourceType,
        listLabel: getFilterListLabel(getFilterListForDomain(entry.domain)),
      });
      return map;
    }, new Map<string, { domain: string; count: number; resourceType: string; listLabel: string }>())
      .values()
  );

  const shieldsMode: ShieldsMode =
    settings.shieldsMode ?? (settings.adblockEnabled ? 'standard' : 'disabled');
  const httpsMode: HttpsUpgradeMode =
    settings.httpsUpgradeMode ?? (settings.httpsUpgrade ? 'standard' : 'off');
  const enabledLists = settings.enabledFilterLists ?? [...ALL_FILTER_LIST_IDS];

  const handleAddRule = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const normalized = normalizeDomainRule(ruleInput);
    if (!normalized) {
      setRuleError('Enter a valid domain (e.g. ads.example.com or @@allow.example.com)');
      return;
    }
    setRuleError('');
    if (!settings.customBlockedDomains.includes(normalized)) {
      onUpdateSettings({
        customBlockedDomains: [normalized, ...settings.customBlockedDomains],
      });
    }
    setRuleInput('');
  };

  const toggleDomainAllowRule = (domain: string) => {
    const clean = normalizeHost(domain);
    const allowRule = `@@${clean}`;
    const alreadyAllowed = settings.customBlockedDomains.some(
      (r) => r.trim().toLowerCase() === allowRule
    );
    if (alreadyAllowed) {
      onUpdateSettings({
        customBlockedDomains: settings.customBlockedDomains.filter(
          (r) => r.trim().toLowerCase() !== allowRule
        ),
      });
    } else {
      onUpdateSettings({
        customBlockedDomains: [
          allowRule,
          ...settings.customBlockedDomains.filter(
            (r) => r.trim().toLowerCase() !== clean
          ),
        ],
      });
    }
  };

  return (
    <div
      role="dialog"
      aria-label="Dwok Shields"
      onClick={(e) => e.stopPropagation()}
      style={style}
      className="diynosk-scroll fixed max-h-[calc(100vh-92px)] w-[356px] overflow-y-auto rounded-2xl border border-[var(--diynosk-border)] bg-[var(--diynosk-surface-elevated)] text-[var(--diynosk-text)] shadow-2xl"
    >
      {/* Brave-style Top Header */}
      <div
        className="flex items-center justify-between gap-3 border-b border-[var(--diynosk-border)] px-4 py-3.5"
        style={{
          background: shieldsUp
            ? `linear-gradient(135deg, ${settings.accentColor}1E, transparent 68%)`
            : undefined,
        }}
      >
        <div className="flex min-w-0 items-center gap-3">
          <div
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors"
            style={{
              backgroundColor: shieldsUp
                ? `${settings.accentColor}22`
                : 'rgba(154,160,166,0.14)',
            }}
          >
            {shieldsUp ? (
              <Shield className="h-5 w-5" style={{ color: settings.accentColor }} />
            ) : (
              <ShieldOff className="h-5 w-5 text-[var(--diynosk-muted)]" />
            )}
          </div>
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold">
              {currentHost || 'All websites'}
            </div>
            <div className="text-[11px] font-medium text-[var(--diynosk-muted)]">
              Shields are{' '}
              <span
                className="font-semibold"
                style={{ color: shieldsUp ? settings.accentColor : undefined }}
              >
                {shieldsUp ? 'UP' : 'DOWN'}
              </span>{' '}
              {currentHost ? 'for this site' : 'globally'}
            </div>
          </div>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={shieldsUp}
          aria-label={
            currentHost
              ? `Toggle Shields for ${currentHost}`
              : 'Toggle Shields globally'
          }
          onClick={() => {
            if (currentHost && settings.adblockEnabled) {
              onToggleSiteShieldsPause(currentHost);
            } else {
              onUpdateSettings({
                adblockEnabled: !settings.adblockEnabled,
                shieldsMode: !settings.adblockEnabled ? 'standard' : 'disabled',
              });
            }
          }}
          className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${
            shieldsUp ? '' : 'bg-white/20'
          }`}
          style={shieldsUp ? { backgroundColor: settings.accentColor } : undefined}
        >
          <span
            className={`block h-5 w-5 rounded-full bg-white shadow transition-transform ${
              shieldsUp ? 'translate-x-6' : 'translate-x-1'
            }`}
          />
        </button>
      </div>

      {/* Hero Blocked Counter + Expandable Live List */}
      <div className="border-b border-[var(--diynosk-border)] px-4 py-3">
        <button
          type="button"
          onClick={() => setShowBlockedList((prev) => !prev)}
          aria-expanded={showBlockedList}
          className="flex w-full items-center justify-between gap-2 text-left"
        >
          <div>
            <div className="flex items-baseline gap-2">
              <span className="font-mono-tabular text-2xl font-bold leading-none">
                {activeTab?.blockedCount ?? 0}
              </span>
              <span className="text-xs font-medium text-[var(--diynosk-text)]">
                Trackers &amp; ads blocked
              </span>
            </div>
            <div className="mt-1 text-[11px] text-[var(--diynosk-muted)]">
              <span className="font-mono-tabular font-medium text-[var(--diynosk-text)]">
                {totalBlocked}
              </span>{' '}
              total blocked across sessions ·{' '}
              <span className="font-mono-tabular">{enabledLists.length}</span> lists active
            </div>
          </div>
          {showBlockedList ? (
            <ChevronDown className="h-4 w-4 shrink-0 text-[var(--diynosk-muted)]" />
          ) : (
            <ChevronRight className="h-4 w-4 shrink-0 text-[var(--diynosk-muted)]" />
          )}
        </button>

        {showBlockedList && (
          <div className="mt-3 space-y-1.5">
            {uniqueDomains.length === 0 ? (
              <p className="rounded-lg bg-[var(--diynosk-surface)] px-3 py-2 text-[11px] text-[var(--diynosk-muted)]">
                {shieldsUp
                  ? 'No trackers or ads detected on this tab yet.'
                  : 'Shields are paused — trackers are currently allowed.'}
              </p>
            ) : (
              <>
                <div className="text-[10px] font-medium uppercase tracking-wide text-[var(--diynosk-muted)]">
                  {tabLogs.length > 0 ? 'Blocked on this tab' : 'Recent session blocks'}
                </div>
                {uniqueDomains.slice(0, 6).map((item) => {
                  const isAllowed = settings.customBlockedDomains.some(
                    (r) => r.trim().toLowerCase() === `@@${normalizeHost(item.domain)}`
                  );
                  return (
                    <div
                      key={item.domain}
                      className="flex items-center justify-between gap-2 rounded-lg bg-[var(--diynosk-surface)] px-2.5 py-1.5 text-[11px]"
                    >
                      <div className="min-w-0">
                        <div className="truncate font-mono text-[var(--diynosk-text)]">
                          {item.domain}
                        </div>
                        <div className="text-[10px] text-[var(--diynosk-muted)]">
                          {item.listLabel} · {item.resourceType}
                          {item.count > 1 ? ` · ×${item.count}` : ''}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleDomainAllowRule(item.domain)}
                        className={`shrink-0 rounded px-2 py-0.5 text-[10px] font-medium transition-colors ${
                          isAllowed
                            ? 'bg-[#10B981]/15 text-[#10B981]'
                            : 'text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]'
                        }`}
                      >
                        {isAllowed ? 'Allowed' : 'Allow'}
                      </button>
                    </div>
                  );
                })}
              </>
            )}
          </div>
        )}
      </div>

      {/* Advanced Controls (Brave-style) */}
      <div className="border-b border-[var(--diynosk-border)] px-4 py-2.5">
        <button
          type="button"
          onClick={() => setShowAdvanced((prev) => !prev)}
          aria-expanded={showAdvanced}
          className="flex w-full items-center justify-between py-1 text-xs font-semibold"
        >
          <span>Advanced controls</span>
          {showAdvanced ? (
            <ChevronDown className="h-4 w-4 text-[var(--diynosk-muted)]" />
          ) : (
            <ChevronRight className="h-4 w-4 text-[var(--diynosk-muted)]" />
          )}
        </button>

        {showAdvanced && (
          <div className="mt-2.5 space-y-2.5 pb-1.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[var(--diynosk-muted)]">Trackers &amp; ads</span>
              <SelectMenu
                compact
                ariaLabel="Trackers and ads blocking level"
                value={shieldsMode}
                menuWidthClass="min-w-[128px]"
                options={[
                  { value: 'aggressive', label: 'Aggressive' },
                  { value: 'standard', label: 'Standard' },
                  { value: 'disabled', label: 'Disabled' },
                ]}
                onChange={(next) =>
                  onUpdateSettings({
                    shieldsMode: next as ShieldsMode,
                    adblockEnabled: next !== 'disabled',
                  })
                }
              />
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-[var(--diynosk-muted)]">Upgrade to HTTPS</span>
              <SelectMenu
                compact
                ariaLabel="HTTPS upgrade mode"
                value={httpsMode}
                menuWidthClass="min-w-[128px]"
                options={[
                  { value: 'strict', label: 'Strict' },
                  { value: 'standard', label: 'Standard' },
                  { value: 'off', label: 'Off' },
                ]}
                onChange={(next) =>
                  onUpdateSettings({
                    httpsUpgradeMode: next as HttpsUpgradeMode,
                    httpsUpgrade: next !== 'off',
                  })
                }
              />
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-[var(--diynosk-muted)]">Block fingerprinting</span>
              <SelectMenu
                compact
                ariaLabel="Fingerprint protection level"
                value={settings.fingerprintProtection}
                menuWidthClass="min-w-[128px]"
                options={[
                  { value: 'strict', label: 'Strict' },
                  { value: 'standard', label: 'Standard' },
                  { value: 'off', label: 'Off' },
                ]}
                onChange={(next) =>
                  onUpdateSettings({
                    fingerprintProtection: next as FingerprintMode,
                  })
                }
              />
            </div>

            <label className="flex cursor-pointer items-center justify-between gap-2">
              <span>Block third-party cookies</span>
              <input
                type="checkbox"
                checked={settings.blockThirdPartyCookies !== false}
                onChange={(e) =>
                  onUpdateSettings({ blockThirdPartyCookies: e.target.checked })
                }
                className="h-4 w-4 accent-[var(--diynosk-accent)]"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between gap-2">
              <span>Strip tracking URL parameters</span>
              <input
                type="checkbox"
                checked={settings.stripTrackingParams !== false}
                onChange={(e) =>
                  onUpdateSettings({ stripTrackingParams: e.target.checked })
                }
                className="h-4 w-4 accent-[var(--diynosk-accent)]"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between gap-2">
              <span>Auto-reject &amp; hide cookie banners</span>
              <input
                type="checkbox"
                checked={settings.cookieBannerAutoReject !== false}
                onChange={(e) => {
                  const enabled = e.target.checked;
                  const currentLists = settings.enabledFilterLists ?? [...ALL_FILTER_LIST_IDS];
                  const nextLists = enabled
                    ? Array.from(new Set([...currentLists, 'annoyances-cookies' as const]))
                    : currentLists.filter((id) => id !== 'annoyances-cookies');
                  onUpdateSettings({
                    cookieBannerAutoReject: enabled,
                    enabledFilterLists: nextLists,
                  });
                }}
                className="h-4 w-4 accent-[var(--diynosk-accent)]"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between gap-2">
              <span>De-AMP direct URLs</span>
              <input
                type="checkbox"
                checked={settings.deAmpEnabled !== false}
                onChange={(e) =>
                  onUpdateSettings({ deAmpEnabled: e.target.checked })
                }
                className="h-4 w-4 accent-[var(--diynosk-accent)]"
              />
            </label>

            {currentHost && (
              <label className="flex cursor-pointer items-center justify-between gap-2">
                <span>Forget site data on close</span>
                <input
                  type="checkbox"
                  checked={
                    Boolean(settings.forgetfulBrowsing) ||
                    (settings.forgetfulHosts ?? []).includes(currentHost)
                  }
                  disabled={Boolean(settings.forgetfulBrowsing)}
                  onChange={(e) => {
                    const existing = settings.forgetfulHosts ?? [];
                    const next = e.target.checked
                      ? Array.from(new Set([...existing, currentHost]))
                      : existing.filter((h) => h !== currentHost);
                    onUpdateSettings({ forgetfulHosts: next });
                  }}
                  className="h-4 w-4 accent-[var(--diynosk-accent)] disabled:opacity-60"
                />
              </label>
            )}

            <label className="flex cursor-pointer items-center justify-between gap-2">
              <span>Block scripts (JavaScript)</span>
              <input
                type="checkbox"
                checked={settings.blockScripts}
                onChange={(e) =>
                  onUpdateSettings({ blockScripts: e.target.checked })
                }
                className="h-4 w-4 accent-[var(--diynosk-accent)]"
              />
            </label>
          </div>
        )}
      </div>

      {/* Custom Domain Rules + Quick URL Tester */}
      <div className="border-b border-[var(--diynosk-border)] px-4 py-2.5">
        <button
          type="button"
          onClick={() => setShowRules((prev) => !prev)}
          aria-expanded={showRules}
          className="flex w-full items-center justify-between py-1 text-xs font-semibold"
        >
          <span>
            Domain rules{' '}
            <span className="font-mono-tabular font-normal text-[var(--diynosk-muted)]">
              ({settings.customBlockedDomains.length})
            </span>
          </span>
          {showRules ? (
            <ChevronDown className="h-4 w-4 text-[var(--diynosk-muted)]" />
          ) : (
            <ChevronRight className="h-4 w-4 text-[var(--diynosk-muted)]" />
          )}
        </button>

        {showRules && (
          <div className="mt-2 space-y-2.5 pb-1.5 text-xs">
            <form onSubmit={handleAddRule} className="space-y-1.5">
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={ruleInput}
                  onChange={(e) => {
                    setRuleInput(e.target.value);
                    if (ruleError) setRuleError('');
                  }}
                  placeholder="ads.example.com or @@allow.site"
                  aria-label="Add domain block or allow rule"
                  className="h-8 min-w-0 flex-1 rounded-md border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] px-2.5 text-xs placeholder:text-[var(--diynosk-muted)] focus:border-[var(--diynosk-accent)] focus:outline-none"
                />
                <button
                  type="submit"
                  aria-label="Add domain rule"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[var(--diynosk-border)] hover:bg-[var(--diynosk-hover)]"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
              {ruleError && <p className="text-[11px] text-[#F87171]">{ruleError}</p>}
            </form>

            {settings.customBlockedDomains.length > 0 && (
              <div className="max-h-28 space-y-1 overflow-y-auto">
                {settings.customBlockedDomains.map((rule) => {
                  const isAllow = rule.trim().startsWith('@@');
                  return (
                    <div
                      key={rule}
                      className="flex items-center justify-between gap-2 rounded-md bg-[var(--diynosk-surface)] px-2.5 py-1 text-[11px]"
                    >
                      <span className="min-w-0 truncate font-mono">
                        {isAllow ? rule.slice(2) : rule}
                      </span>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <span
                          className={`text-[10px] font-medium ${
                            isAllow ? 'text-[#10B981]' : 'text-[#F87171]'
                          }`}
                        >
                          {isAllow ? 'Allow' : 'Block'}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateSettings({
                              customBlockedDomains: settings.customBlockedDomains.filter(
                                (r) => r !== rule
                              ),
                            })
                          }
                          aria-label={`Remove rule ${rule}`}
                          className="text-[var(--diynosk-muted)] hover:text-[var(--diynosk-text)]"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

          </div>
        )}
      </div>

      {/* One-click Brave Shred Action */}
      {currentHost && onShredHost && (
        <div className="border-b border-[var(--diynosk-border)] px-4 py-2.5">
          <button
            type="button"
            onClick={() => {
              onClose();
              onShredHost(currentHost);
            }}
            className="flex h-8 w-full items-center justify-center gap-1.5 rounded-lg border border-[#F87171]/30 bg-[#F87171]/10 text-xs font-medium text-[#F87171] transition-colors hover:bg-[#F87171]/20"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            Shred {currentHost} data &amp; close tabs
          </button>
        </div>
      )}

      {/* Footer Links */}
      <div className="flex items-center justify-between gap-2 px-4 py-2.5 text-[11px]">
        <button
          type="button"
          onClick={() => {
            onClose();
            onOpenSettingsSection('shields');
          }}
          className="inline-flex items-center gap-1.5 font-medium text-[var(--diynosk-muted)] hover:text-[var(--diynosk-text)]"
        >
          <Settings className="h-3.5 w-3.5" />
          Change global defaults
        </button>
        <button
          type="button"
          onClick={() => {
            onClose();
            onOpenInspector();
          }}
          className="inline-flex items-center gap-1 font-medium hover:underline"
          style={{ color: settings.accentColor }}
        >
          <Cpu className="h-3.5 w-3.5" />
          Inspector
        </button>
      </div>
    </div>
  );
}
