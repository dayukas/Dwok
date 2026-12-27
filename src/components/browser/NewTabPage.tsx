import { FormEvent, useEffect, useState } from 'react';
import { Plus, Search, Shield, X } from 'lucide-react';
import { PinnedSite, SearchEngineId } from '../../types/browser';
import { ACCENT_PRESETS } from '../../utils/browserState';
import { extractInitials, getDisplayHost, SEARCH_ENGINES } from '../../utils/url';

interface NewTabPageProps {
  pinnedSites: PinnedSite[];
  searchEngine: SearchEngineId;
  accentColor: string;
  totalBlocked: number;
  adblockEnabled: boolean;
  onNavigate: (input: string) => void;
  onAddPin: (title: string, url: string, accent: string) => void;
  onRemovePin: (id: string) => void;
  onChangeAccent: (hex: string) => void;
}

export function NewTabPage({
  pinnedSites,
  searchEngine,
  accentColor,
  totalBlocked,
  adblockEnabled,
  onNavigate,
  onAddPin,
  onRemovePin,
  onChangeAccent,
}: NewTabPageProps) {
  const [query, setQuery] = useState('');
  const [now, setNow] = useState(() => new Date());
  const [addingPin, setAddingPin] = useState(false);
  const [pinTitle, setPinTitle] = useState('');
  const [pinUrl, setPinUrl] = useState('');
  const [pinError, setPinError] = useState('');

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  const engineLabel =
    SEARCH_ENGINES.find((e) => e.id === searchEngine)?.label ?? 'DuckDuckGo';

  const timeString = now.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  const dateString = now.toLocaleDateString([], {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });

  const handleSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!query.trim()) return;
    onNavigate(query.trim());
    setQuery('');
  };

  const handleCreatePin = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!pinTitle.trim() || !pinUrl.trim()) {
      setPinError('Enter both a title and a website URL.');
      return;
    }
    setPinError('');
    onAddPin(pinTitle.trim(), pinUrl.trim(), accentColor);
    setPinTitle('');
    setPinUrl('');
    setAddingPin(false);
  };

  return (
    <div className="diynosk-scroll relative flex h-full w-full flex-col items-center justify-between overflow-y-auto bg-[var(--diynosk-bg)] px-6 py-10">
      {/* Subtle radial ambient glow matching chosen accent */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 opacity-20"
        style={{
          background: `radial-gradient(640px circle at 50% 18%, ${accentColor}26, transparent 70%)`,
        }}
      />

      <div className="relative z-10 w-full max-w-2xl pt-8 sm:pt-14">
        {/* Minimal clock & date */}
        <div className="text-center">
          <div className="font-mono-tabular text-5xl font-medium tracking-tight text-[#F4F6FA] sm:text-6xl">
            {timeString}
          </div>
          <p className="mt-2 text-sm text-[#8E96A6]">{dateString}</p>
        </div>

        {/* Clean centered search bar */}
        <form
          onSubmit={handleSearch}
          className="mx-auto mt-10 flex w-full max-w-xl items-center gap-3 rounded-xl border border-white/10 bg-[var(--diynosk-surface)] px-4 py-3 transition-colors focus-within:border-white/25 focus-within:bg-[var(--diynosk-surface-elevated)]"
        >
          <Search className="h-4 w-4 shrink-0 text-[#7E8798]" aria-hidden="true" />
          <label htmlFor="newtab-search" className="sr-only">
            Search the web or enter URL
          </label>
          <input
            id="newtab-search"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Search with ${engineLabel} or enter URL…`}
            className="w-full min-w-0 bg-transparent text-sm text-[#ECEEF2] placeholder:text-[#6D7584] focus:outline-none"
          />
          <button
            type="submit"
            className="shrink-0 rounded-md px-3 py-1.5 text-xs font-medium text-white transition-opacity hover:opacity-90"
            style={{ backgroundColor: accentColor }}
          >
            Go
          </button>
        </form>

        {/* Pinned sites grid */}
        <section aria-label="Pinned sites" className="mt-12">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-xs font-medium text-[#8E96A6]">Pinned sites</h2>
            <button
              type="button"
              onClick={() => {
                setAddingPin((prev) => !prev);
                setPinError('');
              }}
              className="flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-[#9BA3B4] transition-colors hover:bg-white/6 hover:text-white"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Add shortcut
            </button>
          </div>

          {addingPin && (
            <form
              onSubmit={handleCreatePin}
              className="mt-3 rounded-xl border border-[var(--diynosk-border)] bg-[var(--diynosk-surface)] p-4"
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="pin-title" className="sr-only">
                    Shortcut title
                  </label>
                  <input
                    id="pin-title"
                    type="text"
                    value={pinTitle}
                    onChange={(e) => setPinTitle(e.target.value)}
                    placeholder="Title (e.g. Hacker News)"
                    className="h-9 w-full rounded-md border border-white/10 bg-black/25 px-3 text-sm text-white placeholder:text-[#6D7584] focus:border-white/25 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="pin-url" className="sr-only">
                    Shortcut URL
                  </label>
                  <input
                    id="pin-url"
                    type="text"
                    value={pinUrl}
                    onChange={(e) => setPinUrl(e.target.value)}
                    placeholder="URL (e.g. news.ycombinator.com)"
                    className="h-9 w-full rounded-md border border-white/10 bg-black/25 px-3 text-sm text-white placeholder:text-[#6D7584] focus:border-white/25 focus:outline-none"
                  />
                </div>
              </div>
              {pinError && (
                <p className="mt-2 text-xs text-[#F87171]">{pinError}</p>
              )}
              <div className="mt-3 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setAddingPin(false);
                    setPinError('');
                  }}
                  className="rounded-md px-3 py-1.5 text-xs font-medium text-[#9BA3B4] hover:bg-white/6 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-md px-3.5 py-1.5 text-xs font-medium text-white"
                  style={{ backgroundColor: accentColor }}
                >
                  Save shortcut
                </button>
              </div>
            </form>
          )}

          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {pinnedSites.map((site) => (
              <div
                key={site.id}
                className="group relative flex items-center gap-3 rounded-xl border border-[var(--diynosk-border)] bg-[var(--diynosk-surface)] p-3 transition-colors hover:border-white/15 hover:bg-[var(--diynosk-surface-elevated)]"
              >
                <button
                  type="button"
                  onClick={() => onNavigate(site.url)}
                  className="flex min-w-0 flex-1 items-center gap-3 text-left focus-visible:outline-none"
                >
                  <div
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-xs font-semibold text-white"
                    style={{
                      backgroundColor: `${site.accent}24`,
                      border: `1px solid ${site.accent}44`,
                      color: '#F4F6FA',
                    }}
                  >
                    {extractInitials(site.title)}
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-[#ECEEF2]">
                      {site.title}
                    </div>
                    <div className="truncate text-[11px] text-[#7A8394]">
                      {getDisplayHost(site.url)}
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onRemovePin(site.id)}
                  aria-label={`Remove pinned site ${site.title}`}
                  className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded bg-[#1B1E27] text-[#8E96A6] opacity-0 transition-opacity hover:text-white group-hover:opacity-100 focus:opacity-100"
                >
                  <X className="h-3 w-3" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Quiet footer row: privacy stat + theme accent picker */}
      <div className="relative z-10 mt-12 flex w-full max-w-2xl flex-wrap items-center justify-between gap-4 border-t border-[var(--diynosk-border)] pt-4 text-xs text-[#7E8798]">
        <div className="flex items-center gap-2">
          <Shield
            className="h-3.5 w-3.5"
            style={{ color: adblockEnabled ? accentColor : '#6D7584' }}
            aria-hidden="true"
          />
          <span className="font-mono-tabular">
            {adblockEnabled
              ? `${totalBlocked} trackers blocked locally`
              : 'Domain blocker paused'}
          </span>
        </div>

        <div className="flex items-center gap-2" role="group" aria-label="Accent color">
          <span>Accent</span>
          <div className="flex items-center gap-1.5">
            {ACCENT_PRESETS.map((preset) => {
              const selected =
                preset.hex.toLowerCase() === accentColor.toLowerCase();
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onChangeAccent(preset.hex)}
                  aria-label={`Set accent color to ${preset.label}`}
                  aria-pressed={selected}
                  title={preset.label}
                  className={`h-4 w-4 rounded-full transition-transform hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
                    selected ? 'ring-2 ring-white/80 ring-offset-2 ring-offset-[var(--diynosk-bg)]' : ''
                  }`}
                  style={{ backgroundColor: preset.hex }}
                />
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
