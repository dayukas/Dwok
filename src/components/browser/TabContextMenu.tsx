import { useEffect, useState } from 'react';
import {
  ArrowDownAZ,
  Copy,
  Eye,
  EyeOff,
  FileCode2,
  FolderPlus,
  Layers,
  Link2,
  Moon,
  Pencil,
  Pin,
  PinOff,
  RefreshCw,
  RotateCcw,
  Sun,
  Timer,
  Trash2,
  Ungroup,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { BrowserSpace, TabGroup, TabGroupColor, TabMeta } from '../../types/browser';
import { normalizeHost } from '../../utils/adblock';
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
  canCloseLeft?: boolean;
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
  onCloseTabsToLeft?: (tabId: string) => void;
  onCloseTabsToRight: (tabId: string) => void;
  onReopenClosed: () => void;
  onPeekTab?: (url: string) => void;
  onCopyCleanUrl?: (url: string) => void;
  onCopyMarkdownLink?: (title: string, url: string) => void;
  onOpenInPrivate?: (url: string) => void;
  onSortTabsByDomain?: () => void;
  onReloadAllTabs?: () => void;
  autoReloadSeconds?: number;
  onSetAutoReload?: (tabId: string, seconds: number) => void;
  onShredHost?: (host: string) => void;
  onCloseGroup?: (groupId: string) => void;
  onRenameGroup?: (groupId: string, name: string) => void;
  onRecolorGroup?: (groupId: string, color: TabGroupColor) => void;
  onUngroupAll?: (groupId: string) => void;
  duplicateCount?: number;
  onCloseDuplicateTabs?: () => void;
  hasAnyMutedTabs?: boolean;
  onMuteOtherTabs?: (tabId: string) => void;
  onUnmuteAllTabs?: () => void;
  spaces?: BrowserSpace[];
  onMoveTabToSpace?: (tabId: string, spaceId: string) => void;
}

const COLOR_KEYS = Object.keys(TAB_GROUP_COLORS) as TabGroupColor[];

export function TabContextMenu({
  menu,
  tab,
  groups,
  canCloseOthers,
  canCloseLeft = false,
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
  onCloseTabsToLeft,
  onCloseTabsToRight,
  onReopenClosed,
  onPeekTab,
  onCopyCleanUrl,
  onCopyMarkdownLink,
  onOpenInPrivate,
  onSortTabsByDomain,
  onReloadAllTabs,
  autoReloadSeconds = 0,
  onSetAutoReload,
  onShredHost,
  onCloseGroup,
  onRenameGroup,
  onRecolorGroup,
  onUngroupAll,
  duplicateCount = 0,
  onCloseDuplicateTabs,
  hasAnyMutedTabs = false,
  onMuteOtherTabs,
  onUnmuteAllTabs,
  spaces = [],
  onMoveTabToSpace,
}: TabContextMenuProps) {
  const [creatingGroup, setCreatingGroup] = useState(false);
  const [editingGroup, setEditingGroup] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [groupColor, setGroupColor] = useState<TabGroupColor>('blue');

  const currentGroup = tab?.groupId ? groups.find((g) => g.id === tab.groupId) ?? null : null;

  useEffect(() => {
    setCreatingGroup(false);
    setEditingGroup(false);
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

        {onMuteOtherTabs && canCloseOthers && (
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onMuteOtherTabs(tab.id);
              onClose();
            }}
            className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left hover:bg-[var(--diynosk-hover)]"
          >
            <VolumeX className="h-3.5 w-3.5 text-[var(--diynosk-muted)]" />
            Mute other tabs
          </button>
        )}

        {hasAnyMutedTabs && onUnmuteAllTabs && (
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onUnmuteAllTabs();
              onClose();
            }}
            className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left hover:bg-[var(--diynosk-hover)]"
          >
            <Volume2 className="h-3.5 w-3.5 text-[var(--diynosk-muted)]" />
            Unmute all tabs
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

        {!tab.isInternal && onCopyCleanUrl && (
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onCopyCleanUrl(tab.url);
              onClose();
            }}
            className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left hover:bg-[var(--diynosk-hover)]"
          >
            <Link2 className="h-3.5 w-3.5 text-[var(--diynosk-muted)]" />
            Copy clean link
          </button>
        )}

        {!tab.isInternal && onCopyMarkdownLink && (
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onCopyMarkdownLink(tab.title, tab.url);
              onClose();
            }}
            className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left hover:bg-[var(--diynosk-hover)]"
          >
            <FileCode2 className="h-3.5 w-3.5 text-[var(--diynosk-muted)]" />
            Copy link as Markdown
          </button>
        )}

        {!tab.isInternal && !tab.isPrivate && onOpenInPrivate && (
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onOpenInPrivate(tab.url);
              onClose();
            }}
            className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left hover:bg-[var(--diynosk-hover)]"
          >
            <EyeOff className="h-3.5 w-3.5 text-[var(--diynosk-muted)]" />
            Reopen in private tab
          </button>
        )}

        {!tab.isInternal && onSetAutoReload && (
          <div className="flex items-center justify-between gap-1.5 rounded-lg px-2.5 py-1.5">
            <span className="flex items-center gap-2 text-[var(--diynosk-muted)]">
              <Timer className="h-3.5 w-3.5" aria-hidden="true" />
              Auto-reload
            </span>
            <div className="flex items-center gap-0.5">
              {[
                { label: 'Off', sec: 0 },
                { label: '30s', sec: 30 },
                { label: '1m', sec: 60 },
                { label: '5m', sec: 300 },
              ].map((opt) => (
                <button
                  key={opt.sec}
                  type="button"
                  onClick={() => {
                    onSetAutoReload(tab.id, opt.sec);
                    onClose();
                  }}
                  aria-pressed={autoReloadSeconds === opt.sec}
                  className={`rounded px-1.5 py-0.5 font-mono text-[10px] transition-colors ${
                    autoReloadSeconds === opt.sec
                      ? 'bg-[var(--diynosk-accent)] text-white'
                      : 'text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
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
            {tab.groupId && currentGroup && (
              <>
                {(onRenameGroup || onRecolorGroup) && !editingGroup && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setGroupName(currentGroup.name);
                      setGroupColor(currentGroup.color);
                      setEditingGroup(true);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left hover:bg-[var(--diynosk-hover)]"
                  >
                    <Pencil className="h-3.5 w-3.5 text-[var(--diynosk-muted)]" />
                    Edit group ({currentGroup.name})…
                  </button>
                )}
                {editingGroup && (
                  <form
                    className="space-y-2 rounded-lg border border-[var(--diynosk-border)] bg-[var(--diynosk-surface)] p-2"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const nextName = groupName.trim() || currentGroup.name;
                      if (onRenameGroup && nextName !== currentGroup.name) {
                        onRenameGroup(currentGroup.id, nextName);
                      }
                      if (onRecolorGroup && groupColor !== currentGroup.color) {
                        onRecolorGroup(currentGroup.id, groupColor);
                      }
                      setEditingGroup(false);
                      onClose();
                    }}
                  >
                    <input
                      type="text"
                      autoFocus
                      value={groupName}
                      onChange={(e) => setGroupName(e.target.value)}
                      placeholder="Group name"
                      className="h-7 w-full rounded-md border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] px-2 text-xs text-[var(--diynosk-text)] focus:border-[var(--diynosk-accent)] focus:outline-none"
                    />
                    <div className="flex items-center justify-between gap-1">
                      {COLOR_KEYS.map((color) => (
                        <button
                          key={color}
                          type="button"
                          aria-label={`Set group color ${TAB_GROUP_COLORS[color].label}`}
                          onClick={() => {
                            setGroupColor(color);
                            onRecolorGroup?.(currentGroup.id, color);
                          }}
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
                        onClick={() => setEditingGroup(false)}
                        className="rounded px-2 py-0.5 text-[11px] text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)]"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="rounded bg-[var(--diynosk-accent)] px-2 py-0.5 text-[11px] font-medium text-white"
                      >
                        Save
                      </button>
                    </div>
                  </form>
                )}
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
                {onUngroupAll && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      onUngroupAll(tab.groupId!);
                      onClose();
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left hover:bg-[var(--diynosk-hover)]"
                  >
                    <Ungroup className="h-3.5 w-3.5 text-[var(--diynosk-muted)]" />
                    Ungroup all
                  </button>
                )}
                {onCloseGroup && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      onCloseGroup(tab.groupId!);
                      onClose();
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-[#F87171] hover:bg-[#F87171]/10"
                  >
                    Close group tabs
                  </button>
                )}
              </>
            )}
            {spaces.length > 1 && onMoveTabToSpace && (
              <div className="mt-1 border-t border-[var(--diynosk-border)] pt-1">
                <div className="flex items-center gap-1.5 px-2.5 py-1 text-[10px] font-medium uppercase tracking-wide text-[var(--diynosk-muted)]">
                  <Layers className="h-3 w-3" aria-hidden="true" />
                  Move to space
                </div>
                {spaces
                  .filter((sp) => sp.id !== (tab.spaceId ?? 'personal'))
                  .slice(0, 4)
                  .map((sp) => (
                    <button
                      key={sp.id}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        onMoveTabToSpace(tab.id, sp.id);
                        onClose();
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left hover:bg-[var(--diynosk-hover)]"
                    >
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: sp.color }}
                      />
                      <span className="truncate">{sp.name}</span>
                    </button>
                  ))}
              </div>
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

        {onCloseTabsToLeft && (
          <button
            type="button"
            role="menuitem"
            disabled={!canCloseLeft}
            onClick={() => {
              onCloseTabsToLeft(tab.id);
              onClose();
            }}
            className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left hover:bg-[var(--diynosk-hover)] disabled:opacity-40"
          >
            Close tabs to the left
          </button>
        )}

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

        {onReloadAllTabs && (
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onReloadAllTabs();
              onClose();
            }}
            className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left hover:bg-[var(--diynosk-hover)]"
          >
            <RefreshCw className="h-3.5 w-3.5 text-[var(--diynosk-muted)]" />
            Reload all tabs
          </button>
        )}

        {onSortTabsByDomain && (
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onSortTabsByDomain();
              onClose();
            }}
            className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left hover:bg-[var(--diynosk-hover)]"
          >
            <ArrowDownAZ className="h-3.5 w-3.5 text-[var(--diynosk-muted)]" />
            Sort tabs by domain
          </button>
        )}

        {duplicateCount > 0 && onCloseDuplicateTabs && (
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onCloseDuplicateTabs();
              onClose();
            }}
            className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left hover:bg-[var(--diynosk-hover)]"
          >
            <span>Close duplicate tabs</span>
            <span className="font-mono-tabular text-[10px] text-[var(--diynosk-muted)]">
              {duplicateCount}
            </span>
          </button>
        )}

        {!tab.isInternal && onShredHost && (
          <>
            <div className="my-1 border-t border-[var(--diynosk-border)]" />
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                onShredHost(normalizeHost(tab.url));
                onClose();
              }}
              className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-[#F87171] hover:bg-[#F87171]/10"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Forget site data &amp; close
            </button>
          </>
        )}
      </div>
    </div>
  );
}
