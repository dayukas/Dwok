import { useEffect, useRef } from 'react';
import { Minus, PanelLeft, Plus, Square, X } from 'lucide-react';
import { ButtonRect, TabLayoutMode, TabMeta } from '../../types/browser';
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
  onNewTab: () => void;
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
  onNewTab,
  onMinimize,
  onToggleMaximize,
  onCloseWindow,
}: WindowChromeProps) {
  const maxBtnRef = useRef<HTMLButtonElement>(null);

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
      className="flex h-10 shrink-0 select-none items-center justify-between gap-2 border-b border-[var(--diynosk-border)] bg-[var(--diynosk-surface)] pl-3 pr-0"
    >
      {/* Left: Brand & sidebar toggle */}
      <div className="flex items-center gap-2 shrink-0" data-tauri-drag-region>
        {tabLayout === 'sidebar' && (
          <button
            type="button"
            onClick={onToggleSidebar}
            aria-label={sidebarOpen ? 'Hide sidebar' : 'Show sidebar'}
            title="Toggle sidebar (Ctrl+B)"
            className="flex h-7 w-7 items-center justify-center rounded-md text-[#8E96A6] transition-colors hover:bg-white/6 hover:text-[#ECEEF2] focus-visible:outline-2 focus-visible:outline-[var(--diynosk-accent)]"
          >
            <PanelLeft className="h-4 w-4" aria-hidden="true" />
          </button>
        )}

        <div className="flex items-center gap-2 pr-2" data-tauri-drag-region>
          <img
            src={APP_ICON_SRC}
            alt="Diynosk"
            referrerPolicy="no-referrer"
            className="h-4 w-4 rounded-[4px] object-cover"
          />
          <span
            data-tauri-drag-region
            className="font-display text-sm font-semibold tracking-tight text-[#ECEEF2] whitespace-nowrap shrink-0"
          >
            Diynosk
          </span>
        </div>
      </div>

      {/* Center: Horizontal tabs when in topbar mode, or drag spacer */}
      {tabLayout === 'topbar' ? (
        <div
          role="tablist"
          aria-label="Open tabs"
          className="diynosk-scroll flex min-w-0 flex-1 items-center gap-1 overflow-x-auto px-1"
        >
          {tabs.map((tab) => {
            const isActive = tab.id === activeTabId;
            return (
              <div
                key={tab.id}
                role="tab"
                aria-selected={isActive}
                className={`group flex h-7 max-w-[200px] min-w-[116px] shrink-0 items-center gap-2 rounded-md px-2.5 text-xs transition-colors ${
                  isActive
                    ? 'bg-[var(--diynosk-surface-elevated)] text-[#ECEEF2] ring-1 ring-white/10'
                    : 'text-[#8E96A6] hover:bg-white/5 hover:text-[#D5DAE3]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectTab(tab.id)}
                  className="flex min-w-0 flex-1 items-center gap-2 text-left focus-visible:outline-none"
                >
                  <TabIcon tab={tab} accentColor={accentColor} />
                  <span className="truncate">{tab.title}</span>
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onCloseTab(tab.id);
                  }}
                  aria-label={`Close tab ${tab.title}`}
                  className="flex h-4 w-4 shrink-0 items-center justify-center rounded opacity-60 transition-opacity hover:bg-white/10 hover:opacity-100"
                >
                  <X className="h-3 w-3" aria-hidden="true" />
                </button>
              </div>
            );
          })}
          <button
            type="button"
            onClick={onNewTab}
            aria-label="New tab"
            title="New tab (Ctrl+T)"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[#8E96A6] transition-colors hover:bg-white/6 hover:text-[#ECEEF2]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      ) : (
        <div
          className="flex-1 h-full"
          data-tauri-drag-region
          aria-hidden="true"
        />
      )}

      {/* Right: Runtime label + frameless Windows controls */}
      <div className="flex h-full items-center shrink-0">
        {!isDesktop && (
          <span className="hidden sm:inline mr-2 text-[11px] text-[#6D7584] whitespace-nowrap">
            Web preview
          </span>
        )}
        <button
          type="button"
          onClick={onMinimize}
          aria-label="Minimize window"
          className="flex h-full w-11 items-center justify-center text-[#8E96A6] transition-colors hover:bg-white/8 hover:text-[#ECEEF2]"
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
              ? 'bg-white/10 text-[#ECEEF2]'
              : 'text-[#8E96A6] hover:bg-white/8 hover:text-[#ECEEF2]'
          }`}
        >
          <Square className="h-3 w-3" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={onCloseWindow}
          aria-label="Close window"
          className="flex h-full w-11 items-center justify-center text-[#8E96A6] transition-colors hover:bg-[#C42B1C] hover:text-white"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </header>
  );
}
