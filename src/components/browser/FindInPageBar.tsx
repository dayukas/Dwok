import { FormEvent, RefObject } from 'react';
import { ChevronDown, ChevronUp, X } from 'lucide-react';

interface FindInPageBarProps {
  open: boolean;
  query: string;
  matchCount: number;
  activeMatchIndex?: number;
  matchCase?: boolean;
  wholeWord?: boolean;
  inputRef: RefObject<HTMLInputElement | null>;
  onQueryChange: (value: string) => void;
  onToggleMatchCase?: () => void;
  onToggleWholeWord?: () => void;
  onFindStep: (backwards: boolean) => void;
  onClose: () => void;
}

export function FindInPageBar({
  open,
  query,
  matchCount,
  activeMatchIndex = 0,
  matchCase = false,
  wholeWord = false,
  inputRef,
  onQueryChange,
  onToggleMatchCase,
  onToggleWholeWord,
  onFindStep,
  onClose,
}: FindInPageBarProps) {
  if (!open) return null;

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onFindStep(false);
  };

  const hasQuery = query.trim().length > 0;
  const displayIndex = matchCount > 0 ? Math.min(Math.max(1, activeMatchIndex + 1), matchCount) : 0;

  return (
    <form
      onSubmit={handleSubmit}
      role="search"
      aria-label="Find in page"
      className="absolute right-4 top-2 z-30 flex items-center gap-1 rounded-xl border border-[var(--diynosk-border)] bg-[var(--diynosk-surface-elevated)] px-2.5 py-1.5 text-xs text-[var(--diynosk-text)] shadow-xl"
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
        className="w-40 bg-transparent text-xs text-[var(--diynosk-text)] placeholder:text-[var(--diynosk-muted)] focus:outline-none"
      />
      {onToggleMatchCase && (
        <button
          type="button"
          onClick={onToggleMatchCase}
          aria-label="Match case"
          aria-pressed={matchCase}
          title="Match case"
          className={`flex h-6 min-w-[24px] items-center justify-center rounded-md px-1 font-mono text-[11px] font-semibold transition-colors ${
            matchCase
              ? 'bg-[var(--diynosk-accent)] text-white'
              : 'text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]'
          }`}
        >
          Aa
        </button>
      )}
      {onToggleWholeWord && (
        <button
          type="button"
          onClick={onToggleWholeWord}
          aria-label="Match whole word"
          aria-pressed={wholeWord}
          title="Match whole word"
          className={`flex h-6 min-w-[24px] items-center justify-center rounded-md px-1 font-mono text-[11px] font-semibold transition-colors ${
            wholeWord
              ? 'bg-[var(--diynosk-accent)] text-white'
              : 'text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]'
          }`}
        >
          W
        </button>
      )}
      <span className="font-mono-tabular min-w-[42px] px-1 text-right text-[11px] text-[var(--diynosk-muted)]">
        {hasQuery ? (matchCount > 0 ? `${displayIndex} / ${matchCount}` : '0 / 0') : ''}
      </span>
      <button
        type="button"
        onClick={() => onFindStep(true)}
        aria-label="Previous match"
        title="Previous match (Shift+Enter)"
        className="flex h-6 w-6 items-center justify-center rounded-md text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
      >
        <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
      <button
        type="button"
        onClick={() => onFindStep(false)}
        aria-label="Next match"
        title="Next match (Enter)"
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
