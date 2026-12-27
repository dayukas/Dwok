import { Bookmark, Download, History, Plus, Settings, X } from 'lucide-react';
import { DrawerTab, TabMeta } from '../../types/browser';
import { TabIcon } from './TabIcon';

interface TabSidebarProps {
  tabs: TabMeta[];
  activeTabId: string | null;
  activeDrawer: DrawerTab;
  accentColor: string;
  downloadsCount: number;
  onSelectTab: (id: string) => void;
  onCloseTab: (id: string) => void;
  onNewTab: () => void;
  onOpenDrawer: (drawer: DrawerTab) => void;
}

export function TabSidebar({
  tabs,
  activeTabId,
  activeDrawer,
  accentColor,
  downloadsCount,
  onSelectTab,
  onCloseTab,
  onNewTab,
  onOpenDrawer,
}: TabSidebarProps) {
  return (
    <aside
      aria-label="Tab sidebar"
      className="flex h-full w-[228px] shrink-0 flex-col border-r border-[var(--diynosk-border)] bg-[var(--diynosk-surface)] p-2.5"
    >
      <button
        type="button"
        onClick={onNewTab}
        className="flex h-9 w-full items-center justify-between rounded-lg border border-white/8 bg-white/[0.03] px-3 text-xs font-medium text-[#D5DAE3] transition-colors hover:border-white/15 hover:bg-white/[0.07] hover:text-white focus-visible:outline-2 focus-visible:outline-[var(--diynosk-accent)]"
      >
        <span className="flex items-center gap-2">
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          New Tab
        </span>
        <kbd className="font-mono text-[10px] text-[#6D7584]">Ctrl+T</kbd>
      </button>

      <div
        role="tablist"
        aria-orientation="vertical"
        aria-label="Open tabs"
        className="diynosk-scroll mt-3 flex-1 space-y-1 overflow-y-auto pr-0.5"
      >
        {tabs.map((tab) => {
          const isActive = tab.id === activeTabId;
          return (
            <div
              key={tab.id}
              role="tab"
              aria-selected={isActive}
              className={`group flex h-9 items-center gap-2 rounded-lg px-2.5 text-xs transition-colors ${
                isActive
                  ? 'bg-[var(--diynosk-surface-elevated)] text-white ring-1 ring-white/10'
                  : 'text-[#9BA3B4] hover:bg-white/[0.04] hover:text-[#E2E6EE]'
              }`}
            >
              <button
                type="button"
                onClick={() => onSelectTab(tab.id)}
                className="flex min-w-0 flex-1 items-center gap-2.5 text-left focus-visible:outline-none"
              >
                <TabIcon tab={tab} accentColor={accentColor} />
                <span className="truncate font-medium">{tab.title}</span>
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onCloseTab(tab.id);
                }}
                aria-label={`Close tab ${tab.title}`}
                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded transition-opacity hover:bg-white/10 hover:text-white ${
                  isActive ? 'opacity-70' : 'opacity-0 group-hover:opacity-70 focus:opacity-100'
                }`}
              >
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </div>

      <div className="mt-2 grid grid-cols-4 gap-1 border-t border-[var(--diynosk-border)] pt-2.5">
        <button
          type="button"
          onClick={() => onOpenDrawer(activeDrawer === 'bookmarks' ? null : 'bookmarks')}
          aria-label="Bookmarks"
          aria-pressed={activeDrawer === 'bookmarks'}
          title="Bookmarks"
          className={`flex h-8 items-center justify-center rounded-md transition-colors ${
            activeDrawer === 'bookmarks'
              ? 'bg-white/10 text-white'
              : 'text-[#8E96A6] hover:bg-white/6 hover:text-[#ECEEF2]'
          }`}
        >
          <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={() => onOpenDrawer(activeDrawer === 'history' ? null : 'history')}
          aria-label="History"
          aria-pressed={activeDrawer === 'history'}
          title="History (Ctrl+H)"
          className={`flex h-8 items-center justify-center rounded-md transition-colors ${
            activeDrawer === 'history'
              ? 'bg-white/10 text-white'
              : 'text-[#8E96A6] hover:bg-white/6 hover:text-[#ECEEF2]'
          }`}
        >
          <History className="h-3.5 w-3.5" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={() => onOpenDrawer(activeDrawer === 'downloads' ? null : 'downloads')}
          aria-label={`Downloads${downloadsCount > 0 ? ` (${downloadsCount})` : ''}`}
          aria-pressed={activeDrawer === 'downloads'}
          title="Downloads"
          className={`flex h-8 items-center justify-center gap-1 rounded-md transition-colors ${
            activeDrawer === 'downloads'
              ? 'bg-white/10 text-white'
              : 'text-[#8E96A6] hover:bg-white/6 hover:text-[#ECEEF2]'
          }`}
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          {downloadsCount > 0 && (
            <span className="font-mono-tabular text-[10px]">{downloadsCount}</span>
          )}
        </button>

        <button
          type="button"
          onClick={() => onOpenDrawer(activeDrawer === 'settings' ? null : 'settings')}
          aria-label="Settings"
          aria-pressed={activeDrawer === 'settings'}
          title="Settings"
          className={`flex h-8 items-center justify-center rounded-md transition-colors ${
            activeDrawer === 'settings'
              ? 'bg-white/10 text-white'
              : 'text-[#8E96A6] hover:bg-white/6 hover:text-[#ECEEF2]'
          }`}
        >
          <Settings className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </aside>
  );
}
