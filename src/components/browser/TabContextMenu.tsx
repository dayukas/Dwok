import { useEffect, useState } from 'react';
import {
  Copy,
  Eye,
  FolderPlus,
  Moon,
  Pin,
  PinOff,
  RotateCcw,
  Sun,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { TabGroup, TabGroupColor, TabMeta } from '../../types/browser';
import { TAB_GROUP_COLORS } from '../../utils/browserState';

export interface TabContextMenuState {
  tabId: string;
  x: number;
  y: number;
}

interface TabContextMenuProps {
  menu: TabContextMenuState | null;
  tab: TabMeta | null;
  groups: TabGroup[];
  canCloseOthers: boolean;
  canCloseRight: boolean;
  canReopenClosed: boolean;
  onClose: () => void;
  onDuplicate: (tabId: string) => void;
  onTogglePin: (tabId: string) => void;
  onToggleMute: (tabId: string) => void;
  onToggleSleep: (tabId: string) => void;
  onAssignGroup: (tabId: string, groupId: string | null) => void;
  onCreateGroupWithTab: (tabId: string, name: string, color: TabGroupColor) => void;
  onCloseTab: (tabId: string) => void;
  onCloseOtherTabs: (tabId: string) => void;
  onCloseTabsToRight: (tabId: string) => void;
  onReopenClosed: () => void;
  onPeekTab?: (url: string) => void;
}

const COLOR_KEYS = Object.keys(TAB_GROUP_COLORS) as TabGroupColor[];

export function TabContextMenu({
  menu,
  tab,
  groups,
  canCloseOthers,
  canCloseRight,
  canReopenClosed,
  onClose,
  onDuplicate,
  onTogglePin,
  onToggleMute,
  onToggleSleep,
  onAssignGroup,
  onCreateGroupWithTab,
  onCloseTab,
  onCloseOtherTabs,
  onCloseTabsToRight,
  onReopenClosed,
  onPeekTab,
}: TabContextMenuProps) {
  const [creatingGroup, setCreatingGroup] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [groupColor, setGroupColor] = useState<TabGroupColor>('blue');

  useEffect(() => {
    setCreatingGroup(false);
    setGroupName('');
  }, [menu?.tabId]);

  if (!menu || !tab) return null;

  const left = Math.min(menu.x, window.innerWidth - 236);
  const top = Math.min(menu.y, window.innerHeight - 360);

  return (
    <div
      className="fixed inset-0 z-50"
      onClick={onClose}
      onContextMenu={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <div
        role="menu"
        aria-label="Tab actions"
        onClick={(e) => e.stopPropagation()}
        style={{ left: Math.max(8, left), top: Math.max(8, top) }}
        className="fixed w-[224px] rounded-xl border border-[var(--diynosk-border)] bg-[var(--diynosk-surface-elevated)] p-1.5 text-xs text-[var(--diynosk-text)] shadow-2xl"
      >
        <button
          type="button"
          role="menuitem"
          onClick={() => {
            onDuplicate(tab.id);
            onClose();
          }}
          className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left hover:bg-[var(--diynosk-hover)]"
        >
          <Copy className="h-3.5 w-3.5 text-[var(--diynosk-muted)]" />
          Duplicate tab
        </button>

        <button
          type="button"
          role="menuitem"
          onClick={() => {
            onTogglePin(tab.id);
            onClose();
          }}
          className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left hover:bg-[var(--diynosk-hover)]"
        >
          {tab.isPinned ? (
            <PinOff className="h-3.5 w-3.5 text-[var(--diynosk-muted)]" />
          ) : (
            <Pin className="h-3.5 w-3.5 text-[var(--diynosk-muted)]" />
          )}
          {tab.isPinned ? 'Unpin tab' : 'Pin tab'}
        </button>

        {!tab.isInternal && (
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onToggleMute(tab.id);
              onClose();
            }}
            className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left hover:bg-[var(--diynosk-hover)]"
          >
            {tab.isMuted ? (
              <Volume2 className="h-3.5 w-3.5 text-[var(--diynosk-muted)]" />
            ) : (
              <VolumeX className="h-3.5 w-3.5 text-[var(--diynosk-muted)]" />
            )}
            {tab.isMuted ? 'Unmute site' : 'Mute site'}
          </button>
        )}

        {!tab.isInternal && (
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onToggleSleep(tab.id);
              onClose();
            }}
            className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left hover:bg-[var(--diynosk-hover)]"
          >
            {tab.isSleeping ? (
              <Sun className="h-3.5 w-3.5 text-[var(--diynosk-muted)]" />
            ) : (
              <Moon className="h-3.5 w-3.5 text-[var(--diynosk-muted)]" />
            )}
            {tab.isSleeping ? 'Wake tab' : 'Sleep tab (save RAM)'}
          </button>
        )}

        {!tab.isInternal && onPeekTab && (
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onPeekTab(tab.url);
              onClose();
            }}
            className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left hover:bg-[var(--diynosk-hover)]"
          >
            <Eye className="h-3.5 w-3.5 text-[var(--diynosk-muted)]" />
            Peek preview
          </button>
        )}

        <div className="my-1 border-t border-[var(--diynosk-border)]" />

        {!creatingGroup ? (
          <div className="space-y-0.5">
            <button
              type="button"
              role="menuitem"
              onClick={() => setCreatingGroup(true)}
              className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left hover:bg-[var(--diynosk-hover)]"
            >
              <FolderPlus className="h-3.5 w-3.5 text-[var(--diynosk-muted)]" />
              Add tab to new group…
            </button>
            {groups.map((grp) => (
              <button
                key={grp.id}
                type="button"
                role="menuitem"
                onClick={() => {
                  onAssignGroup(tab.id, tab.groupId === grp.id ? null : grp.id);
                  onClose();
                }}
                className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left hover:bg-[var(--diynosk-hover)]"
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: TAB_GROUP_COLORS[grp.color].hex }}
                  />
                  <span className="truncate">{grp.name}</span>
                </span>
                {tab.groupId === grp.id && (
                  <span className="text-[10px] text-[var(--diynosk-muted)]">Remove</span>
                )}
              </button>
            ))}
            {tab.groupId && (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onAssignGroup(tab.id, null);
                  onClose();
                }}
                className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
              >
                Remove from group
              </button>
            )}
          </div>
        ) : (
          <form
            className="space-y-2 p-1.5"
            onSubmit={(e) => {
              e.preventDefault();
              const name = groupName.trim() || 'Group';
              onCreateGroupWithTab(tab.id, name, groupColor);
              onClose();
            }}
          >
            <input
              type="text"
              autoFocus
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
              placeholder="Group name"
              className="h-8 w-full rounded-md border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] px-2 text-xs text-[var(--diynosk-text)] focus:border-[var(--diynosk-accent)] focus:outline-none"
            />
            <div className="flex items-center justify-between gap-1">
              {COLOR_KEYS.map((color) => (
                <button
                  key={color}
                  type="button"
                  aria-label={`Group color ${TAB_GROUP_COLORS[color].label}`}
                  onClick={() => setGroupColor(color)}
                  className={`h-4 w-4 rounded-full ${
                    groupColor === color
                      ? 'ring-2 ring-[var(--diynosk-text)] ring-offset-1 ring-offset-[var(--diynosk-surface-elevated)]'
                      : ''
                  }`}
                  style={{ backgroundColor: TAB_GROUP_COLORS[color].hex }}
                />
              ))}
            </div>
            <div className="flex justify-end gap-1.5">
              <button
                type="button"
                onClick={() => setCreatingGroup(false)}
                className="rounded px-2 py-1 text-[11px] text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded bg-[var(--diynosk-accent)] px-2.5 py-1 text-[11px] font-medium text-white"
              >
                Create
              </button>
            </div>
          </form>
        )}

        <div className="my-1 border-t border-[var(--diynosk-border)]" />

        <button
          type="button"
          role="menuitem"
          disabled={!canReopenClosed}
          onClick={() => {
            onReopenClosed();
            onClose();
          }}
          className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left hover:bg-[var(--diynosk-hover)] disabled:opacity-40"
        >
          <RotateCcw className="h-3.5 w-3.5 text-[var(--diynosk-muted)]" />
          Reopen closed tab
        </button>

        <button
          type="button"
          role="menuitem"
          onClick={() => {
            onCloseTab(tab.id);
            onClose();
          }}
          className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left hover:bg-[var(--diynosk-hover)]"
        >
          <X className="h-3.5 w-3.5 text-[var(--diynosk-muted)]" />
          Close tab
        </button>

        <button
          type="button"
          role="menuitem"
          disabled={!canCloseOthers}
          onClick={() => {
            onCloseOtherTabs(tab.id);
            onClose();
          }}
          className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left hover:bg-[var(--diynosk-hover)] disabled:opacity-40"
        >
          Close other tabs
        </button>

        <button
          type="button"
          role="menuitem"
          disabled={!canCloseRight}
          onClick={() => {
            onCloseTabsToRight(tab.id);
            onClose();
          }}
          className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left hover:bg-[var(--diynosk-hover)] disabled:opacity-40"
        >
          Close tabs to the right
        </button>
      </div>
    </div>
  );
}
