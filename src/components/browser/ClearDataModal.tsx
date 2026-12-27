import { useState } from 'react';
import { Trash2, X } from 'lucide-react';
import { ClearTimeRange } from '../../types/browser';

export interface ClearDataPayload {
  timeRange: ClearTimeRange;
  clearHistory: boolean;
  clearDownloads: boolean;
  clearPermissions: boolean;
  clearClosedTabs: boolean;
  clearReadingList: boolean;
}

interface ClearDataModalProps {
  open: boolean;
  accentColor: string;
  historyCount: number;
  downloadsCount: number;
  closedCount: number;
  permissionsCount: number;
  readingListCount: number;
  onConfirm: (payload: ClearDataPayload) => void;
  onClose: () => void;
}

const TIME_RANGES: Array<{ id: ClearTimeRange; label: string }> = [
  { id: 'hour', label: 'Last hour' },
  { id: 'day', label: 'Last 24 hours' },
  { id: 'week', label: 'Last 7 days' },
  { id: 'all', label: 'All time' },
];

export function ClearDataModal({
  open,
  accentColor,
  historyCount,
  downloadsCount,
  closedCount,
  permissionsCount,
  readingListCount,
  onConfirm,
  onClose,
}: ClearDataModalProps) {
  const [timeRange, setTimeRange] = useState<ClearTimeRange>('all');
  const [clearHistory, setClearHistory] = useState(true);
  const [clearDownloads, setClearDownloads] = useState(true);
  const [clearClosedTabs, setClearClosedTabs] = useState(true);
  const [clearPermissions, setClearPermissions] = useState(false);
  const [clearReadingList, setClearReadingList] = useState(false);

  if (!open) return null;

  const anySelected =
    clearHistory ||
    clearDownloads ||
    clearClosedTabs ||
    clearPermissions ||
    clearReadingList;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Clear browsing data"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-xl border border-[var(--diynosk-border)] bg-[var(--diynosk-surface-elevated)] p-5 text-[var(--diynosk-text)] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[var(--diynosk-border)] pb-3">
          <div className="flex items-center gap-2">
            <Trash2 className="h-4 w-4 text-[#F87171]" aria-hidden="true" />
            <h2 className="text-sm font-semibold">Clear browsing data</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close clear browsing data dialog"
            className="flex h-7 w-7 items-center justify-center rounded-md text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-4">
          <label
            htmlFor="clear-time-range"
            className="block text-xs font-medium text-[var(--diynosk-muted)]"
          >
            Time range
          </label>
          <select
            id="clear-time-range"
            value={timeRange}
            onChange={(e) => setTimeRange(e.target.value as ClearTimeRange)}
            className="mt-1.5 h-9 w-full rounded-lg border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] px-3 text-xs text-[var(--diynosk-text)] focus:border-[var(--diynosk-accent)] focus:outline-none"
          >
            {TIME_RANGES.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="mt-4 space-y-2.5 text-xs">
          {[
            {
              label: 'Browsing history',
              meta: `${historyCount} items`,
              checked: clearHistory,
              onChange: setClearHistory,
            },
            {
              label: 'Download history',
              meta: `${downloadsCount} items`,
              checked: clearDownloads,
              onChange: setClearDownloads,
            },
            {
              label: 'Recently closed tabs',
              meta: `${closedCount} items`,
              checked: clearClosedTabs,
              onChange: setClearClosedTabs,
            },
            {
              label: 'Site permission overrides',
              meta: `${permissionsCount} rules`,
              checked: clearPermissions,
              onChange: setClearPermissions,
            },
            {
              label: 'Reading list',
              meta: `${readingListCount} saved`,
              checked: clearReadingList,
              onChange: setClearReadingList,
            },
          ].map((row) => (
            <label
              key={row.label}
              className="flex cursor-pointer items-center justify-between gap-3 rounded-lg px-2 py-1.5 transition-colors hover:bg-[var(--diynosk-hover)]"
            >
              <span className="flex items-center gap-2.5">
                <input
                  type="checkbox"
                  checked={row.checked}
                  onChange={(e) => row.onChange(e.target.checked)}
                  className="h-4 w-4 accent-[var(--diynosk-accent)]"
                />
                <span>{row.label}</span>
              </span>
              <span className="font-mono-tabular text-[11px] text-[var(--diynosk-muted)]">
                {row.meta}
              </span>
            </label>
          ))}
        </div>

        <div className="mt-5 flex items-center justify-end gap-2 border-t border-[var(--diynosk-border)] pt-4">
          <button
            type="button"
            onClick={onClose}
            className="h-9 rounded-lg px-3.5 text-xs font-medium text-[var(--diynosk-muted)] transition-colors hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!anySelected}
            onClick={() => {
              onConfirm({
                timeRange,
                clearHistory,
                clearDownloads,
                clearPermissions,
                clearClosedTabs,
                clearReadingList,
              });
              onClose();
            }}
            className="h-9 rounded-lg px-4 text-xs font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-40"
            style={{ backgroundColor: accentColor }}
          >
            Delete data
          </button>
        </div>
      </div>
    </div>
  );
}
