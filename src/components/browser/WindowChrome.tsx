import { MouseEvent, useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  Minus,
  PanelLeft,
  Pin,
  Plus,
  Square,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { ButtonRect, TabGroup, TabLayoutMode, TabMeta } from '../../types/browser';
import { sortTabsPinnedFirst, TAB_GROUP_COLORS } from '../../utils/browserState';
import { DiynoskLogo } from './DiynoskLogo';
import { TabIcon } from './TabIcon';

interface WindowChromeProps {
  tabs: TabMeta[];
  groups: TabGroup[];
  activeTabId: string | null;
  tabLayout: TabLayoutMode;
  sidebarOpen: boolean;
  accentColor: string;
  isDesktop: boolean;
  maxButtonHovered: boolean;
  onSyncMaxButtonRect: (rect: ButtonRect | null) => void;
  onToggleSidebar: () => void;
  onSelectTab: (id: string) => void;
  onCloseTab: (id: string) => void;
  onTogglePinTab: (id: string) => void;
  onToggleMuteTab: (id: string) => void;
  onReorderTab: (sourceId: string, targetId: string) => void;
  onToggleGroupCollapse: (groupId: string) => void;
  onTabContextMenu: (tabId: string, x: number, y: number) => void;
  onNewTab: (isPrivate?: boolean) => void;
  onOpenTabSearch: () => void;
  onMinimize: () => void;
  onToggleMaximize: () => void;
  onCloseWindow: () => void;
}

export function WindowChrome({
  tabs,
  groups,
  activeTabId,
  tabLayout,
  sidebarOpen,
  accentColor,
  isDesktop,
  maxButtonHovered,
  onSyncMaxButtonRect,
  onToggleSidebar,
  onSelectTab,
  onCloseTab,
  onTogglePinTab,
  onToggleMuteTab,
  onReorderTab,
  onToggleGroupCollapse,
  onTabContextMenu,
  onNewTab,
  onOpenTabSearch,
  onMinimize,
  onToggleMaximize,
  onCloseWindow,
}: WindowChromeProps) {
  const maxBtnRef = useRef<HTMLButtonElement>(null);
  const tabStripRef = useRef<HTMLDivElement>(null);
  const [dragTabId, setDragTabId] = useState<string | null>(null);
  const [dragOverTabId, setDragOverTabId] = useState<string | null>(null);

  const orderedTabs = sortTabsPinnedFirst(tabs);
  const groupMap = new Map(groups.map((g) => [g.id, g]));

  // Track which group headers we've already rendered in the top strip
  const renderedGroups = new Set<string>();

  useEffect(() => {
    if (!isDesktop) return;
    const node = maxBtnRef.current;
    if (!node) return;

    const report = () => {
      const r = node.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        onSyncMaxButtonRect({ x: r.left, y: r.top, width: r.width, height: r.height });
      }
    };

    report();
    const observer = new ResizeObserver(report);
    observer.observe(node);
    window.addEventListener('resize', report);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', report);
      onSyncMaxButtonRect(null);
    };
  }, [isDesktop, onSyncMaxButtonRect]);

  const handleTabWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (!tabStripRef.current) return;
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      tabStripRef.current.scrollLeft += e.deltaY;
    }
  };

  const handleContextMenu = (e: MouseEvent, tabId: string) => {
    e.preventDefault();
    onTabContextMenu(tabId, e.clientX, e.clientY);
  };

  return (
    <header
      data-tauri-drag-region
      className="flex h-10 shrink-0 select-none items-end justify-between gap-1 bg-[var(--diynosk-frame)] pl-2 pr-0"
    >
      {/* Left: Brand & Tab Search / Sidebar toggle */}
      <div className="flex h-full shrink-0 items-center gap-1" data-tauri-drag-region>
        {tabLayout === 'sidebar' && (
          <button
            type="button"
            onClick={onToggleSidebar}
            aria-label={sidebarOpen ? 'Hide sidebar' : 'Show sidebar'}
            title="Toggle sidebar (Ctrl+B)"
            className="flex h-7 w-7 items-center justify-center rounded-md text-[var(--diynosk-muted)] transition-colors hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)] focus-visible:outline-2 focus-visible:outline-[var(--diynosk-accent)]"
          >
            <PanelLeft className="h-4 w-4" aria-hidden="true" />
          </button>
        )}

        {tabLayout === 'topbar' && (
          <button
            type="button"
            onClick={onOpenTabSearch}
            aria-label="Search open tabs"
            title="Search tabs (Ctrl+Shift+A / Ctrl+K)"
            className="flex h-7 w-7 items-center justify-center rounded-md text-[var(--diynosk-muted)] transition-colors hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
          >
            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}

        <div className="flex items-center gap-1.5 px-1" data-tauri-drag-region>
          <DiynoskLogo size={16} accentColor={accentColor} />
          {tabLayout === 'sidebar' && (
            <span
              data-tauri-drag-region
              className="font-display text-sm font-semibold tracking-tight text-[var(--diynosk-text)] whitespace-nowrap shrink-0"
            >
              Diynosk
            </span>
          )}
        </div>
      </div>

      {/* Center: Chrome/Brave top tab strip OR drag spacer */}
      {tabLayout === 'topbar' ? (
        <div
          ref={tabStripRef}
          onWheel={handleTabWheel}
          role="tablist"
          aria-label="Open tabs"
          className="diynosk-scroll flex h-full min-w-0 flex-1 items-end gap-0.5 overflow-x-auto px-1 pt-1.5"
        >
          {orderedTabs.map((tab, idx) => {
            const isActive = tab.id === activeTabId;
            const grp = tab.groupId ? groupMap.get(tab.groupId) : undefined;
            const showGroupChip = grp && !renderedGroups.has(grp.id);
            if (grp && showGroupChip) {
              renderedGroups.add(grp.id);
            }
            const groupHidden = grp?.collapsed && !isActive;

            const prevTab = idx > 0 ? orderedTabs[idx - 1] : null;
            const showDivider =
              !isActive &&
              prevTab &&
              prevTab.id !== activeTabId &&
              !tab.isPinned &&
              !showGroupChip;

            return (
              <div key={tab.id} className="flex h-full items-end shrink-0">
                {showGroupChip && grp && (
                  <button
                    type="button"
                    onClick={() => onToggleGroupCollapse(grp.id)}
                    title={
                      grp.collapsed
                        ? `Expand group "${grp.name}"`
                        : `Collapse group "${grp.name}"`
                    }
                    className="mb-1.5 mr-1 flex h-6 shrink-0 items-center gap-1.5 rounded-md px-2 text-[11px] font-medium text-white whitespace-nowrap transition-opacity hover:opacity-90"
                    style={{ backgroundColor: TAB_GROUP_COLORS[grp.color].hex }}
                  >
                    <span className="max-w-[84px] truncate">{grp.name}</span>
                  </button>
                )}

                {!groupHidden && (
                  <div
                    role="tab"
                    aria-selected={isActive}
                    draggable
                    onDragStart={() => setDragTabId(tab.id)}
                    onDragOver={(e) => {
                      e.preventDefault();
                      if (dragTabId && dragTabId !== tab.id) {
                        setDragOverTabId(tab.id);
                      }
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
                    onContextMenu={(e) => handleContextMenu(e, tab.id)}
                    className={`group relative flex h-[34px] items-center gap-1.5 text-xs transition-colors ${
                      tab.isPinned
                        ? 'w-10 shrink-0 justify-center px-1.5'
                        : 'w-[184px] max-w-[220px] min-w-[120px] shrink-0 px-2.5'
                    } ${
                      isActive
                        ? 'z-10 rounded-t-[10px] bg-[var(--diynosk-toolbar)] text-[var(--diynosk-text)]'
                        : 'rounded-t-[8px] text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]'
                    } ${tab.isSleeping && !isActive ? 'opacity-60' : ''} ${
                      dragOverTabId === tab.id
                        ? 'ring-1 ring-[var(--diynosk-accent)]'
                        : ''
                    }`}
                  >
                    {/* Subtle vertical divider between inactive tabs (Chrome/Brave style) */}
                    {showDivider && (
                      <span
                        aria-hidden="true"
                        className="absolute -left-[2px] top-2.5 h-3.5 w-px bg-[var(--diynosk-border)]"
                      />
                    )}

                    {/* Seamless Chrome inverted bottom corner shoulders for active tab */}
                    {isActive && (
                      <>
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute -left-[8px] bottom-0 h-[8px] w-[8px] overflow-hidden"
                        >
                          <span className="block h-[16px] w-[16px] -translate-x-[8px] -translate-y-[8px] rounded-full shadow-[8px_8px_0_0_var(--diynosk-toolbar)]" />
                        </span>
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute -right-[8px] bottom-0 h-[8px] w-[8px] overflow-hidden"
                        >
                          <span className="block h-[16px] w-[16px] -translate-y-[8px] rounded-full shadow-[-8px_8px_0_0_var(--diynosk-toolbar)]" />
                        </span>
                      </>
                    )}

                    {/* Group underline / top color indicator */}
                    {grp && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-2 top-0 h-[2px] rounded-full"
                        style={{ backgroundColor: TAB_GROUP_COLORS[grp.color].hex }}
                      />
                    )}

                    {/* Private tab accent strip */}
                    {!grp && tab.isPrivate && isActive && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-3 top-0 h-[2px] rounded-full bg-[#8B5CF6]"
                      />
                    )}

                    <button
                      type="button"
                      onClick={() => onSelectTab(tab.id)}
                      onDoubleClick={() => onTogglePinTab(tab.id)}
                      onAuxClick={(e) => {
                        if (e.button === 1) {
                          e.preventDefault();
                          onCloseTab(tab.id);
                        }
                      }}
                      title={`${tab.title}${tab.isPrivate ? ' (Private)' : ''}${tab.isPinned ? ' · Pinned' : ''}${tab.isSleeping ? ' · Sleeping' : ''}`}
                      className={`flex min-w-0 items-center gap-2 text-left focus-visible:outline-none ${
                        tab.isPinned ? 'justify-center' : 'flex-1'
                      }`}
                    >
                      <TabIcon tab={tab} accentColor={accentColor} />
                      {!tab.isPinned && (
                        <span className="truncate font-medium">{tab.title}</span>
                      )}
                    </button>

                    {!tab.isPinned && (
                      <div className="flex shrink-0 items-center gap-0.5">
                        {!tab.isInternal && tab.isMuted && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onToggleMuteTab(tab.id);
                            }}
                            aria-label={`Unmute ${tab.title}`}
                            title="Unmute tab audio"
                            className="flex h-4 w-4 items-center justify-center rounded text-[#F59E0B] hover:bg-[var(--diynosk-hover)]"
                          >
                            <VolumeX className="h-3 w-3" aria-hidden="true" />
                          </button>
                        )}
                        {!tab.isInternal && !tab.isMuted && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onToggleMuteTab(tab.id);
                            }}
                            aria-label={`Mute ${tab.title}`}
                            title="Mute tab audio"
                            className="hidden h-4 w-4 items-center justify-center rounded opacity-0 transition-opacity hover:bg-[var(--diynosk-hover)] group-hover:flex group-hover:opacity-75 focus:flex focus:opacity-100"
                          >
                            <Volume2 className="h-3 w-3" aria-hidden="true" />
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onCloseTab(tab.id);
                          }}
                          aria-label={`Close tab ${tab.title}`}
                          title="Close tab (Ctrl+W)"
                          className={`flex h-4 w-4 items-center justify-center rounded transition-opacity hover:bg-[var(--diynosk-hover)] ${
                            isActive
                              ? 'opacity-75 hover:opacity-100'
                              : 'opacity-0 group-hover:opacity-75 focus:opacity-100'
                          }`}
                        >
                          <X className="h-3 w-3" aria-hidden="true" />
                        </button>
                      </div>
                    )}

                    {tab.isPinned && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onTogglePinTab(tab.id);
                        }}
                        aria-label={`Unpin tab ${tab.title}`}
                        title="Unpin tab"
                        className="absolute -right-0.5 -top-0.5 hidden h-3.5 w-3.5 items-center justify-center rounded-full bg-[var(--diynosk-surface-elevated)] text-[var(--diynosk-text)] shadow group-hover:flex"
                      >
                        <Pin className="h-2 w-2" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}

          <div className="mb-1 flex shrink-0 items-center pl-1">
            <button
              type="button"
              onClick={() => onNewTab(false)}
              aria-label="New tab"
              title="New tab (Ctrl+T · Right-click for menu)"
              onContextMenu={(e) => {
                e.preventDefault();
                onNewTab(true);
              }}
              className="flex h-7 w-7 items-center justify-center rounded-full text-[var(--diynosk-muted)] transition-colors hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      ) : (
        <div
          className="h-full flex-1"
          data-tauri-drag-region
          aria-hidden="true"
        />
      )}

      {/* Right: Frameless Windows caption buttons */}
      <div className="flex h-full shrink-0 items-center">
        <button
          type="button"
          onClick={onMinimize}
          aria-label="Minimize window"
          className="flex h-full w-11 items-center justify-center text-[var(--diynosk-muted)] transition-colors hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
        >
          <Minus className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
        <button
          ref={maxBtnRef}
          type="button"
          onClick={onToggleMaximize}
          aria-label="Maximize window"
          className={`flex h-full w-11 items-center justify-center transition-colors ${
            maxButtonHovered
              ? 'bg-[var(--diynosk-hover)] text-[var(--diynosk-text)]'
              : 'text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]'
          }`}
        >
          <Square className="h-3 w-3" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={onCloseWindow}
          aria-label="Close window"
          className="flex h-full w-11 items-center justify-center text-[var(--diynosk-muted)] transition-colors hover:bg-[#C42B1C] hover:text-white"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </header>
  );
}
