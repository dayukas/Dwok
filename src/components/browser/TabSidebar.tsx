import { useState } from 'react';
import {
  Bookmark,
  BookMarked,
  Cpu,
  Download,
  EyeOff,
  History,
  Languages,
  Moon,
  Music2,
  PanelLeftClose,
  PanelLeftOpen,
  Pin,
  Plus,
  Settings,
  StickyNote,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { BrowserSpace, DrawerTab, TabGroup, TabMeta, WebPanelItem } from '../../types/browser';
import { sortTabsPinnedFirst, TAB_GROUP_COLORS } from '../../utils/browserState';
import { TabIcon } from './TabIcon';

interface TabSidebarProps {
  tabs: TabMeta[];
  groups: TabGroup[];
  spaces: BrowserSpace[];
  activeSpaceId: string;
  collapsed: boolean;
  webPanels: WebPanelItem[];
  activePanelId: string | null;
  panelOpen: boolean;
  activeTabId: string | null;
  activeDrawer: DrawerTab;
  accentColor: string;
  downloadsCount: number;
  onSelectSpace: (spaceId: string) => void;
  onToggleCollapsed: () => void;
  onOpenPanel: (panelId: string) => void;
  onSleepIdleTabs: () => void;
  onSelectTab: (id: string) => void;
  onCloseTab: (id: string) => void;
  onToggleMuteTab: (id: string) => void;
  onReorderTab: (sourceId: string, targetId: string) => void;
  onTabContextMenu: (tabId: string, x: number, y: number) => void;
  onNewTab: (isPrivate?: boolean) => void;
  onOpenDrawer: (drawer: DrawerTab) => void;
}

function PanelMiniIcon({ panel }: { panel: WebPanelItem }) {
  if (panel.kind === 'notes') return <StickyNote className="h-3.5 w-3.5" aria-hidden="true" />;
  const lower = `${panel.title} ${panel.url}`.toLowerCase();
  if (lower.includes('vesper') || lower.includes('music')) {
    return <Music2 className="h-3.5 w-3.5" aria-hidden="true" />;
  }
  if (lower.includes('translate')) {
    return <Languages className="h-3.5 w-3.5" aria-hidden="true" />;
  }
  return (
    <span className="text-[10px] font-semibold leading-none">
      {panel.title.trim().charAt(0).toUpperCase() || 'W'}
    </span>
  );
}

export function TabSidebar({
  tabs,
  groups,
  spaces,
  activeSpaceId,
  collapsed,
  webPanels,
  activePanelId,
  panelOpen,
  activeTabId,
  activeDrawer,
  accentColor,
  downloadsCount,
  onSelectSpace,
  onToggleCollapsed,
  onOpenPanel,
  onSleepIdleTabs,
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

  const sleepingCount = orderedTabs.filter((t) => t.isSleeping).length;
  const awakeCount = orderedTabs.length - sleepingCount;
  const sleepableCount = orderedTabs.filter(
    (t) => t.id !== activeTabId && !t.isInternal && !t.isPinned && !t.isSleeping
  ).length;
  const activeSpace = spaces.find((s) => s.id === activeSpaceId) ?? spaces[0];

  if (collapsed) {
    return (
      <aside
        aria-label="Collapsed tab sidebar"
        className="flex h-full w-[52px] shrink-0 flex-col items-center border-r border-[var(--diynosk-border)] bg-[var(--diynosk-surface)] py-2.5 text-[var(--diynosk-text)]"
      >
        <button
          type="button"
          onClick={onToggleCollapsed}
          aria-label="Expand sidebar"
          title="Expand sidebar"
          className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--diynosk-muted)] transition-colors hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
        >
          <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
        </button>

        {/* Compact Space dots */}
        <div
          role="tablist"
          aria-label="Spaces"
          className="mt-2.5 flex flex-col items-center gap-1.5 border-b border-[var(--diynosk-border)] pb-2.5"
        >
          {spaces.map((space) => {
            const active = space.id === activeSpaceId;
            return (
              <button
                key={space.id}
                type="button"
                role="tab"
                aria-selected={active}
                aria-label={`${space.name} space`}
                title={`${space.name} Space${space.description ? ` — ${space.description}` : ''}`}
                onClick={() => onSelectSpace(space.id)}
                className={`flex h-6 w-6 items-center justify-center rounded-full transition-colors ${
                  active ? 'bg-[var(--diynosk-surface-elevated)] ring-1 ring-[var(--diynosk-border)]' : 'opacity-60 hover:opacity-100'
                }`}
              >
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: space.color }}
                />
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => onNewTab(false)}
          aria-label="New tab"
          title="New Tab (Ctrl+T)"
          className="mt-2.5 flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--diynosk-border)] bg-[var(--diynosk-surface-elevated)] text-[var(--diynosk-text)] transition-colors hover:bg-[var(--diynosk-hover)]"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
        </button>

        {/* Collapsed Tab Icons */}
        <div
          role="tablist"
          aria-orientation="vertical"
          aria-label="Open tabs"
          className="diynosk-scroll mt-2 flex w-full flex-1 flex-col items-center gap-1 overflow-y-auto px-1"
        >
          {orderedTabs.map((tab) => {
            const isActive = tab.id === activeTabId;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => onSelectTab(tab.id)}
                onContextMenu={(e) => {
                  e.preventDefault();
                  onTabContextMenu(tab.id, e.clientX, e.clientY);
                }}
                title={`${tab.title}${tab.isSleeping ? ' (sleeping)' : ''}`}
                aria-label={tab.title}
                className={`relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors ${
                  isActive
                    ? 'bg-[var(--diynosk-surface-elevated)] ring-1 ring-[var(--diynosk-border)]'
                    : 'hover:bg-[var(--diynosk-hover)]'
                } ${tab.isSleeping && !isActive ? 'opacity-55' : ''}`}
              >
                <TabIcon tab={tab} accentColor={activeSpace?.color ?? accentColor} />
                {tab.isPinned && (
                  <span
                    className="absolute top-1 right-1 h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: activeSpace?.color ?? accentColor }}
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Collapsed Side Web Panel Quick Pins */}
        <div className="mt-2 flex flex-col items-center gap-1 border-t border-[var(--diynosk-border)] pt-2">
          {webPanels.slice(0, 3).map((panel) => {
            const active = panelOpen && activePanelId === panel.id;
            return (
              <button
                key={panel.id}
                type="button"
                onClick={() => onOpenPanel(panel.id)}
                aria-label={`Open ${panel.title} panel`}
                title={`${panel.title} panel`}
                className={`flex h-7 w-7 items-center justify-center rounded-md transition-colors ${
                  active
                    ? 'bg-[var(--diynosk-hover)] text-[var(--diynosk-text)]'
                    : 'text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]'
                }`}
              >
                <PanelMiniIcon panel={panel} />
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => onOpenDrawer(activeDrawer === 'settings' ? null : 'settings')}
            aria-label="Settings"
            title="Settings (Ctrl+,)"
            className="mt-0.5 flex h-7 w-7 items-center justify-center rounded-md text-[var(--diynosk-muted)] transition-colors hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
          >
            <Settings className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </aside>
    );
  }

  return (
    <aside
      aria-label="Tab sidebar"
      style={{ width: 'var(--diynosk-sidebar-w, 240px)' }}
      className="flex h-full shrink-0 flex-col border-r border-[var(--diynosk-border)] bg-[var(--diynosk-surface)] p-2.5 text-[var(--diynosk-text)]"
    >
      {/* Clean Arc/Zen Header: Spaces Switcher + Collapse */}
      <div className="mb-2 flex items-center justify-between gap-1">
        <div
          role="tablist"
          aria-label="Spaces"
          className="flex min-w-0 flex-1 items-center gap-0.5 rounded-lg bg-[var(--diynosk-bg)]/70 p-0.5"
        >
          {spaces.map((space) => {
            const active = space.id === activeSpaceId;
            return (
              <button
                key={space.id}
                type="button"
                role="tab"
                aria-selected={active}
                title={`${space.name}${space.description ? ` — ${space.description}` : ''}`}
                onClick={() => onSelectSpace(space.id)}
                className={`flex h-7 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-md px-1.5 text-[11px] font-medium transition-colors ${
                  active
                    ? 'bg-[var(--diynosk-surface-elevated)] text-[var(--diynosk-text)] ring-1 ring-[var(--diynosk-border)]'
                    : 'text-[var(--diynosk-muted)] hover:text-[var(--diynosk-text)]'
                }`}
              >
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: space.color }}
                  aria-hidden="true"
                />
                <span className="truncate">{space.name}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onToggleCollapsed}
          aria-label="Collapse sidebar"
          title="Collapse to icon rail"
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[var(--diynosk-muted)] transition-colors hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
        >
          <PanelLeftClose className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* New Tab Actions */}
      <div className="flex gap-1.5">
        <button
          type="button"
          onClick={() => onNewTab(false)}
          className="flex h-8.5 flex-1 items-center justify-between rounded-lg border border-[var(--diynosk-border)] bg-[var(--diynosk-surface-elevated)] px-2.5 text-xs font-medium transition-colors hover:bg-[var(--diynosk-hover)] focus-visible:outline-2 focus-visible:outline-[var(--diynosk-accent)]"
        >
          <span className="flex items-center gap-1.5">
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
          className="flex h-8.5 w-8.5 shrink-0 items-center justify-center rounded-lg border border-[var(--diynosk-border)] bg-[var(--diynosk-surface-elevated)] text-[var(--diynosk-muted)] transition-colors hover:text-[#A78BFA]"
        >
          <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* Vertical Tab List */}
      <div
        role="tablist"
        aria-orientation="vertical"
        aria-label="Open tabs"
        className="diynosk-scroll mt-2.5 flex-1 space-y-1 overflow-y-auto pr-0.5"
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
              title={tab.isSleeping ? 'Sleeping to save RAM — click to wake' : undefined}
              className={`group flex h-8.5 items-center gap-1.5 rounded-lg px-2 text-xs transition-colors ${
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
                <TabIcon tab={tab} accentColor={activeSpace?.color ?? accentColor} />
                <span className="truncate font-medium">{tab.title}</span>
                {tab.isSleeping && !isActive && (
                  <span className="ml-auto shrink-0 font-mono text-[9px] text-[var(--diynosk-muted)]">
                    zz
                  </span>
                )}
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

      {/* Lightweight Sleep / Memory Status Row */}
      <div className="mt-2 flex items-center justify-between gap-2 border-t border-[var(--diynosk-border)] pt-2 text-[10px] text-[var(--diynosk-muted)]">
        <span className="font-mono-tabular truncate">
          {awakeCount} active{sleepingCount > 0 ? ` · ${sleepingCount} sleeping` : ''}
        </span>
        {sleepableCount > 0 && (
          <button
            type="button"
            onClick={onSleepIdleTabs}
            title="Put inactive background tabs to sleep"
            className="inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium text-[var(--diynosk-muted)] transition-colors hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
          >
            <Moon className="h-2.5 w-2.5" aria-hidden="true" />
            Sleep idle
          </button>
        )}
      </div>

      {/* Side Web Panels Quick Pins */}
      <div className="mt-2 flex items-center gap-1 border-t border-[var(--diynosk-border)] pt-2">
        {webPanels.slice(0, 4).map((panel) => {
          const active = panelOpen && activePanelId === panel.id;
          return (
            <button
              key={panel.id}
              type="button"
              onClick={() => onOpenPanel(panel.id)}
              title={`Open ${panel.title} side panel`}
              aria-pressed={active}
              className={`flex h-7 min-w-0 flex-1 items-center justify-center gap-1 rounded-md px-1 text-[10px] font-medium transition-colors ${
                active
                  ? 'bg-[var(--diynosk-surface-elevated)] text-[var(--diynosk-text)] ring-1 ring-[var(--diynosk-border)]'
                  : 'text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]'
              }`}
            >
              <PanelMiniIcon panel={panel} />
              <span className="truncate">{panel.title}</span>
            </button>
          );
        })}
      </div>

      {/* Utility Footer */}
      <div className="mt-2 grid grid-cols-6 gap-0.5 border-t border-[var(--diynosk-border)] pt-2">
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
          title="Settings (Ctrl+,)"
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
