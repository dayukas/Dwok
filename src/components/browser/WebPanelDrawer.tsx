import { FormEvent, useEffect, useState } from 'react';
import {
  ExternalLink,
  Globe,
  Languages,
  Music2,
  Plus,
  StickyNote,
  Trash2,
  X,
} from 'lucide-react';
import { WebPanelItem } from '../../types/browser';
import { WEB_PREVIEW_NOTES_KEY } from '../../utils/browserState';
import { getDisplayHost } from '../../utils/url';

interface WebPanelDrawerProps {
  open: boolean;
  panels: WebPanelItem[];
  activePanelId: string | null;
  isDesktop: boolean;
  accentColor: string;
  onSelectPanel: (id: string) => void;
  onAddPanel: (panel: WebPanelItem) => void;
  onRemovePanel: (id: string) => void;
  onOpenInTab: (url: string) => void;
  onClose: () => void;
}

function PanelIcon({ panel, className }: { panel: WebPanelItem; className?: string }) {
  if (panel.kind === 'notes') return <StickyNote className={className} aria-hidden="true" />;
  const lower = `${panel.title} ${panel.url}`.toLowerCase();
  if (lower.includes('vesper') || lower.includes('music')) {
    return <Music2 className={className} aria-hidden="true" />;
  }
  if (lower.includes('translate')) {
    return <Languages className={className} aria-hidden="true" />;
  }
  return <Globe className={className} aria-hidden="true" />;
}

function sanitizePanelUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const candidate = trimmed.includes('://') ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function WebPanelDrawer({
  open,
  panels,
  activePanelId,
  isDesktop,
  accentColor,
  onSelectPanel,
  onAddPanel,
  onRemovePanel,
  onOpenInTab,
  onClose,
}: WebPanelDrawerProps) {
  const [notes, setNotes] = useState<string>(() => {
    try {
      return window.localStorage.getItem(WEB_PREVIEW_NOTES_KEY) ?? '';
    } catch {
      return '';
    }
  });
  const [adding, setAdding] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newUrl, setNewUrl] = useState('');
  const [formError, setFormError] = useState('');

  useEffect(() => {
    try {
      window.localStorage.setItem(WEB_PREVIEW_NOTES_KEY, notes);
    } catch {
      // Ignore storage quota issues
    }
  }, [notes]);

  if (!open) return null;

  const activePanel = panels.find((p) => p.id === activePanelId) ?? panels[0] ?? null;

  const handleCreatePanel = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const validUrl = sanitizePanelUrl(newUrl);
    if (!validUrl) {
      setFormError('Enter a valid https:// or http:// URL.');
      return;
    }
    const label = newTitle.trim() || getDisplayHost(validUrl);
    const created: WebPanelItem = {
      id: `panel-${Math.random().toString(36).slice(2, 9)}`,
      title: label,
      url: validUrl,
      kind: 'url',
    };
    setFormError('');
    setNewTitle('');
    setNewUrl('');
    setAdding(false);
    onAddPanel(created);
    onSelectPanel(created.id);
  };

  return (
    <aside
      aria-label="Side Web Panel"
      className="flex h-full w-[min(360px,90vw)] shrink-0 flex-col border-l border-[var(--diynosk-border)] bg-[var(--diynosk-surface)] text-[var(--diynosk-text)]"
    >
      {/* Compact Header with Panel Tabs */}
      <div className="flex h-11 shrink-0 items-center gap-1 border-b border-[var(--diynosk-border)] px-2">
        <div className="diynosk-scroll flex min-w-0 flex-1 items-center gap-1 overflow-x-auto">
          {panels.map((panel) => {
            const active = activePanel?.id === panel.id;
            return (
              <button
                key={panel.id}
                type="button"
                onClick={() => {
                  setAdding(false);
                  onSelectPanel(panel.id);
                }}
                title={panel.title}
                className={`inline-flex h-7 shrink-0 items-center gap-1.5 rounded-lg px-2 text-[11px] font-medium transition-colors ${
                  active
                    ? 'bg-[var(--diynosk-surface-elevated)] text-[var(--diynosk-text)] ring-1 ring-[var(--diynosk-border)]'
                    : 'text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]'
                }`}
              >
                <PanelIcon
                  panel={panel}
                  className="h-3.5 w-3.5 shrink-0"
                />
                <span className="max-w-[78px] truncate">{panel.title}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setAdding((prev) => !prev)}
          aria-label="Pin custom web panel"
          title="Pin site to side panel"
          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-colors ${
            adding
              ? 'bg-[var(--diynosk-hover)] text-[var(--diynosk-text)]'
              : 'text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]'
          }`}
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close side web panel"
          title="Close panel (Ctrl+E)"
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[var(--diynosk-muted)] transition-colors hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* Add Custom Panel Form */}
      {adding && (
        <form
          onSubmit={handleCreatePanel}
          className="space-y-2 border-b border-[var(--diynosk-border)] bg-[var(--diynosk-surface-elevated)] p-3"
        >
          <div className="text-xs font-medium">Pin a site to your sidebar</div>
          <input
            type="text"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Label (e.g. Docs, Vesper)"
            aria-label="Web panel label"
            className="h-8 w-full rounded-lg border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] px-2.5 text-xs placeholder:text-[var(--diynosk-muted)] focus:border-[var(--diynosk-accent)] focus:outline-none"
          />
          <input
            type="text"
            value={newUrl}
            onChange={(e) => {
              setNewUrl(e.target.value);
              if (formError) setFormError('');
            }}
            placeholder="https://example.com"
            aria-label="Web panel URL"
            className="h-8 w-full rounded-lg border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] px-2.5 font-mono text-xs placeholder:font-sans placeholder:text-[var(--diynosk-muted)] focus:border-[var(--diynosk-accent)] focus:outline-none"
          />
          {formError && <p className="text-[11px] text-[#F87171]">{formError}</p>}
          <div className="flex justify-end gap-1.5">
            <button
              type="button"
              onClick={() => {
                setAdding(false);
                setFormError('');
              }}
              className="h-7 rounded-lg px-2.5 text-[11px] text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="h-7 rounded-lg px-3 text-[11px] font-medium text-white"
              style={{ backgroundColor: accentColor }}
            >
              Pin panel
            </button>
          </div>
        </form>
      )}

      {/* Active Panel Content */}
      {activePanel?.kind === 'notes' ? (
        <div className="flex min-h-0 flex-1 flex-col p-3">
          <div className="mb-2 flex items-center justify-between text-[11px] text-[var(--diynosk-muted)]">
            <span>Local scratchpad · saved automatically</span>
            {notes && (
              <button
                type="button"
                onClick={() => setNotes('')}
                className="hover:text-[var(--diynosk-text)]"
              >
                Clear
              </button>
            )}
          </div>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Jot down links, quick ideas, or snippets while browsing…"
            aria-label="Quick notes"
            className="diynosk-scroll min-h-0 flex-1 resize-none rounded-xl border border-[var(--diynosk-border)] bg-[var(--diynosk-bg)] p-3 text-xs leading-relaxed text-[var(--diynosk-text)] placeholder:text-[var(--diynosk-muted)] focus:border-[var(--diynosk-accent)] focus:outline-none"
          />
          <div className="mt-2 flex items-center justify-between font-mono-tabular text-[10px] text-[var(--diynosk-muted)]">
            <span>{notes.length} chars</span>
            <span>Zero network · Local only</span>
          </div>
        </div>
      ) : activePanel ? (
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--diynosk-border)] px-3 py-2 text-[11px]">
            <span className="min-w-0 truncate font-mono text-[var(--diynosk-muted)]">
              {getDisplayHost(activePanel.url)}
            </span>
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={() => onOpenInTab(activePanel.url)}
                title="Open in full tab"
                className="inline-flex h-6 items-center gap-1 rounded px-2 text-[11px] font-medium text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
              >
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
                Tab
              </button>
              <button
                type="button"
                onClick={() => onRemovePanel(activePanel.id)}
                aria-label={`Remove panel ${activePanel.title}`}
                title="Unpin panel"
                className="flex h-6 w-6 items-center justify-center rounded text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)] hover:text-[#F87171]"
              >
                <Trash2 className="h-3 w-3" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="flex min-h-0 flex-1 flex-col items-center justify-center px-5 py-8 text-center">
            <div
              className="flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--diynosk-border)] bg-[var(--diynosk-surface-elevated)]"
              style={{ color: accentColor }}
            >
              <PanelIcon panel={activePanel} className="h-5 w-5" />
            </div>
            <h3 className="mt-3 text-sm font-semibold">{activePanel.title}</h3>
            <p className="mt-1 max-w-[260px] text-[11px] leading-relaxed text-[var(--diynosk-muted)]">
              {isDesktop
                ? 'On Windows WebView2, open pinned web apps in a dedicated isolated tab to avoid frame blocking and keep IPC locked down.'
                : 'Many web apps block embedded iframes (X-Frame-Options). Open directly in a tab for full functionality.'}
            </p>
            <button
              type="button"
              onClick={() => onOpenInTab(activePanel.url)}
              className="mt-4 inline-flex h-8 items-center gap-1.5 rounded-lg px-3.5 text-xs font-medium text-white transition-opacity hover:opacity-90"
              style={{ backgroundColor: accentColor }}
            >
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              Open {activePanel.title}
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center p-6 text-center text-xs text-[var(--diynosk-muted)]">
          <p>No side panels pinned yet.</p>
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="mt-3 font-medium underline underline-offset-2 hover:text-[var(--diynosk-text)]"
          >
            Pin your first panel
          </button>
        </div>
      )}
    </aside>
  );
}
