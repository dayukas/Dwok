import { KeyboardEvent, useEffect, useMemo, useState } from 'react';
import { Bookmark, RotateCcw, Search, Terminal, X } from 'lucide-react';
import {
  Bookmark as BookmarkItem,
  ClosedTabEntry,
  CommandAction,
  TabMeta,
} from '../../types/browser';
import { getBrowserCommands } from '../../utils/browserState';
import { getDisplayHost } from '../../utils/url';
import { TabIcon } from './TabIcon';

interface TabSearchModalProps {
  open: boolean;
  tabs: TabMeta[];
  activeTabId: string | null;
  recentlyClosed: ClosedTabEntry[];
  bookmarks: BookmarkItem[];
  accentColor: string;
  onSelectTab: (id: string) => void;
  onRestoreClosedTab: (index: number) => void;
  onOpenUrl: (url: string) => void;
  onRunCommand: (commandId: string) => void;
  onClose: () => void;
}

const ALL_COMMANDS: CommandAction[] = getBrowserCommands();

export function TabSearchModal({
  open,
  tabs,
  activeTabId,
  recentlyClosed,
  bookmarks,
  accentColor,
  onSelectTab,
  onRestoreClosedTab,
  onOpenUrl,
  onRunCommand,
  onClose,
}: TabSearchModalProps) {
  const [filter, setFilter] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (open) {
      setFilter('');
      setActiveIndex(0);
    }
  }, [open]);

  const raw = filter.trim();
  const commandOnly = raw.startsWith('>');
  const q = (commandOnly ? raw.slice(1) : raw).trim().toLowerCase();

  const matchedCommands = useMemo(
    () =>
      ALL_COMMANDS.filter(
        (cmd) =>
          !q ||
          cmd.label.toLowerCase().includes(q) ||
          cmd.group.toLowerCase().includes(q)
      ),
    [q]
  );

  const matchedTabs = useMemo(
    () =>
      commandOnly
        ? []
        : tabs.filter(
            (t) =>
              t.title.toLowerCase().includes(q) || t.url.toLowerCase().includes(q)
          ),
    [commandOnly, q, tabs]
  );

  // Preserve original indices so restoring a specific closed tab removes the right entry.
  const matchedClosed = useMemo(
    () =>
      commandOnly
        ? []
        : recentlyClosed
            .map((entry, originalIndex) => ({ entry, originalIndex }))
            .filter(
              ({ entry }) =>
                entry.title.toLowerCase().includes(q) ||
                entry.url.toLowerCase().includes(q)
            )
            .slice(0, 5),
    [commandOnly, q, recentlyClosed]
  );

  const matchedBookmarks = useMemo(
    () =>
      !commandOnly && q
        ? bookmarks
            .filter(
              (b) =>
                b.title.toLowerCase().includes(q) ||
                b.url.toLowerCase().includes(q)
            )
            .slice(0, 5)
        : [],
    [bookmarks, commandOnly, q]
  );

  const visibleCommands = useMemo(
    () =>
      commandOnly || q
        ? commandOnly
          ? matchedCommands
          : matchedCommands.slice(0, 6)
        : [],
    [commandOnly, matchedCommands, q]
  );

  // Flatten actionable rows so ArrowUp/ArrowDown/Enter move cleanly across all sections.
  const flatActions = useMemo(() => {
    const actions: Array<() => void> = [];
    for (const t of matchedTabs) {
      actions.push(() => {
        onSelectTab(t.id);
        onClose();
      });
    }
    for (const c of matchedClosed) {
      actions.push(() => {
        onRestoreClosedTab(c.originalIndex);
        onClose();
      });
    }
    for (const bm of matchedBookmarks) {
      actions.push(() => {
        onOpenUrl(bm.url);
        onClose();
      });
    }
    for (const cmd of visibleCommands) {
      actions.push(() => {
        onRunCommand(cmd.id);
        onClose();
      });
    }
    return actions;
  }, [
    matchedBookmarks,
    matchedClosed,
    matchedTabs,
    onClose,
    onOpenUrl,
    onRestoreClosedTab,
    onRunCommand,
    onSelectTab,
    visibleCommands,
  ]);

  useEffect(() => {
    setActiveIndex(0);
  }, [filter]);

  if (!open) return null;

  const clampedIndex = flatActions.length > 0 ? Math.min(activeIndex, flatActions.length - 1) : -1;

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (flatActions.length > 0) {
        setActiveIndex((prev) => (prev + 1) % flatActions.length);
      }
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (flatActions.length > 0) {
        setActiveIndex((prev) => (prev - 1 + flatActions.length) % flatActions.length);
      }
    } else if (event.key === 'Enter' && clampedIndex >= 0) {
      event.preventDefault();
      flatActions[clampedIndex]();
    }
  };

  let cursor = 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/45 px-4 pt-14"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Quick switch tabs and run commands"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md overflow-hidden rounded-xl border border-[var(--diynosk-border)] bg-[var(--diynosk-surface-elevated)] text-[var(--diynosk-text)] shadow-2xl"
      >
        <div className="flex items-center gap-2.5 border-b border-[var(--diynosk-border)] px-3.5 py-2.5">
          {commandOnly ? (
            <Terminal className="h-4 w-4 shrink-0" style={{ color: accentColor }} />
          ) : (
            <Search className="h-4 w-4 shrink-0 text-[var(--diynosk-muted)]" />
          )}
          <label htmlFor="tab-search-input" className="sr-only">
            Search open tabs, closed tabs, bookmarks, or type &gt; for commands
          </label>
          <input
            id="tab-search-input"
            type="text"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Search tabs, bookmarks, or type > for commands…"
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
          {!commandOnly && (
            <>
              <div className="px-2 py-1 text-[11px] font-medium text-[var(--diynosk-muted)]">
                Open tabs ({matchedTabs.length})
              </div>
              {matchedTabs.length === 0 ? (
                <p className="px-2 py-2.5 text-xs text-[var(--diynosk-muted)]">
                  No matching open tabs.
                </p>
              ) : (
                matchedTabs.map((tab) => {
                  const idx = cursor++;
                  const selected = idx === clampedIndex;
                  const active = tab.id === activeTabId;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => {
                        onSelectTab(tab.id);
                        onClose();
                      }}
                      className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs transition-colors ${
                        selected || active
                          ? 'bg-[var(--diynosk-hover)] text-[var(--diynosk-text)]'
                          : 'text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]'
                      } ${active ? 'font-medium' : ''}`}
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
            </>
          )}

          {matchedClosed.length > 0 && (
            <>
              <div className="mt-2 border-t border-[var(--diynosk-border)] px-2 pt-2 pb-1 text-[11px] font-medium text-[var(--diynosk-muted)]">
                Recently closed
              </div>
              {matchedClosed.map(({ entry, originalIndex }) => {
                const idx = cursor++;
                const selected = idx === clampedIndex;
                return (
                  <button
                    key={`${entry.url}-${entry.closedAt}`}
                    type="button"
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => {
                      onRestoreClosedTab(originalIndex);
                      onClose();
                    }}
                    className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs transition-colors ${
                      selected
                        ? 'bg-[var(--diynosk-hover)] text-[var(--diynosk-text)]'
                        : 'text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]'
                    }`}
                  >
                    <RotateCcw className="h-3.5 w-3.5 shrink-0" />
                    <span className="min-w-0 flex-1 truncate text-[var(--diynosk-text)]">
                      {entry.title}
                    </span>
                    <span className="text-[11px]">Reopen</span>
                  </button>
                );
              })}
            </>
          )}

          {matchedBookmarks.length > 0 && (
            <>
              <div className="mt-2 border-t border-[var(--diynosk-border)] px-2 pt-2 pb-1 text-[11px] font-medium text-[var(--diynosk-muted)]">
                Bookmarks
              </div>
              {matchedBookmarks.map((bm) => {
                const idx = cursor++;
                const selected = idx === clampedIndex;
                return (
                  <button
                    key={bm.id}
                    type="button"
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => {
                      onOpenUrl(bm.url);
                      onClose();
                    }}
                    className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs transition-colors ${
                      selected
                        ? 'bg-[var(--diynosk-hover)] text-[var(--diynosk-text)]'
                        : 'text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]'
                    }`}
                  >
                    <Bookmark
                      className="h-3.5 w-3.5 shrink-0"
                      style={{ color: accentColor }}
                    />
                    <span className="min-w-0 flex-1 truncate text-[var(--diynosk-text)]">
                      {bm.title}
                    </span>
                    <span className="truncate text-[11px]">
                      {getDisplayHost(bm.url)}
                    </span>
                  </button>
                );
              })}
            </>
          )}

          {visibleCommands.length > 0 && (
            <>
              <div
                className={`${
                  commandOnly ? '' : 'mt-2 border-t border-[var(--diynosk-border)] pt-2'
                } px-2 pb-1 text-[11px] font-medium text-[var(--diynosk-muted)]`}
              >
                Commands ({matchedCommands.length})
              </div>
              {visibleCommands.map((cmd) => {
                const idx = cursor++;
                const selected = idx === clampedIndex;
                return (
                  <button
                    key={cmd.id}
                    type="button"
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => {
                      onRunCommand(cmd.id);
                      onClose();
                    }}
                    className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs transition-colors ${
                      selected
                        ? 'bg-[var(--diynosk-hover)] text-[var(--diynosk-text)]'
                        : 'text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]'
                    }`}
                  >
                    <Terminal className="h-3.5 w-3.5 shrink-0" />
                    <span className="min-w-0 flex-1 truncate text-[var(--diynosk-text)]">
                      {cmd.label}
                    </span>
                    {cmd.shortcut ? (
                      <kbd className="font-mono text-[10px] opacity-75">{cmd.shortcut}</kbd>
                    ) : (
                      <span className="text-[10px] opacity-70">{cmd.group}</span>
                    )}
                  </button>
                );
              })}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
