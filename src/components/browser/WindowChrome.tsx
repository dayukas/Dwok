import { useEffect, useRef } from 'react';
import {
  ChevronDown,
  EyeOff,
  Minus,
  PanelLeft,
  Pin,
  Plus,
  Square,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { ButtonRect, TabLayoutMode, TabMeta } from '../../types/browser';
import { sortTabsPinnedFirst } from '../../utils/browserState';
import { TabIcon } from './TabIcon';

const APP_ICON_SRC = '/src/assets/images/diynosk_app_icon_1798334063600.jpg';

interface WindowChromeProps {
  tabs: TabMeta[];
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
  onNewTab: (isPrivate?: boolean) => void;
  onOpenTabSearch: () => void;
  onMinimize: () => void;
  onToggleMaximize: () => void;
  onCloseWindow: () => void;
}

export function WindowChrome({
  tabs,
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
  onNewTab,
  onOpenTabSearch,
  onMinimize,
  onToggleMaximize,
  onCloseWindow,
}: WindowChromeProps) {
  const maxBtnRef = useRef<HTMLButtonElement>(null);
  const orderedTabs = sortTabsPinnedFirst(tabs);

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

  return (
    <header
      data-tauri-drag-region
      className="flex h-10 shrink-0 select-none items-end justify-between gap-1 bg-[var(--diynosk-frame)] pl-2 pr-0"
    >
      {/* Left: Brand & Tab Search / Sidebar toggle */}
      <div className="flex h-full items-center gap-1 shrink-0" data-tauri-drag-region>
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
            title="Search tabs (Ctrl+Shift+A)"
            className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--diynosk-hover)] text-[var(--diynosk-muted)] transition-colors hover:text-[var(--diynosk-text)]"
          >
            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}

        <div className="flex items-center gap-1.5 px-1.5" data-tauri-drag-region>
          <img
            src={APP_ICON_SRC}
            alt="Diynosk"
            referrerPolicy="no-referrer"
            className="h-4 w-4 rounded-[4px] object-cover"
          />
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
          role="tablist"
          aria-label="Open tabs"
          className="diynosk-scroll flex h-full min-w-0 flex-1 items-end gap-0.5 overflow-x-auto px-1 pt-1.5"
        >
          {orderedTabs.map((tab) => {
            const isActive = tab.id === activeTabId;
            return (
              <div
                key={tab.id}
                role="tab"
                aria-selected={isActive}
                className={`group relative flex h-[34px] items-center gap-1.5 rounded-t-[10px] text-xs transition-colors ${
                  tab.isPinned
                    ? 'w-10 shrink-0 justify-center px-1.5'
                    : 'max-w-[220px] min-w-[120px] flex-1 basis-[172px] shrink-0 px-2.5'
                } ${
                  isActive
                    ? 'bg-[var(--diynosk-toolbar)] text-[var(--diynosk-text)] shadow-sm'
                    : 'text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]'
                }`}
              >
                {tab.isPrivate && isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-3 top-0 h-[2px] rounded-full bg-[#8B5CF6]"
                  />
                )}

                <button
                  type="button"
                  onClick={() => onSelectTab(tab.id)}
                  onDoubleClick={() => onTogglePinTab(tab.id)}
                  title={`${tab.title}${tab.isPrivate ? ' (Private)' : ''}${tab.isPinned ? ' · Pinned' : ''}`}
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
                    {!tab.isInternal && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleMuteTab(tab.id);
                        }}
                        aria-label={
                          tab.isMuted ? `Unmute ${tab.title}` : `Mute ${tab.title}`
                        }
                        title={tab.isMuted ? 'Unmute tab audio' : 'Mute tab audio'}
                        className={`flex h-4 w-4 items-center justify-center rounded transition-opacity hover:bg-[var(--diynosk-hover)] ${
                          tab.isMuted
                            ? 'text-[#F59E0B] opacity-100'
                            : 'opacity-0 group-hover:opacity-75 focus:opacity-100'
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
                        onTogglePinTab(tab.id);
                      }}
                      aria-label={`Pin tab ${tab.title}`}
                      title="Pin tab"
                      className="hidden h-4 w-4 items-center justify-center rounded opacity-0 transition-opacity hover:bg-[var(--diynosk-hover)] group-hover:flex group-hover:opacity-75 focus:flex focus:opacity-100"
                    >
                      <Pin className="h-2.5 w-2.5" aria-hidden="true" />
                    </button>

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
            );
          })}

          <div className="mb-1 flex items-center gap-0.5 pl-1 shrink-0">
            <button
              type="button"
              onClick={() => onNewTab(false)}
              aria-label="New tab"
              title="New tab (Ctrl+T)"
              className="flex h-7 w-7 items-center justify-center rounded-full text-[var(--diynosk-muted)] transition-colors hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onNewTab(true)}
              aria-label="New private tab"
              title="New Private Tab (Ctrl+Shift+N)"
              className="flex h-7 w-7 items-center justify-center rounded-full text-[var(--diynosk-muted)] transition-colors hover:bg-[var(--diynosk-hover)] hover:text-[#A78BFA]"
            >
              <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      ) : (
        <div
          className="flex-1 h-full"
          data-tauri-drag-region
          aria-hidden="true"
        />
      )}

      {/* Right: Frameless Windows caption buttons */}
      <div className="flex h-full items-center shrink-0">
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
