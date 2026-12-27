import { FormEvent, useState } from 'react';
import { EyeOff, Plus, Search, Shield, X } from 'lucide-react';
import {
  BrowserTheme,
  FingerprintMode,
  PinnedSite,
  SearchEngineId,
} from '../../types/browser';
import { ACCENT_PRESETS } from '../../utils/browserState';
import { extractInitials, getDisplayHost, SEARCH_ENGINES } from '../../utils/url';

const APP_ICON_SRC = '/src/assets/images/diynosk_app_icon_1798334063600.jpg';

interface NewTabPageProps {
  pinnedSites: PinnedSite[];
  searchEngine: SearchEngineId;
  theme: BrowserTheme;
  accentColor: string;
  totalBlocked: number;
  adblockEnabled: boolean;
  fingerprintProtection: FingerprintMode;
  isPrivate: boolean;
  onNavigate: (input: string) => void;
  onNewPrivateTab: () => void;
  onAddPin: (title: string, url: string, accent: string) => void;
  onRemovePin: (id: string) => void;
  onChangeSearchEngine: (engine: SearchEngineId) => void;
  onChangeTheme: (theme: BrowserTheme) => void;
  onChangeAccent: (hex: string) => void;
}

export function NewTabPage({
  pinnedSites,
  searchEngine,
  theme,
  accentColor,
  totalBlocked,
  adblockEnabled,
  fingerprintProtection,
  isPrivate,
  onNavigate,
  onNewPrivateTab,
  onAddPin,
  onRemovePin,
  onChangeSearchEngine,
  onChangeTheme,
  onChangeAccent,
}: NewTabPageProps) {
  const [query, setQuery] = useState('');
  const [addingPin, setAddingPin] = useState(false);
  const [pinTitle, setPinTitle] = useState('');
  const [pinUrl, setPinUrl] = useState('');
  const [pinError, setPinError] = useState('');

  const engineLabel =
    SEARCH_ENGINES.find((e) => e.id === searchEngine)?.label ?? 'DuckDuckGo';

  const handleSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!query.trim()) return;
    onNavigate(query.trim());
    setQuery('');
  };

  const handleCreatePin = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!pinTitle.trim() || !pinUrl.trim()) {
      setPinError('Enter both a shortcut name and website URL.');
      return;
    }
    setPinError('');
    onAddPin(pinTitle.trim(), pinUrl.trim(), accentColor);
    setPinTitle('');
    setPinUrl('');
    setAddingPin(false);
  };

  return (
    <div className="diynosk-scroll relative flex h-full w-full flex-col items-center justify-between overflow-y-auto bg-[var(--diynosk-bg)] px-6 py-8 text-[var(--diynosk-text)]">
      {/* Subtle Brave/Chrome topbar stats line */}
      <div className="flex w-full max-w-3xl items-center justify-between text-xs text-[var(--diynosk-muted)]">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1.5">
            <Shield
              className="h-3.5 w-3.5"
              style={{ color: adblockEnabled ? accentColor : undefined }}
              aria-hidden="true"
            />
            <span className="font-mono-tabular font-medium text-[var(--diynosk-text)]">
              {totalBlocked}
            </span>
            <span>trackers blocked</span>
          </div>
          <span className="hidden sm:inline">
            Fingerprint shield: {fingerprintProtection}
          </span>
        </div>

        {!isPrivate && (
          <button
            type="button"
            onClick={onNewPrivateTab}
            className="flex items-center gap-1.5 rounded-full border border-[var(--diynosk-border)] px-3 py-1 text-xs font-medium text-[var(--diynosk-muted)] transition-colors hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
          >
            <EyeOff className="h-3.5 w-3.5 text-[#A78BFA]" aria-hidden="true" />
            New Private Tab
          </button>
        )}
      </div>

      {/* Main Chrome / Brave Centerpiece */}
      <div className="w-full max-w-2xl py-8">
        <div className="flex flex-col items-center text-center">
          <div className="flex items-center gap-3">
            {isPrivate ? (
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#8B5CF6]/15 text-[#A78BFA]">
                <EyeOff className="h-5 w-5" aria-hidden="true" />
              </div>
            ) : (
              <img
                src={APP_ICON_SRC}
                alt="Diynosk"
                referrerPolicy="no-referrer"
                className="h-10 w-10 rounded-xl object-cover shadow-md"
              />
            )}
            <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">
              {isPrivate ? 'Private Browsing' : 'Diynosk'}
            </h1>
          </div>
          {isPrivate && (
            <p className="mt-2 max-w-md text-xs text-[var(--diynosk-muted)]">
              Pages opened in private tabs are isolated in an incognito WebView2 context and never written to local browsing history.
            </p>
          )}
        </div>

        {/* Clean Chrome/Brave Pill Search Bar */}
        <form
          onSubmit={handleSearch}
          className="mx-auto mt-8 flex h-12 w-full max-w-xl items-center gap-2 rounded-full border border-[var(--diynosk-border)] bg-[var(--diynosk-surface)] px-4 shadow-sm transition-colors focus-within:border-[var(--diynosk-accent)] focus-within:bg-[var(--diynosk-surface-elevated)]"
        >
          <Search className="h-4 w-4 shrink-0 text-[var(--diynosk-muted)]" aria-hidden="true" />
          <label htmlFor="newtab-search" className="sr-only">
            Search the web or enter URL
          </label>
          <input
            id="newtab-search"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Search ${engineLabel} or type a URL`}
            className="w-full min-w-0 bg-transparent text-sm text-[var(--diynosk-text)] placeholder:text-[var(--diynosk-muted)] focus:outline-none"
          />
          <select
            aria-label="New tab search engine"
            value={searchEngine}
            onChange={(e) => onChangeSearchEngine(e.target.value as SearchEngineId)}
            className="shrink-0 rounded-full border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] px-2.5 py-1 text-xs text-[var(--diynosk-muted)] focus:outline-none"
          >
            {SEARCH_ENGINES.map((engine) => (
              <option key={engine.id} value={engine.id}>
                {engine.label}
              </option>
            ))}
          </select>
        </form>

        {/* Chrome Speed Dial Shortcut Tiles */}
        <section aria-label="Pinned shortcuts" className="mt-10">
          <div className="mx-auto flex max-w-2xl flex-wrap items-start justify-center gap-2">
            {pinnedSites.map((site) => (
              <div
                key={site.id}
                className="group relative flex w-[84px] flex-col items-center rounded-xl p-2.5 transition-colors hover:bg-[var(--diynosk-hover)]"
              >
                <button
                  type="button"
                  onClick={() => onNavigate(site.url)}
                  title={`${site.title} (${getDisplayHost(site.url)})`}
                  className="flex flex-col items-center gap-2 focus-visible:outline-none"
                >
                  <div
                    className="flex h-12 w-12 items-center justify-center rounded-full text-sm font-semibold text-white shadow-sm"
                    style={{
                      backgroundColor: site.accent,
                    }}
                  >
                    {extractInitials(site.title)}
                  </div>
                  <span className="max-w-[76px] truncate text-xs font-medium text-[var(--diynosk-text)]">
                    {site.title}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => onRemovePin(site.id)}
                  aria-label={`Remove shortcut ${site.title}`}
                  className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-[var(--diynosk-surface-elevated)] text-[var(--diynosk-muted)] opacity-0 shadow transition-opacity hover:text-[var(--diynosk-text)] group-hover:opacity-100 focus:opacity-100"
                >
                  <X className="h-3 w-3" aria-hidden="true" />
                </button>
              </div>
            ))}

            <button
              type="button"
              onClick={() => {
                setAddingPin((prev) => !prev);
                setPinError('');
              }}
              aria-label="Add shortcut"
              className="flex w-[84px] flex-col items-center justify-center gap-2 rounded-xl p-2.5 text-[var(--diynosk-muted)] transition-colors hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-full border border-dashed border-[var(--diynosk-border)] bg-[var(--diynosk-surface)]">
                <Plus className="h-5 w-5" aria-hidden="true" />
              </div>
              <span className="whitespace-nowrap text-xs font-medium">Add shortcut</span>
            </button>
          </div>

          {addingPin && (
            <form
              onSubmit={handleCreatePin}
              className="mx-auto mt-4 max-w-md rounded-xl border border-[var(--diynosk-border)] bg-[var(--diynosk-surface)] p-4 shadow-lg"
            >
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div>
                  <label htmlFor="pin-title" className="sr-only">
                    Shortcut name
                  </label>
                  <input
                    id="pin-title"
                    type="text"
                    value={pinTitle}
                    onChange={(e) => setPinTitle(e.target.value)}
                    placeholder="Name (e.g. Hacker News)"
                    className="h-9 w-full rounded-lg border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] px-3 text-xs text-[var(--diynosk-text)] placeholder:text-[var(--diynosk-muted)] focus:outline-none"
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
                    className="h-9 w-full rounded-lg border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] px-3 text-xs text-[var(--diynosk-text)] placeholder:text-[var(--diynosk-muted)] focus:outline-none"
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
                  className="rounded-lg px-3 py-1.5 text-xs font-medium text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg px-3.5 py-1.5 text-xs font-medium text-white"
                  style={{ backgroundColor: accentColor }}
                >
                  Done
                </button>
              </div>
            </form>
          )}
        </section>
      </div>

      {/* Footer: Clean Chrome/Brave Theme & Accent Bar */}
      <div className="flex w-full max-w-3xl flex-wrap items-center justify-between gap-4 border-t border-[var(--diynosk-border)] pt-3 text-xs text-[var(--diynosk-muted)]">
        <div className="flex items-center gap-1.5" role="group" aria-label="Browser theme">
          {([
            { id: 'chrome-dark', label: 'Chrome Dark' },
            { id: 'obsidian', label: 'Obsidian' },
            { id: 'pure-black', label: 'Pure Black' },
            { id: 'light', label: 'Light' },
          ] as const).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onChangeTheme(opt.id)}
              aria-pressed={theme === opt.id}
              className={`rounded-md px-2.5 py-1 text-xs transition-colors ${
                theme === opt.id
                  ? 'bg-[var(--diynosk-hover)] font-medium text-[var(--diynosk-text)]'
                  : 'hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]'
              }`}
            >
              {opt.label}
            </button>
          ))}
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
                  className={`h-4 w-4 rounded-full transition-transform hover:scale-110 ${
                    selected ? 'ring-2 ring-[var(--diynosk-text)] ring-offset-2 ring-offset-[var(--diynosk-bg)]' : ''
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
