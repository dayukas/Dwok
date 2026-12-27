import { Fragment, useEffect, useRef } from 'react';
import { ArrowUpRight, BookOpen, Shield, X } from 'lucide-react';
import {
  BrowserExtensionItem,
  BrowserTheme,
  ContentBounds,
  FingerprintMode,
  HistoryEntry,
  PageExportFormat,
  PinnedSite,
  ReaderPrefs,
  ReaderTheme,
  SearchEngineId,
  TabMeta,
} from '../../types/browser';
import { getPreviewPageContent } from '../../utils/browserState';
import { isExtensionEffectActive } from '../../utils/extensions';
import { getDisplayHost } from '../../utils/url';
import { NewTabPage } from './NewTabPage';

interface WebContentViewProps {
  activeTab: TabMeta | null;
  splitTab: TabMeta | null;
  isDesktop: boolean;
  pinnedSites: PinnedSite[];
  history?: HistoryEntry[];
  searchEngine: SearchEngineId;
  theme: BrowserTheme;
  accentColor: string;
  totalBlocked: number;
  adblockEnabled: boolean;
  fingerprintProtection: FingerprintMode;
  readerMode: boolean;
  readerPrefs: ReaderPrefs;
  readingListCount: number;
  extensions?: BrowserExtensionItem[];
  findQuery: string;
  onSyncBounds: (bounds: ContentBounds) => void;
  onNavigate: (input: string, targetTabId?: string) => void;
  onNewPrivateTab: () => void;
  onOpenReadingList: () => void;
  onUpdateReaderPrefs: (patch: Partial<ReaderPrefs>) => void;
  onExitReaderMode: () => void;
  onExportPage?: (format: PageExportFormat) => void;
  onAddPin: (title: string, url: string, accent: string) => void;
  onUpdatePin?: (id: string, title: string, url: string, accent: string) => void;
  onRemovePin: (id: string) => void;
  onChangeSearchEngine: (engine: SearchEngineId) => void;
  onCloseSplit: () => void;
}

function HighlightText({ text, query }: { text: string; query: string }) {
  const q = query.trim();
  if (!q) return <>{text}</>;
  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const parts = text.split(new RegExp(`(${escaped})`, 'gi'));
  return (
    <>
      {parts.map((part, idx) =>
        part.toLowerCase() === q.toLowerCase() ? (
          <mark
            key={idx}
            className="rounded bg-[#F59E0B]/35 px-0.5 text-[var(--diynosk-text)]"
          >
            {part}
          </mark>
        ) : (
          <Fragment key={idx}>{part}</Fragment>
        )
      )}
    </>
  );
}

const READER_THEME_STYLES: Record<ReaderTheme, string> = {
  auto: 'bg-[var(--diynosk-bg)] text-[var(--diynosk-text)]',
  dark: 'bg-[#14161A] text-[#E8EAED]',
  sepia: 'bg-[#F4ECD8] text-[#3B3022]',
  light: 'bg-[#FFFFFF] text-[#1A1C20]',
};

const READER_MUTED_STYLES: Record<ReaderTheme, string> = {
  auto: 'text-[var(--diynosk-muted)]',
  dark: 'text-[#9AA0A6]',
  sepia: 'text-[#6E5C45]',
  light: 'text-[#5F6368]',
};

export function WebContentView({
  activeTab,
  splitTab,
  isDesktop,
  pinnedSites,
  history = [],
  searchEngine,
  theme,
  accentColor,
  totalBlocked,
  adblockEnabled,
  fingerprintProtection,
  readerMode,
  readerPrefs,
  readingListCount,
  extensions = [],
  findQuery,
  onSyncBounds,
  onNavigate,
  onNewPrivateTab,
  onOpenReadingList,
  onUpdateReaderPrefs,
  onExitReaderMode,
  onExportPage,
  onAddPin,
  onUpdatePin,
  onRemovePin,
  onChangeSearchEngine,
  onCloseSplit,
}: WebContentViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isDesktop || !containerRef.current) return;
    const node = containerRef.current;
    const sendBounds = () => {
      const rect = node.getBoundingClientRect();
      onSyncBounds({
        x: Math.round(rect.left),
        y: Math.round(rect.top),
        width: Math.round(rect.width),
        height: Math.round(rect.height),
      });
    };
    sendBounds();
    const observer = new ResizeObserver(sendBounds);
    observer.observe(node);
    window.addEventListener('resize', sendBounds);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', sendBounds);
    };
  }, [isDesktop, onSyncBounds]);

  const renderTabPane = (tab: TabMeta | null, isSecondary: boolean) => {
    const showNewTab = !tab || tab.isInternal;
    if (showNewTab) {
      return (
        <NewTabPage
          pinnedSites={pinnedSites}
          history={history}
          searchEngine={searchEngine}
          theme={theme}
          accentColor={accentColor}
          totalBlocked={totalBlocked}
          adblockEnabled={adblockEnabled}
          fingerprintProtection={fingerprintProtection}
          isPrivate={Boolean(tab?.isPrivate)}
          readingListCount={readingListCount}
          onNavigate={(raw) => onNavigate(raw, tab?.id)}
          onNewPrivateTab={onNewPrivateTab}
          onOpenReadingList={onOpenReadingList}
          onAddPin={onAddPin}
          onUpdatePin={onUpdatePin}
          onRemovePin={onRemovePin}
          onChangeSearchEngine={onChangeSearchEngine}
        />
      );
    }

    if (isDesktop && !isSecondary) {
      return (
        <div
          className="h-full w-full bg-[var(--diynosk-bg)]"
          aria-label={`Web content for ${tab.title}`}
        />
      );
    }

    const preview = getPreviewPageContent(tab.url);
    const darkReaderOn = isExtensionEffectActive(extensions, 'dark-reader');
    const cleanReaderHint = isExtensionEffectActive(extensions, 'clean-reader');
    const activeReaderTheme: ReaderTheme = readerMode
      ? readerPrefs.theme
      : darkReaderOn && theme === 'light'
        ? 'dark'
        : 'auto';
    const fontScale = `${Math.round(tab.zoomLevel * 100)}%`;

    return (
      <div
        className={`diynosk-scroll h-full w-full overflow-y-auto px-6 py-8 transition-colors ${READER_THEME_STYLES[activeReaderTheme]}`}
        style={{ fontSize: readerMode ? `${readerPrefs.fontSize}px` : fontScale }}
      >
        <div
          className={
            readerMode
              ? `mx-auto max-w-2xl leading-relaxed ${readerPrefs.font === 'serif' ? 'font-serif' : 'font-sans'}`
              : 'mx-auto max-w-3xl'
          }
        >
          {readerMode && (
            <div className="mb-6 flex flex-wrap items-center justify-between gap-2 border-b border-current/15 pb-3 font-sans text-xs">
              <div className="flex items-center gap-2 font-medium">
                <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Reader Mode</span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateReaderPrefs({
                      font: readerPrefs.font === 'serif' ? 'sans' : 'serif',
                    })
                  }
                  className="rounded px-2 py-1 hover:bg-current/10"
                >
                  {readerPrefs.font === 'serif' ? 'Serif' : 'Sans'}
                </button>
                <button
                  type="button"
                  aria-label="Decrease reader text size"
                  onClick={() =>
                    onUpdateReaderPrefs({
                      fontSize: Math.max(14, readerPrefs.fontSize - 1),
                    })
                  }
                  className="rounded px-2 py-1 hover:bg-current/10"
                >
                  A-
                </button>
                <button
                  type="button"
                  aria-label="Increase reader text size"
                  onClick={() =>
                    onUpdateReaderPrefs({
                      fontSize: Math.min(24, readerPrefs.fontSize + 1),
                    })
                  }
                  className="rounded px-2 py-1 hover:bg-current/10"
                >
                  A+
                </button>
                <select
                  aria-label="Reader color theme"
                  value={readerPrefs.theme}
                  onChange={(e) =>
                    onUpdateReaderPrefs({ theme: e.target.value as ReaderTheme })
                  }
                  className="rounded border border-current/20 bg-transparent px-2 py-0.5 text-xs focus:outline-none"
                >
                  <option value="auto" className="bg-[#202124] text-white">Auto</option>
                  <option value="dark" className="bg-[#202124] text-white">Dark</option>
                  <option value="sepia" className="bg-[#F4ECD8] text-[#3B3022]">Sepia</option>
                  <option value="light" className="bg-white text-[#1A1C20]">Light</option>
                </select>
                {onExportPage && (
                  <>
                    <button
                      type="button"
                      onClick={() => onExportPage('markdown')}
                      title="Export article as Markdown"
                      className="rounded border border-current/20 px-1.5 py-0.5 font-mono text-[10px] hover:bg-current/10"
                    >
                      MD
                    </button>
                    <button
                      type="button"
                      onClick={() => onExportPage('text')}
                      title="Export article as plain text"
                      className="rounded border border-current/20 px-1.5 py-0.5 font-mono text-[10px] hover:bg-current/10"
                    >
                      TXT
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={onExitReaderMode}
                  aria-label="Exit reader mode"
                  className="ml-1 rounded p-1 hover:bg-current/10"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}

          <div
            className={`flex flex-wrap items-center justify-between gap-3 border-b border-current/10 pb-3 text-xs ${READER_MUTED_STYLES[activeReaderTheme]}`}
          >
            <span className="font-mono-tabular truncate">{tab.url}</span>
            <div className="flex items-center gap-3 font-sans">
              {darkReaderOn && !readerMode && (
                <span className="text-[11px] font-medium" style={{ color: accentColor }}>
                  Dark Reader active
                </span>
              )}
              {cleanReaderHint && !readerMode && (
                <span className="inline-flex items-center gap-1 text-[11px]">
                  <BookOpen className="h-3 w-3" aria-hidden="true" />
                  Reader ready
                </span>
              )}
              {adblockEnabled && tab.blockedCount > 0 && (
                <span className="flex items-center gap-1.5 font-medium">
                  <Shield className="h-3.5 w-3.5" style={{ color: accentColor }} aria-hidden="true" />
                  {tab.blockedCount} blocked
                </span>
              )}
            </div>
          </div>

          <h1 className="mt-7 font-display text-3xl font-semibold tracking-tight">
            <HighlightText text={preview.title} query={findQuery} />
          </h1>
          <p
            className={`mt-2 max-w-2xl text-sm leading-relaxed ${READER_MUTED_STYLES[activeReaderTheme]}`}
          >
            <HighlightText text={preview.subtitle} query={findQuery} />
          </p>

          <div className={readerMode ? 'mt-7 space-y-6' : 'mt-7 grid grid-cols-1 gap-4'}>
            {preview.sections.map((section) => (
              <article
                key={section.heading}
                className={
                  readerMode
                    ? 'border-b border-current/10 pb-5 last:border-b-0'
                    : 'rounded-xl border border-[var(--diynosk-border)] bg-[var(--diynosk-surface)] p-5'
                }
              >
                <h2 className="text-base font-semibold">
                  <HighlightText text={section.heading} query={findQuery} />
                </h2>
                <p
                  className={`mt-2 leading-relaxed ${
                    readerMode ? '' : 'text-sm'
                  } ${READER_MUTED_STYLES[activeReaderTheme]}`}
                >
                  <HighlightText text={section.body} query={findQuery} />
                </p>
              </article>
            ))}
          </div>

          {!readerMode && (
            <div className="mt-7 flex flex-wrap gap-2">
              {preview.quickLinks.map((link) => (
                <button
                  key={link.url}
                  type="button"
                  onClick={() => onNavigate(link.url, tab.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--diynosk-border)] bg-[var(--diynosk-surface)] px-3.5 py-2 text-xs font-medium text-[var(--diynosk-text)] transition-colors hover:bg-[var(--diynosk-hover)]"
                >
                  {link.label}
                  <ArrowUpRight className="h-3.5 w-3.5 text-[var(--diynosk-muted)]" aria-hidden="true" />
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  };

  if (splitTab && splitTab.id !== activeTab?.id && !isDesktop) {
    return (
      <div
        ref={containerRef}
        className="relative grid flex-1 grid-cols-1 divide-y divide-[var(--diynosk-border)] overflow-hidden lg:grid-cols-2 lg:divide-x lg:divide-y-0"
      >
        <div className="relative min-h-0 overflow-hidden">{renderTabPane(activeTab, false)}</div>
        <div className="relative flex min-h-0 flex-col overflow-hidden">
          <div className="flex h-8 shrink-0 items-center justify-between border-b border-[var(--diynosk-border)] bg-[var(--diynosk-surface)] px-3 text-xs text-[var(--diynosk-muted)]">
            <span className="truncate font-medium text-[var(--diynosk-text)]">
              Split · {getDisplayHost(splitTab.url)}
            </span>
            <button
              type="button"
              onClick={onCloseSplit}
              aria-label="Close split pane"
              className="flex h-5 w-5 items-center justify-center rounded hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-hidden">{renderTabPane(splitTab, true)}</div>
        </div>
      </div>
    );
  }

  return (
    <div ref={containerRef} className="relative flex-1 overflow-hidden">
      {renderTabPane(activeTab, false)}
    </div>
  );
}
