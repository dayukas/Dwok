import { CSSProperties } from 'react';
import { FolderPlus, Pin, PinOff, Puzzle, Settings2 } from 'lucide-react';
import { BrowserExtensionItem } from '../../types/browser';

interface ExtensionsPopoverProps {
  style: CSSProperties;
  extensions: BrowserExtensionItem[];
  accentColor: string;
  onToggleExtension: (id: string) => void;
  onTogglePin: (id: string) => void;
  onOpenManage: () => void;
  onClose: () => void;
}

/**
 * Chrome / Brave-style anchored toolbar popover for managing pinned and active extensions.
 */
export function ExtensionsPopover({
  style,
  extensions,
  accentColor,
  onToggleExtension,
  onTogglePin,
  onOpenManage,
  onClose,
}: ExtensionsPopoverProps) {
  const ordered = [...extensions].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    if (a.enabled !== b.enabled) return a.enabled ? -1 : 1;
    return a.name.localeCompare(b.name);
  });

  const activeCount = extensions.filter((e) => e.enabled).length;

  return (
    <div
      role="dialog"
      aria-label="Extensions"
      onClick={(e) => e.stopPropagation()}
      style={style}
      className="fixed w-80 overflow-hidden rounded-xl border border-[var(--diynosk-border)] bg-[var(--diynosk-surface-elevated)] text-[var(--diynosk-text)] shadow-2xl"
    >
      <div className="flex items-center justify-between border-b border-[var(--diynosk-border)] px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <Puzzle className="h-4 w-4 shrink-0" style={{ color: accentColor }} aria-hidden="true" />
          <span className="text-xs font-semibold">Extensions</span>
        </div>
        <span className="font-mono-tabular text-[11px] text-[var(--diynosk-muted)]">
          {activeCount} active
        </span>
      </div>

      <div className="diynosk-scroll max-h-72 divide-y divide-[var(--diynosk-border)]/70 overflow-y-auto px-2 py-1">
        {ordered.length === 0 ? (
          <div className="px-2 py-6 text-center text-xs text-[var(--diynosk-muted)]">
            No extensions installed yet.
          </div>
        ) : (
          ordered.map((ext) => {
            const initial = ext.name.trim().charAt(0).toUpperCase() || 'E';
            return (
              <div
                key={ext.id}
                className="flex items-center gap-2.5 rounded-lg px-2 py-2 transition-colors hover:bg-[var(--diynosk-hover)]"
              >
                <div
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[11px] font-semibold text-white transition-opacity ${
                    ext.enabled ? 'opacity-100' : 'opacity-40'
                  }`}
                  style={{ backgroundColor: ext.accent }}
                >
                  {initial}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`truncate text-xs font-medium ${
                        ext.enabled ? 'text-[var(--diynosk-text)]' : 'text-[var(--diynosk-muted)]'
                      }`}
                    >
                      {ext.name}
                    </span>
                    <span className="font-mono-tabular shrink-0 text-[10px] text-[var(--diynosk-muted)]">
                      v{ext.version}
                    </span>
                  </div>
                  <div className="truncate text-[10px] text-[var(--diynosk-muted)]">
                    {ext.source === 'builtin'
                      ? 'Built-in'
                      : ext.source === 'webstore'
                        ? `Web Store · MV${ext.manifestVersion}`
                        : `Unpacked · MV${ext.manifestVersion}`}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onTogglePin(ext.id)}
                    aria-label={ext.pinned ? `Unpin ${ext.name}` : `Pin ${ext.name}`}
                    aria-pressed={ext.pinned}
                    title={ext.pinned ? 'Unpin from toolbar' : 'Pin to toolbar'}
                    className={`flex h-6 w-6 items-center justify-center rounded-md transition-colors hover:bg-[var(--diynosk-hover)] ${
                      ext.pinned ? 'text-[var(--diynosk-text)]' : 'text-[var(--diynosk-muted)]'
                    }`}
                  >
                    {ext.pinned ? (
                      <Pin className="h-3.5 w-3.5" style={{ color: accentColor }} aria-hidden="true" />
                    ) : (
                      <PinOff className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </button>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={ext.enabled}
                    aria-label={`Toggle ${ext.name}`}
                    onClick={() => onToggleExtension(ext.id)}
                    className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${
                      ext.enabled ? '' : 'bg-[var(--diynosk-muted)]/30'
                    }`}
                    style={ext.enabled ? { backgroundColor: accentColor } : undefined}
                  >
                    <span
                      className={`block h-3.5 w-3.5 rounded-full bg-white shadow transition-transform ${
                        ext.enabled ? 'translate-x-[18px]' : 'translate-x-[3px]'
                      }`}
                    />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      <div className="space-y-0.5 border-t border-[var(--diynosk-border)] p-1.5">
        <button
          type="button"
          onClick={() => {
            onClose();
            onOpenManage();
          }}
          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[var(--diynosk-text)] transition-colors hover:bg-[var(--diynosk-hover)]"
        >
          <FolderPlus className="h-3.5 w-3.5 text-[var(--diynosk-muted)]" aria-hidden="true" />
          <span>Install from Chrome Web Store…</span>
        </button>
        <button
          type="button"
          onClick={() => {
            onClose();
            onOpenManage();
          }}
          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[var(--diynosk-muted)] transition-colors hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
        >
          <Settings2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Manage extensions</span>
        </button>
      </div>
    </div>
  );
}
