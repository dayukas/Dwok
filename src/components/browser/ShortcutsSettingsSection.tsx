import { useEffect, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { BrowserSettings, ShortcutAction } from '../../types/browser';
import {
  CUSTOMIZABLE_SHORTCUTS,
  findShortcutConflict,
  formatComboForDisplay,
  getEffectiveCombo,
  keyboardEventToCombo,
} from '../../utils/shortcuts';

interface ShortcutsSettingsSectionProps {
  settings: BrowserSettings;
  onUpdateSettings: (patch: Partial<BrowserSettings>) => void;
}

const GROUPS = ['Tabs', 'Navigation', 'View', 'Tools'] as const;

export function ShortcutsSettingsSection({
  settings,
  onUpdateSettings,
}: ShortcutsSettingsSectionProps) {
  const [recordingAction, setRecordingAction] = useState<ShortcutAction | null>(null);
  const [conflictMsg, setConflictMsg] = useState<string>('');
  const overrides = settings.customShortcuts ?? {};
  const customizedCount = Object.values(overrides).filter(Boolean).length;

  useEffect(() => {
    if (!recordingAction) return;

    const handleCapture = (event: KeyboardEvent) => {
      event.preventDefault();
      event.stopPropagation();

      if (event.key === 'Escape') {
        setRecordingAction(null);
        setConflictMsg('');
        return;
      }

      const combo = keyboardEventToCombo(event);
      if (!combo) return;

      const conflict = findShortcutConflict(combo, recordingAction, overrides);
      if (conflict) {
        setConflictMsg(`"${formatComboForDisplay(combo)}" is already used by ${conflict.label}.`);
        return;
      }

      setConflictMsg('');
      const def = CUSTOMIZABLE_SHORTCUTS.find((s) => s.action === recordingAction);
      const nextOverrides = { ...overrides };
      if (def && def.defaultCombo.toLowerCase() === combo.toLowerCase()) {
        delete nextOverrides[recordingAction];
      } else {
        nextOverrides[recordingAction] = combo;
      }
      onUpdateSettings({ customShortcuts: nextOverrides });
      setRecordingAction(null);
    };

    window.addEventListener('keydown', handleCapture, true);
    return () => window.removeEventListener('keydown', handleCapture, true);
  }, [onUpdateSettings, overrides, recordingAction]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold">Keyboard Shortcuts</h2>
          <p className="mt-1 text-xs text-[var(--diynosk-muted)]">
            Click any shortcut to rebind it. Press <kbd className="rounded bg-[var(--diynosk-hover)] px-1.5 py-0.5 font-mono text-[10px]">Esc</kbd> to cancel recording.
          </p>
        </div>

        {customizedCount > 0 && (
          <button
            type="button"
            onClick={() => {
              setRecordingAction(null);
              setConflictMsg('');
              onUpdateSettings({ customShortcuts: {} });
            }}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--diynosk-border)] px-3 text-xs font-medium text-[var(--diynosk-muted)] transition-colors hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset all ({customizedCount})
          </button>
        )}
      </div>

      {conflictMsg && (
        <div className="rounded-lg border border-[#F59E0B]/40 bg-[#F59E0B]/10 px-3.5 py-2.5 text-xs text-[#FBBF24]">
          {conflictMsg}
        </div>
      )}

      {GROUPS.map((group) => {
        const items = CUSTOMIZABLE_SHORTCUTS.filter((s) => s.group === group);
        return (
          <section
            key={group}
            className="rounded-xl border border-[var(--diynosk-border)] bg-[var(--diynosk-surface)]"
          >
            <div className="border-b border-[var(--diynosk-border)] px-5 py-3">
              <h3 className="text-sm font-semibold">{group}</h3>
            </div>
            <div className="divide-y divide-[var(--diynosk-border)] px-5">
              {items.map((item) => {
                const isRecording = recordingAction === item.action;
                const current = getEffectiveCombo(item.action, overrides);
                const isCustom = Boolean(overrides[item.action]);

                return (
                  <div
                    key={item.action}
                    className="flex flex-wrap items-center justify-between gap-3 py-3"
                  >
                    <span className="text-xs font-medium text-[var(--diynosk-text)]">
                      {item.label}
                    </span>

                    <div className="flex items-center gap-2">
                      {isCustom && !isRecording && (
                        <button
                          type="button"
                          onClick={() => {
                            const next = { ...overrides };
                            delete next[item.action];
                            onUpdateSettings({ customShortcuts: next });
                          }}
                          title={`Reset to ${formatComboForDisplay(item.defaultCombo)}`}
                          aria-label={`Reset shortcut for ${item.label}`}
                          className="text-[var(--diynosk-muted)] hover:text-[var(--diynosk-text)]"
                        >
                          <RotateCcw className="h-3 w-3" aria-hidden="true" />
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          setConflictMsg('');
                          setRecordingAction(isRecording ? null : item.action);
                        }}
                        className={`min-w-[128px] rounded-lg border px-3 py-1.5 font-mono text-[11px] transition-colors ${
                          isRecording
                            ? 'border-[var(--diynosk-accent)] bg-[var(--diynosk-surface-elevated)] text-[var(--diynosk-text)]'
                            : isCustom
                              ? 'border-[var(--diynosk-accent)]/60 bg-[var(--diynosk-omnibox)] text-[var(--diynosk-text)] hover:bg-[var(--diynosk-hover)]'
                              : 'border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]'
                        }`}
                        style={isRecording ? { borderColor: settings.accentColor } : undefined}
                      >
                        {isRecording ? 'Press keys…' : formatComboForDisplay(current)}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
