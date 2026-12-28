import { useEffect, useState } from 'react';
import { FolderClock, Plus, Trash2, X } from 'lucide-react';
import { SavedSession } from '../../types/browser';

interface SessionsModalProps {
  open: boolean;
  sessions: SavedSession[];
  openWebTabCount: number;
  accentColor: string;
  onClose: () => void;
  onSaveSession: (name: string) => void;
  onRestoreSession: (session: SavedSession, replaceCurrent: boolean) => void;
  onDeleteSession: (id: string) => void;
}

function formatSessionDate(timestamp: number): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(new Date(timestamp));
  } catch {
    return '';
  }
}

export function SessionsModal({
  open,
  sessions,
  openWebTabCount,
  accentColor,
  onClose,
  onSaveSession,
  onRestoreSession,
  onDeleteSession,
}: SessionsModalProps) {
  const [name, setName] = useState('');

  useEffect(() => {
    if (!open) return;
    setName('');
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (openWebTabCount === 0) return;
    const trimmed = name.trim() || `Session ${sessions.length + 1}`;
    onSaveSession(trimmed);
    setName('');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Saved tab sessions"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl border border-[var(--diynosk-border)] bg-[var(--diynosk-surface-elevated)] text-[var(--diynosk-text)] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[var(--diynosk-border)] px-4 py-3">
          <div className="flex items-center gap-2">
            <FolderClock className="h-4 w-4 text-[var(--diynosk-muted)]" aria-hidden="true" />
            <h2 className="text-sm font-semibold">Saved sessions</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close saved sessions"
            className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-4 p-4">
          <form onSubmit={handleSubmit} className="space-y-2">
            <label htmlFor="dwok-session-name" className="block text-xs font-medium text-[var(--diynosk-muted)]">
              Save current tabs ({openWebTabCount} web {openWebTabCount === 1 ? 'tab' : 'tabs'})
            </label>
            <div className="flex items-center gap-2">
              <input
                id="dwok-session-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Session name (e.g. Research)"
                maxLength={60}
                autoFocus
                className="h-9 min-w-0 flex-1 rounded-lg border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] px-3 text-xs text-[var(--diynosk-text)] placeholder:text-[var(--diynosk-muted)] focus:border-[var(--diynosk-accent)] focus:outline-none"
              />
              <button
                type="submit"
                disabled={openWebTabCount === 0}
                className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg px-3 text-xs font-medium text-white transition-opacity disabled:opacity-40"
                style={{ backgroundColor: accentColor }}
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Save
              </button>
            </div>
            {openWebTabCount === 0 && (
              <p className="text-[11px] text-[var(--diynosk-muted)]">
                Open at least one web page tab to save a session.
              </p>
            )}
          </form>

          <div className="max-h-72 space-y-2 overflow-y-auto pr-0.5">
            {sessions.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[var(--diynosk-border)] px-4 py-6 text-center text-xs text-[var(--diynosk-muted)]">
                No saved sessions yet.
              </div>
            ) : (
              sessions.map((session) => (
                <div
                  key={session.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[var(--diynosk-border)] bg-[var(--diynosk-surface)] px-3 py-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-semibold text-[var(--diynosk-text)]">
                      {session.name}
                    </div>
                    <div className="mt-0.5 text-[11px] text-[var(--diynosk-muted)]">
                      {session.tabs.length} {session.tabs.length === 1 ? 'tab' : 'tabs'}
                      {session.createdAt ? ` · ${formatSessionDate(session.createdAt)}` : ''}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onRestoreSession(session, false)}
                      className="rounded-md border border-[var(--diynosk-border)] px-2 py-1 text-[11px] font-medium hover:bg-[var(--diynosk-hover)]"
                      title="Open tabs in addition to current tabs"
                    >
                      Open
                    </button>
                    <button
                      type="button"
                      onClick={() => onRestoreSession(session, true)}
                      className="rounded-md border border-[var(--diynosk-border)] px-2 py-1 text-[11px] font-medium hover:bg-[var(--diynosk-hover)]"
                      title="Replace current tabs with this session"
                    >
                      Replace
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteSession(session.id)}
                      aria-label={`Delete session ${session.name}`}
                      title="Delete session"
                      className="flex h-7 w-7 items-center justify-center rounded-md text-[var(--diynosk-muted)] hover:bg-[#F87171]/15 hover:text-[#F87171]"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
