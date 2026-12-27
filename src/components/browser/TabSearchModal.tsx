import { useState } from 'react';
import { RotateCcw, Search, X } from 'lucide-react';
import { ClosedTabEntry, TabMeta } from '../../types/browser';
import { getDisplayHost } from '../../utils/url';
import { TabIcon } from './TabIcon';

interface TabSearchModalProps {
  open: boolean;
  tabs: TabMeta[];
  activeTabId: string | null;
  recentlyClosed: ClosedTabEntry[];
  accentColor: string;
  onSelectTab: (id: string) => void;
  onRestoreClosedTab: () => void;
  onClose: () => void;
}

export function TabSearchModal({
  open,
  tabs,
  activeTabId,
  recentlyClosed,
  accentColor,
  onSelectTab,
  onRestoreClosedTab,
  onClose,
}: TabSearchModalProps) {
  const [filter, setFilter] = useState('');

  if (!open) return null;

  const q = filter.trim().toLowerCase();
  const matchedTabs = tabs.filter(
    (t) =>
      t.title.toLowerCase().includes(q) || t.url.toLowerCase().includes(q)
  );
  const matchedClosed = recentlyClosed.filter(
    (c) =>
      c.title.toLowerCase().includes(q) || c.url.toLowerCase().includes(q)
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/45 pt-14"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-label="Search open and recently closed tabs"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md overflow-hidden rounded-xl border border-[var(--diynosk-border)] bg-[var(--diynosk-surface-elevated)] text-[var(--diynosk-text)] shadow-2xl"
      >
        <div className="flex items-center gap-2.5 border-b border-[var(--diynosk-border)] px-3.5 py-2.5">
          <Search className="h-4 w-4 shrink-0 text-[var(--diynosk-muted)]" />
          <label htmlFor="tab-search-input" className="sr-only">
            Search open tabs
          </label>
          <input
            id="tab-search-input"
            type="text"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Search open tabs or recently closed…"
            autoFocus
            className="w-full bg-transparent text-sm text-[var(--diynosk-text)] placeholder:text-[var(--diynosk-muted)] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close tab search"
            className="flex h-6 w-6 items-center justify-center rounded-md text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="diynosk-scroll max-h-80 overflow-y-auto p-2">
          <div className="px-2 py-1 text-[11px] font-medium text-[var(--diynosk-muted)]">
            Open tabs ({matchedTabs.length})
          </div>
          {matchedTabs.length === 0 ? (
            <p className="px-2 py-3 text-xs text-[var(--diynosk-muted)]">
              No matching open tabs.
            </p>
          ) : (
            matchedTabs.map((tab) => {
              const active = tab.id === activeTabId;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    onSelectTab(tab.id);
                    onClose();
                  }}
                  className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs transition-colors ${
                    active
                      ? 'bg-[var(--diynosk-hover)] font-medium text-[var(--diynosk-text)]'
                      : 'text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]'
                  }`}
                >
                  <TabIcon tab={tab} accentColor={accentColor} />
                  <span className="min-w-0 flex-1 truncate text-[var(--diynosk-text)]">
                    {tab.title}
                  </span>
                  <span className="truncate text-[11px] text-[var(--diynosk-muted)]">
                    {getDisplayHost(tab.url)}
                  </span>
                </button>
              );
            })
          )}

          {matchedClosed.length > 0 && (
            <>
              <div className="mt-2 border-t border-[var(--diynosk-border)] px-2 pb-1 pt-2 text-[11px] font-medium text-[var(--diynosk-muted)]">
                Recently closed
              </div>
              {matchedClosed.slice(0, 6).map((entry, index) => (
                <button
                  key={`${entry.url}-${entry.closedAt}`}
                  type="button"
                  onClick={() => {
                    if (index === 0) {
                      onRestoreClosedTab();
                    } else {
                      onRestoreClosedTab();
                    }
                    onClose();
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
                >
                  <RotateCcw className="h-3.5 w-3.5 shrink-0" />
                  <span className="min-w-0 flex-1 truncate text-[var(--diynosk-text)]">
                    {entry.title}
                  </span>
                  <span className="text-[11px]">Reopen</span>
                </button>
              ))}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
