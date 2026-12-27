import { useState } from 'react';
import {
  Bookmark,
  BookMarked,
  Cpu,
  Download,
  EyeOff,
  History,
  Pin,
  Plus,
  Settings,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { DrawerTab, TabGroup, TabMeta } from '../../types/browser';
import { sortTabsPinnedFirst, TAB_GROUP_COLORS } from '../../utils/browserState';
import { TabIcon } from './TabIcon';

interface TabSidebarProps {
  tabs: TabMeta[];
  groups: TabGroup[];
  activeTabId: string | null;
  activeDrawer: DrawerTab;
  accentColor: string;
  downloadsCount: number;
  onSelectTab: (id: string) => void;
  onCloseTab: (id: string) => void;
  onToggleMuteTab: (id: string) => void;
  onReorderTab: (sourceId: string, targetId: string) => void;
  onTabContextMenu: (tabId: string, x: number, y: number) => void;
  onNewTab: (isPrivate?: boolean) => void;
  onOpenDrawer: (drawer: DrawerTab) => void;
}

export function TabSidebar({
  tabs,
  groups,
  activeTabId,
  activeDrawer,
  accentColor,
  downloadsCount,
  onSelectTab,
  onCloseTab,
  onToggleMuteTab,
  onReorderTab,
  onTabContextMenu,
  onNewTab,
  onOpenDrawer,
}: TabSidebarProps) {
  const [dragTabId, setDragTabId] = useState<string | null>(null);
  const [dragOverTabId, setDragOverTabId] = useState<string | null>(null);
  const orderedTabs = sortTabsPinnedFirst(tabs);
  const groupMap = new Map(groups.map((g) => [g.id, g]));

  return (
    <aside
      aria-label="Tab sidebar"
      style={{ width: 'var(--diynosk-sidebar-w, 232px)' }}
      className="flex h-full shrink-0 flex-col border-r border-[var(--diynosk-border)] bg-[var(--diynosk-surface)] p-2.5 text-[var(--diynosk-text)]"
    >
      <div className="flex gap-1.5">
        <button
          type="button"
          onClick={() => onNewTab(false)}
          className="flex h-9 flex-1 items-center justify-between rounded-lg border border-[var(--diynosk-border)] bg-[var(--diynosk-surface-elevated)] px-3 text-xs font-medium transition-colors hover:bg-[var(--diynosk-hover)] focus-visible:outline-2 focus-visible:outline-[var(--diynosk-accent)]"
        >
          <span className="flex items-center gap-2">
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            New Tab
          </span>
          <kbd className="font-mono text-[10px] text-[var(--diynosk-muted)]">Ctrl+T</kbd>
        </button>

        <button
          type="button"
          onClick={() => onNewTab(true)}
          aria-label="New private tab"
          title="New Private Tab (Ctrl+Shift+N)"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--diynosk-border)] bg-[var(--diynosk-surface-elevated)] text-[var(--diynosk-muted)] transition-colors hover:text-[#A78BFA]"
        >
          <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      <div
        role="tablist"
        aria-orientation="vertical"
        aria-label="Open tabs"
        className="diynosk-scroll mt-3 flex-1 space-y-1 overflow-y-auto pr-0.5"
      >
        {orderedTabs.map((tab) => {
          const isActive = tab.id === activeTabId;
          const grp = tab.groupId ? groupMap.get(tab.groupId) : undefined;
          return (
            <div
              key={tab.id}
              role="tab"
              aria-selected={isActive}
              draggable
              onDragStart={() => setDragTabId(tab.id)}
              onDragOver={(e) => {
                e.preventDefault();
                if (dragTabId && dragTabId !== tab.id) setDragOverTabId(tab.id);
              }}
              onDragLeave={() => {
                if (dragOverTabId === tab.id) setDragOverTabId(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                if (dragTabId && dragTabId !== tab.id) {
                  onReorderTab(dragTabId, tab.id);
                }
                setDragTabId(null);
                setDragOverTabId(null);
              }}
              onDragEnd={() => {
                setDragTabId(null);
                setDragOverTabId(null);
              }}
              onContextMenu={(e) => {
                e.preventDefault();
                onTabContextMenu(tab.id, e.clientX, e.clientY);
              }}
              className={`group flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs transition-colors ${
                isActive
                  ? 'bg-[var(--diynosk-surface-elevated)] text-[var(--diynosk-text)] ring-1 ring-[var(--diynosk-border)]'
                  : 'text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]'
              } ${tab.isSleeping && !isActive ? 'opacity-60' : ''} ${
                dragOverTabId === tab.id
                  ? 'ring-1 ring-[var(--diynosk-accent)]'
                  : ''
              }`}
            >
              <button
                type="button"
                onClick={() => onSelectTab(tab.id)}
                className="flex min-w-0 flex-1 items-center gap-2 text-left focus-visible:outline-none"
              >
                {grp && (
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    title={grp.name}
                    style={{ backgroundColor: TAB_GROUP_COLORS[grp.color].hex }}
                  />
                )}
                <TabIcon tab={tab} accentColor={accentColor} />
                <span className="truncate font-medium">{tab.title}</span>
                {tab.isPinned && (
                  <Pin
                    className="h-3 w-3 shrink-0 text-[var(--diynosk-muted)]"
                    aria-label="Pinned"
                  />
                )}
              </button>

              {!tab.isInternal && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleMuteTab(tab.id);
                  }}
                  aria-label={tab.isMuted ? `Unmute ${tab.title}` : `Mute ${tab.title}`}
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded transition-opacity hover:bg-[var(--diynosk-hover)] ${
                    tab.isMuted
                      ? 'text-[#F59E0B] opacity-100'
                      : 'opacity-0 group-hover:opacity-70 focus:opacity-100'
                  }`}
                >
                  {tab.isMuted ? (
                    <VolumeX className="h-3 w-3" aria-hidden="true" />
                  ) : (
                    <Volume2 className="h-3 w-3" aria-hidden="true" />
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onCloseTab(tab.id);
                }}
                aria-label={`Close tab ${tab.title}`}
                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded transition-opacity hover:bg-[var(--diynosk-hover)] ${
                  isActive ? 'opacity-70' : 'opacity-0 group-hover:opacity-70 focus:opacity-100'
                }`}
              >
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </div>

      <div className="mt-2 grid grid-cols-6 gap-0.5 border-t border-[var(--diynosk-border)] pt-2.5">
        <button
          type="button"
          onClick={() => onOpenDrawer(activeDrawer === 'bookmarks' ? null : 'bookmarks')}
          aria-label="Bookmarks"
          aria-pressed={activeDrawer === 'bookmarks'}
          title="Bookmarks"
          className={`flex h-8 items-center justify-center rounded-md transition-colors ${
            activeDrawer === 'bookmarks'
              ? 'bg-[var(--diynosk-hover)] text-[var(--diynosk-text)]'
              : 'text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]'
          }`}
        >
          <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={() =>
            onOpenDrawer(activeDrawer === 'reading-list' ? null : 'reading-list')
          }
          aria-label="Reading list"
          aria-pressed={activeDrawer === 'reading-list'}
          title="Reading List"
          className={`flex h-8 items-center justify-center rounded-md transition-colors ${
            activeDrawer === 'reading-list'
              ? 'bg-[var(--diynosk-hover)] text-[var(--diynosk-text)]'
              : 'text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]'
          }`}
        >
          <BookMarked className="h-3.5 w-3.5" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={() => onOpenDrawer(activeDrawer === 'history' ? null : 'history')}
          aria-label="History"
          aria-pressed={activeDrawer === 'history'}
          title="History (Ctrl+H)"
          className={`flex h-8 items-center justify-center rounded-md transition-colors ${
            activeDrawer === 'history'
              ? 'bg-[var(--diynosk-hover)] text-[var(--diynosk-text)]'
              : 'text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]'
          }`}
        >
          <History className="h-3.5 w-3.5" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={() => onOpenDrawer(activeDrawer === 'downloads' ? null : 'downloads')}
          aria-label={`Downloads${downloadsCount > 0 ? ` (${downloadsCount})` : ''}`}
          aria-pressed={activeDrawer === 'downloads'}
          title="Downloads (Ctrl+J)"
          className={`flex h-8 items-center justify-center gap-0.5 rounded-md transition-colors ${
            activeDrawer === 'downloads'
              ? 'bg-[var(--diynosk-hover)] text-[var(--diynosk-text)]'
              : 'text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]'
          }`}
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          {downloadsCount > 0 && (
            <span className="font-mono-tabular text-[10px]">{downloadsCount}</span>
          )}
        </button>

        <button
          type="button"
          onClick={() => onOpenDrawer(activeDrawer === 'devtools' ? null : 'devtools')}
          aria-label="Privacy inspector"
          aria-pressed={activeDrawer === 'devtools'}
          title="Privacy & Shields Inspector (F12)"
          className={`flex h-8 items-center justify-center rounded-md transition-colors ${
            activeDrawer === 'devtools'
              ? 'bg-[var(--diynosk-hover)] text-[var(--diynosk-text)]'
              : 'text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]'
          }`}
        >
          <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={() => onOpenDrawer(activeDrawer === 'settings' ? null : 'settings')}
          aria-label="Settings"
          aria-pressed={activeDrawer === 'settings'}
          title="Settings"
          className={`flex h-8 items-center justify-center rounded-md transition-colors ${
            activeDrawer === 'settings'
              ? 'bg-[var(--diynosk-hover)] text-[var(--diynosk-text)]'
              : 'text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]'
          }`}
        >
          <Settings className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </aside>
  );
}
