import { ReactNode, useEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

export interface SelectOption<T extends string> {
  value: T;
  label: string;
  description?: string;
  icon?: ReactNode;
}

interface SelectMenuProps<T extends string> {
  value: T;
  options: SelectOption<T>[];
  ariaLabel: string;
  onChange: (value: T) => void;
  className?: string;
  menuWidthClass?: string;
  mono?: boolean;
  compact?: boolean;
  variant?: 'default' | 'ghost';
  align?: 'left' | 'right';
}

/**
 * Custom theme-matched dropdown menu replacing jarring OS native <select> popups.
 * Full keyboard support (ArrowUp/ArrowDown/Home/End/Enter/Space/Escape) and smart upward flip.
 */
export function SelectMenu<T extends string>({
  value,
  options,
  ariaLabel,
  onChange,
  className = '',
  menuWidthClass = 'min-w-[168px]',
  mono = false,
  compact = false,
  variant = 'default',
  align = 'right',
}: SelectMenuProps<T>) {
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [openUpward, setOpenUpward] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);

  const selectedIndex = options.findIndex((opt) => opt.value === value);
  const selected = selectedIndex >= 0 ? options[selectedIndex] : options[0];

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, [open]);

  const toggleOpen = () => {
    if (!open && triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      const estimatedMenuHeight = Math.min(options.length * 40 + 16, 260);
      setOpenUpward(spaceBelow < estimatedMenuHeight && rect.top > estimatedMenuHeight);
      setHighlightedIndex(Math.max(0, selectedIndex));
    }
    setOpen((prev) => !prev);
  };

  const commit = (nextValue: T) => {
    onChange(nextValue);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const isGhost = variant === 'ghost';

  return (
    <div ref={containerRef} className={`relative inline-block ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={toggleOpen}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            if (!open) {
              toggleOpen();
              return;
            }
            setHighlightedIndex((prev) => (prev + 1) % options.length);
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            if (!open) {
              toggleOpen();
              return;
            }
            setHighlightedIndex((prev) => (prev - 1 + options.length) % options.length);
          } else if (e.key === 'Home' && open) {
            e.preventDefault();
            setHighlightedIndex(0);
          } else if (e.key === 'End' && open) {
            e.preventDefault();
            setHighlightedIndex(options.length - 1);
          } else if (e.key === 'Enter' || e.key === ' ') {
            if (open && highlightedIndex >= 0 && options[highlightedIndex]) {
              e.preventDefault();
              commit(options[highlightedIndex].value);
            }
          } else if (e.key === 'Escape' && open) {
            e.preventDefault();
            e.stopPropagation();
            setOpen(false);
          }
        }}
        className={
          isGhost
            ? `flex items-center justify-between gap-2 rounded-full transition-colors focus:outline-none ${
                compact ? 'h-7 px-2.5 text-[11px]' : 'h-8 px-2.5 text-xs'
              } ${
                open
                  ? 'bg-[var(--diynosk-hover)] text-[var(--diynosk-text)]'
                  : 'bg-transparent text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]'
              } ${mono ? 'font-mono-tabular' : 'font-medium'}`
            : `flex w-full items-center justify-between gap-2.5 rounded-lg border bg-[var(--diynosk-omnibox)] text-left text-[var(--diynosk-text)] transition-colors hover:bg-[var(--diynosk-hover)] focus:border-[var(--diynosk-accent)] focus:outline-none ${
                compact ? 'h-7 px-2 text-[11px]' : 'h-8.5 px-3 text-xs'
              } ${open ? 'border-[var(--diynosk-accent)]' : 'border-[var(--diynosk-border)]'} ${
                mono ? 'font-mono-tabular' : 'font-medium'
              }`
        }
      >
        <span className="flex min-w-0 items-center gap-2">
          {selected?.icon && (
            <span className="flex h-4 w-4 shrink-0 items-center justify-center">
              {selected.icon}
            </span>
          )}
          <span className="truncate whitespace-nowrap">{selected?.label ?? value}</span>
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-[var(--diynosk-muted)] transition-transform duration-150 ${
            open ? 'rotate-180 text-[var(--diynosk-text)]' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <ul
          role="listbox"
          aria-label={ariaLabel}
          className={`diynosk-scroll absolute z-50 max-h-64 overflow-y-auto rounded-xl border border-[var(--diynosk-border)] bg-[var(--diynosk-surface-elevated)]/95 p-1.5 shadow-[0_14px_38px_-10px_rgba(0,0,0,0.65)] ring-1 ring-inset ring-white/[0.04] backdrop-blur-xl ${menuWidthClass} ${
            align === 'left' ? 'left-0' : 'right-0'
          } ${openUpward ? 'bottom-[calc(100%+8px)]' : 'top-[calc(100%+8px)]'}`}
        >
          {options.map((option, idx) => {
            const isSelected = option.value === value;
            const isHighlighted = idx === highlightedIndex;
            return (
              <li
                key={option.value}
                role="option"
                aria-selected={isSelected}
                onMouseEnter={() => setHighlightedIndex(idx)}
                onMouseDown={(e) => {
                  e.preventDefault();
                  commit(option.value);
                }}
                className={`flex cursor-pointer items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-xs transition-colors ${
                  isHighlighted
                    ? 'bg-[var(--diynosk-hover)] text-[var(--diynosk-text)]'
                    : isSelected
                      ? 'bg-[var(--diynosk-hover)]/50 text-[var(--diynosk-text)]'
                      : 'text-[var(--diynosk-text)]/85'
                }`}
              >
                <div className="flex min-w-0 flex-1 items-center gap-2.5">
                  {option.icon && (
                    <span className="flex h-4 w-4 shrink-0 items-center justify-center">
                      {option.icon}
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <div
                      className={`truncate whitespace-nowrap ${
                        mono ? 'font-mono-tabular' : isSelected ? 'font-semibold' : 'font-medium'
                      }`}
                    >
                      {option.label}
                    </div>
                    {option.description && (
                      <div className="mt-0.5 text-[10px] leading-snug text-[var(--diynosk-muted)]">
                        {option.description}
                      </div>
                    )}
                  </div>
                </div>
                {isSelected && (
                  <Check
                    className="h-3.5 w-3.5 shrink-0"
                    style={{ color: 'var(--diynosk-accent)' }}
                    aria-hidden="true"
                  />
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
