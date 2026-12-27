import { FormEvent, RefObject } from 'react';
import { ChevronDown, ChevronUp, X } from 'lucide-react';

interface FindInPageBarProps {
  open: boolean;
  query: string;
  matchCount: number;
  inputRef: RefObject<HTMLInputElement | null>;
  onQueryChange: (value: string) => void;
  onFindStep: (backwards: boolean) => void;
  onClose: () => void;
}

export function FindInPageBar({
  open,
  query,
  matchCount,
  inputRef,
  onQueryChange,
  onFindStep,
  onClose,
}: FindInPageBarProps) {
  if (!open) return null;

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onFindStep(false);
  };

  return (
    <form
      onSubmit={handleSubmit}
      role="search"
      aria-label="Find in page"
      className="absolute right-4 top-2 z-30 flex items-center gap-1.5 rounded-xl border border-[var(--diynosk-border)] bg-[var(--diynosk-surface-elevated)] px-3 py-1.5 text-xs text-[var(--diynosk-text)] shadow-xl"
    >
      <label htmlFor="diynosk-find-input" className="sr-only">
        Find text on page
      </label>
      <input
        ref={inputRef}
        id="diynosk-find-input"
        type="text"
        value={query}
        onChange={(e) => onQueryChange(e.target.value)}
        placeholder="Find in page…"
        autoFocus
        className="w-44 bg-transparent text-xs text-[var(--diynosk-text)] placeholder:text-[var(--diynosk-muted)] focus:outline-none"
      />
      <span className="font-mono-tabular min-w-[46px] text-right text-[11px] text-[var(--diynosk-muted)]">
        {query.trim() ? `${matchCount} found` : ''}
      </span>
      <button
        type="button"
        onClick={() => onFindStep(true)}
        aria-label="Previous match"
        title="Previous match"
        className="flex h-6 w-6 items-center justify-center rounded-md text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
      >
        <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
      <button
        type="button"
        onClick={() => onFindStep(false)}
        aria-label="Next match"
        title="Next match"
        className="flex h-6 w-6 items-center justify-center rounded-md text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
      >
        <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
      <button
        type="button"
        onClick={onClose}
        aria-label="Close find bar"
        title="Close (Esc)"
        className="flex h-6 w-6 items-center justify-center rounded-md text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
      >
        <X className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </form>
  );
}
