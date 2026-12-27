import { FormEvent, useEffect, useState } from 'react';
import { Bookmark, Trash2 } from 'lucide-react';
import { Bookmark as BookmarkItem } from '../../types/browser';

interface BookmarkEditorPopoverProps {
  style: React.CSSProperties;
  mode: 'create' | 'edit';
  initialTitle: string;
  initialUrl: string;
  initialFolder?: string;
  existingFolders: string[];
  accentColor: string;
  onSave: (data: { title: string; url: string; folder?: string }) => void;
  onRemove?: () => void;
  onClose: () => void;
}

/**
 * Chrome/Brave-style anchored bookmark editor opened by Ctrl+D, the omnibox star,
 * the bookmarks bar `+` button, or Edit in the bookmark context menu.
 */
export function BookmarkEditorPopover({
  style,
  mode,
  initialTitle,
  initialUrl,
  initialFolder = '',
  existingFolders,
  accentColor,
  onSave,
  onRemove,
  onClose,
}: BookmarkEditorPopoverProps) {
  const [title, setTitle] = useState(initialTitle);
  const [url, setUrl] = useState(initialUrl);
  const [folder, setFolder] = useState(initialFolder);
  const [error, setError] = useState('');

  useEffect(() => {
    setTitle(initialTitle);
    setUrl(initialUrl);
    setFolder(initialFolder);
    setError('');
  }, [initialTitle, initialUrl, initialFolder]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedUrl = url.trim();
    if (!trimmedUrl) {
      setError('Enter a website URL.');
      return;
    }
    const lower = trimmedUrl.toLowerCase();
    if (
      lower.startsWith('javascript:') ||
      lower.startsWith('data:') ||
      lower.startsWith('vbscript:') ||
      lower.startsWith('file:')
    ) {
      setError('Only http:// and https:// URLs can be bookmarked.');
      return;
    }
    onSave({
      title: title.trim() || trimmedUrl,
      url: trimmedUrl,
      folder: folder.trim() || undefined,
    });
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-label={mode === 'create' ? 'Add bookmark' : 'Edit bookmark'}
      onClick={(e) => e.stopPropagation()}
      style={style}
      className="fixed w-80 rounded-2xl border border-[var(--diynosk-border)] bg-[var(--diynosk-surface-elevated)] p-4 text-[var(--diynosk-text)] shadow-2xl"
    >
      <div className="flex items-center gap-2 border-b border-[var(--diynosk-border)] pb-2.5">
        <Bookmark
          className="h-4 w-4 shrink-0"
          style={{ color: accentColor, fill: accentColor }}
          aria-hidden="true"
        />
        <span className="text-sm font-semibold">
          {mode === 'create' ? 'Add bookmark' : 'Edit bookmark'}
        </span>
      </div>

      <form onSubmit={handleSubmit} className="mt-3 space-y-2.5 text-xs">
        <div>
          <label
            htmlFor="bm-editor-title"
            className="mb-1 block text-[11px] font-medium text-[var(--diynosk-muted)]"
          >
            Name
          </label>
          <input
            id="bm-editor-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            autoFocus
            placeholder="Page name"
            className="h-8 w-full rounded-md border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] px-2.5 text-xs focus:border-[var(--diynosk-accent)] focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="bm-editor-url"
            className="mb-1 block text-[11px] font-medium text-[var(--diynosk-muted)]"
          >
            URL
          </label>
          <input
            id="bm-editor-url"
            type="text"
            value={url}
            onChange={(e) => {
              setUrl(e.target.value);
              if (error) setError('');
            }}
            placeholder="https://example.com"
            className="h-8 w-full rounded-md border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] px-2.5 font-mono text-[11px] focus:border-[var(--diynosk-accent)] focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="bm-editor-folder"
            className="mb-1 block text-[11px] font-medium text-[var(--diynosk-muted)]"
          >
            Folder (optional)
          </label>
          <input
            id="bm-editor-folder"
            list="bm-folder-options"
            type="text"
            value={folder}
            onChange={(e) => setFolder(e.target.value)}
            placeholder="Bookmarks bar"
            className="h-8 w-full rounded-md border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] px-2.5 text-xs focus:border-[var(--diynosk-accent)] focus:outline-none"
          />
          <datalist id="bm-folder-options">
            {existingFolders.map((name) => (
              <option key={name} value={name} />
            ))}
          </datalist>
        </div>

        {error && <p className="text-[11px] text-[#F87171]">{error}</p>}

        <div className="flex items-center justify-between gap-2 pt-1.5">
          {onRemove ? (
            <button
              type="button"
              onClick={() => {
                onRemove();
                onClose();
              }}
              className="inline-flex h-8 items-center gap-1 rounded-md px-2 text-[11px] font-medium text-[#F87171] hover:bg-[#F87171]/10"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Remove
            </button>
          ) : (
            <span />
          )}

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onClose}
              className="h-8 rounded-md border border-[var(--diynosk-border)] px-3 text-[11px] font-medium text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="h-8 rounded-md px-3.5 text-[11px] font-medium text-white"
              style={{ backgroundColor: accentColor }}
            >
              Done
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

export interface BookmarkBarMenuState {
  bookmark: BookmarkItem;
  x: number;
  y: number;
}
