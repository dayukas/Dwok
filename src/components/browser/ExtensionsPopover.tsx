import { CSSProperties, useState } from 'react';
import {
  BookOpen,
  Braces,
  Check,
  Cookie,
  Moon,
  MoreVertical,
  Pin,
  PinOff,
  Puzzle,
  Settings,
  Trash2,
  X,
} from 'lucide-react';
import { BrowserExtensionItem } from '../../types/browser';

/**
 * Clean monochrome/subtle glyph for extension rows and pinned toolbar slots.
 * Replaces loud colored square letter badges with native-feeling icons.
 */
export function ExtensionGlyph({
  ext,
  size = 16,
}: {
  ext: BrowserExtensionItem;
  size?: number;
}) {
  const iconStyle = { width: size, height: size };
  switch (ext.effectKey) {
    case 'cookie-reject':
      return (
        <Cookie
          style={iconStyle}
          className={ext.enabled ? 'text-[#34D399]' : 'text-[var(--diynosk-muted)]'}
          aria-hidden="true"
        />
      );
    case 'json-view':
      return (
        <Braces
          style={iconStyle}
          className={ext.enabled ? 'text-[#FBBF24]' : 'text-[var(--diynosk-muted)]'}
          aria-hidden="true"
        />
      );
    case 'clean-reader':
      return (
        <BookOpen
          style={iconStyle}
          className={ext.enabled ? 'text-[#60A5FA]' : 'text-[var(--diynosk-muted)]'}
          aria-hidden="true"
        />
      );
    case 'dark-reader':
      return (
        <Moon
          style={iconStyle}
          className={ext.enabled ? 'text-[#C4B5FD]' : 'text-[var(--diynosk-muted)]'}
          aria-hidden="true"
        />
      );
    default: {
      const initial = ext.name.trim().charAt(0).toUpperCase();
      if (!initial) {
        return (
          <Puzzle
            style={iconStyle}
            className="text-[var(--diynosk-muted)]"
            aria-hidden="true"
          />
        );
      }
      return (
        <span
          style={{ width: size + 2, height: size + 2 }}
          className="inline-flex shrink-0 items-center justify-center rounded-[4px] bg-[var(--diynosk-hover)] text-[10px] font-semibold text-[var(--diynosk-text)]"
          aria-hidden="true"
        >
          {initial}
        </span>
      );
    }
  }
}

interface ExtensionsPopoverProps {
  style: CSSProperties;
  extensions: BrowserExtensionItem[];
  onToggleExtension: (id: string) => void;
  onTogglePin: (id: string) => void;
  onRemoveExtension?: (id: string) => void;
  onOpenManage: () => void;
  onClose: () => void;
}

/**
 * Brave/Chrome-style Extensions toolbar popover:
 * clean title + close button, calm grouped rows with pin/unpin and 3-dot overflow menu,
 * and a single Manage extensions footer row.
 */
export function ExtensionsPopover({
  style,
  extensions,
  onToggleExtension,
  onTogglePin,
  onRemoveExtension,
  onOpenManage,
  onClose,
}: ExtensionsPopoverProps) {
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  const sorted = [...extensions].sort((a, b) => a.name.localeCompare(b.name));
  const active = sorted.filter((ext) => ext.enabled);
  const disabled = sorted.filter((ext) => !ext.enabled);

  const renderRow = (ext: BrowserExtensionItem, openUp = false) => {
    const menuOpen = openMenuId === ext.id;
    return (
      <div
        key={ext.id}
        className="relative flex items-center gap-3 rounded-lg px-2.5 py-2 transition-colors hover:bg-[var(--diynosk-hover)]"
      >
        <div
          className={`flex h-5 w-5 shrink-0 items-center justify-center transition-opacity ${
            ext.enabled ? 'opacity-100' : 'opacity-45'
          }`}
        >
          <ExtensionGlyph ext={ext} size={16} />
        </div>

        <span
          className={`min-w-0 flex-1 truncate text-[13px] ${
            ext.enabled ? 'text-[var(--diynosk-text)]' : 'text-[var(--diynosk-muted)]'
          }`}
        >
          {ext.name}
        </span>

        <div className="flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            onClick={() => onTogglePin(ext.id)}
            aria-label={ext.pinned ? `Unpin ${ext.name}` : `Pin ${ext.name}`}
            aria-pressed={ext.pinned}
            title={ext.pinned ? 'Unpin' : 'Pin'}
            className={`flex h-7 w-7 items-center justify-center rounded-full transition-colors hover:bg-[var(--diynosk-hover)] ${
              ext.pinned
                ? 'text-[var(--diynosk-text)]'
                : 'text-[var(--diynosk-muted)] hover:text-[var(--diynosk-text)]'
            }`}
          >
            {ext.pinned ? (
              <Pin className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <PinOff className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setOpenMenuId((prev) => (prev === ext.id ? null : ext.id));
            }}
            aria-label={`More options for ${ext.name}`}
            aria-expanded={menuOpen}
            title="More options"
            className="flex h-7 w-7 items-center justify-center rounded-full text-[var(--diynosk-muted)] transition-colors hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
          >
            <MoreVertical className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        {menuOpen && (
          <div
            role="menu"
            aria-label={`${ext.name} options`}
            onClick={(e) => e.stopPropagation()}
            className={`absolute right-2 z-50 w-44 rounded-lg border border-[var(--diynosk-border)] bg-[var(--diynosk-surface-elevated)] p-1 text-xs text-[var(--diynosk-text)] shadow-xl ${
              openUp ? 'bottom-[calc(100%-2px)]' : 'top-[calc(100%-2px)]'
            }`}
          >
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                onToggleExtension(ext.id);
                setOpenMenuId(null);
              }}
              className="flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left hover:bg-[var(--diynosk-hover)]"
            >
              <span>{ext.enabled ? 'Disable' : 'Enable'}</span>
              {ext.enabled && <Check className="h-3.5 w-3.5 text-[var(--diynosk-muted)]" />}
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                onTogglePin(ext.id);
                setOpenMenuId(null);
              }}
              className="flex w-full items-center rounded-md px-2.5 py-1.5 text-left hover:bg-[var(--diynosk-hover)]"
            >
              {ext.pinned ? 'Unpin from toolbar' : 'Pin to toolbar'}
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpenMenuId(null);
                onClose();
                onOpenManage();
              }}
              className="flex w-full items-center rounded-md px-2.5 py-1.5 text-left hover:bg-[var(--diynosk-hover)]"
            >
              Manage extension
            </button>
            {ext.source !== 'builtin' && onRemoveExtension && (
              <>
                <div className="my-1 border-t border-[var(--diynosk-border)]" />
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onRemoveExtension(ext.id);
                    setOpenMenuId(null);
                  }}
                  className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-[#F87171] hover:bg-[var(--diynosk-hover)]"
                >
                  <Trash2 className="h-3 w-3" aria-hidden="true" />
                  <span>Remove</span>
                </button>
              </>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div
      role="dialog"
      aria-label="Extensions"
      onClick={(e) => {
        e.stopPropagation();
        if (openMenuId) setOpenMenuId(null);
      }}
      style={style}
      className="fixed w-[312px] overflow-visible rounded-xl border border-[var(--diynosk-border)] bg-[var(--diynosk-surface-elevated)] text-[var(--diynosk-text)] shadow-2xl"
    >
      <div className="flex items-center justify-between px-4 pt-3.5 pb-2">
        <h2 className="text-[15px] font-semibold tracking-tight">Extensions</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close extensions"
          className="flex h-7 w-7 items-center justify-center rounded-full text-[var(--diynosk-muted)] transition-colors hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div
        className={`diynosk-scroll px-1.5 pb-2 ${
          sorted.length > 6 ? 'max-h-80 overflow-y-auto' : 'overflow-visible'
        }`}
      >
        {sorted.length === 0 ? (
          <div className="flex flex-col items-center px-5 py-6 text-center">
            <Puzzle className="h-6 w-6 text-[var(--diynosk-muted)] opacity-55" aria-hidden="true" />
            <p className="mt-2.5 text-[13px] font-medium text-[var(--diynosk-text)]">
              No extensions installed
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-[var(--diynosk-muted)]">
              Install extensions from the Chrome Web Store or load an unpacked folder.
            </p>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenManage();
              }}
              className="mt-3.5 inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--diynosk-border)] bg-[var(--diynosk-surface)] px-3.5 text-xs font-medium text-[var(--diynosk-text)] transition-colors hover:bg-[var(--diynosk-hover)]"
            >
              Add extensions
            </button>
          </div>
        ) : (
          <>
            {active.length > 0 && (
              <div>
                <div className="px-2.5 pt-1 pb-1.5">
                  <div className="text-[13px] font-semibold text-[var(--diynosk-text)]">
                    Active
                  </div>
                  <p className="mt-0.5 text-[11px] leading-snug text-[var(--diynosk-muted)]">
                    Enabled extensions available on your tabs.
                  </p>
                </div>
                <div className="space-y-0.5">
                  {active.map((ext, i) =>
                    renderRow(ext, disabled.length === 0 && i >= active.length - 1 && active.length >= 2)
                  )}
                </div>
              </div>
            )}

            {disabled.length > 0 && (
              <div className={active.length > 0 ? 'mt-2.5 border-t border-[var(--diynosk-border)]/70 pt-2' : ''}>
                <div className="px-2.5 pb-1 text-[12px] font-medium text-[var(--diynosk-muted)]">
                  Turned off
                </div>
                <div className="space-y-0.5">
                  {disabled.map((ext, i) =>
                    renderRow(ext, sorted.length >= 3 && i >= disabled.length - 2)
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </div>

      <div className="border-t border-[var(--diynosk-border)] p-1.5">
        <button
          type="button"
          onClick={() => {
            onClose();
            onOpenManage();
          }}
          className="flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left text-[13px] text-[var(--diynosk-text)] transition-colors hover:bg-[var(--diynosk-hover)]"
        >
          <Settings className="h-4 w-4 shrink-0 text-[var(--diynosk-muted)]" aria-hidden="true" />
          <span>Manage extensions</span>
        </button>
      </div>
    </div>
  );
}
