import { Fragment, PointerEvent as ReactPointerEvent, useEffect, useRef, useState } from 'react';
import { ArrowLeftRight, ArrowUp, ArrowUpRight, BookOpen, Eye, Printer, Shield, X } from 'lucide-react';
import {
  AppearanceConfig,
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
import { estimateReadingMinutes, getPreviewPageContent } from '../../utils/browserState';
import { isExtensionEffectActive } from '../../utils/extensions';
import { getDisplayHost } from '../../utils/url';
import { NewTabPage } from './NewTabPage';
import { SelectMenu } from './SelectMenu';

interface WebContentViewProps {
  activeTab: TabMeta | null;
  splitTab: TabMeta | null;
  isDesktop: boolean;
  pinnedSites: PinnedSite[];
  history?: HistoryEntry[];
  searchEngine: SearchEngineId;
  theme: BrowserTheme;
  accentColor: string;
  appearance?: AppearanceConfig;
  totalBlocked: number;
  adblockEnabled: boolean;
  fingerprintProtection: FingerprintMode;
  readerMode: boolean;
  readerPrefs: ReaderPrefs;
  readingListCount: number;
  extensions?: BrowserExtensionItem[];
  findQuery: string;
  findMatchCase?: boolean;
  findWholeWord?: boolean;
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
  onOpenCustomize?: () => void;
  onPeekUrl?: (url: string) => void;
  onSwapSplit?: () => void;
  onCloseSplit: () => void;
  onPrintPage?: () => void;
  speedreaderExcludedHosts?: string[];
  onToggleSpeedreaderExcludedHost?: (host: string) => void;
}

function HighlightText({
  text,
  query,
  matchCase = false,
  wholeWord = false,
}: {
  text: string;
  query: string;
  matchCase?: boolean;
  wholeWord?: boolean;
}) {
  const q = query.trim();
  if (!q) return <>{text}</>;
  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = wholeWord ? `(\\b${escaped}\\b)` : `(${escaped})`;
  const flags = matchCase ? 'g' : 'gi';
  const matchCheck = new RegExp(`^${wholeWord ? `\\b${escaped}\\b` : escaped}$`, matchCase ? '' : 'i');
  const parts = text.split(new RegExp(pattern, flags));
  return (
    <>
      {parts.map((part, idx) =>
        matchCheck.test(part) ? (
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
  appearance,
  totalBlocked,
  adblockEnabled,
  fingerprintProtection,
  readerMode,
  readerPrefs,
  readingListCount,
  extensions = [],
  findQuery,
  findMatchCase = false,
  findWholeWord = false,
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
  onOpenCustomize,
  onPeekUrl,
  onSwapSplit,
  onCloseSplit,
  onPrintPage,
  speedreaderExcludedHosts = [],
  onToggleSpeedreaderExcludedHost,
}: WebContentViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const paneScrollRef = useRef<HTMLDivElement>(null);
  const [splitRatio, setSplitRatio] = useState(50);
  const [draggingSplit, setDraggingSplit] = useState(false);
  const [readerWide, setReaderWide] = useState(false);
  const [showScrollTop, setShowScrollTop] = useState(false);

  useEffect(() => {
    setShowScrollTop(false);
    paneScrollRef.current?.scrollTo({ top: 0 });
  }, [activeTab?.id, activeTab?.url]);

  const handleSplitPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    const container = containerRef.current;
    if (!container) return;
    setDraggingSplit(true);
    const updateFromClientX = (clientX: number) => {
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0) return;
      const pct = ((clientX - rect.left) / rect.width) * 100;
      setSplitRatio(Math.round(Math.max(25, Math.min(75, pct)) * 10) / 10);
    };
    const onMove = (moveEvent: PointerEvent) => updateFromClientX(moveEvent.clientX);
    const onUp = () => {
      setDraggingSplit(false);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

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
          appearance={appearance}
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
          onOpenCustomize={onOpenCustomize}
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

    const readerHost = getDisplayHost(tab.url).toLowerCase();
    const isSpeedreaderExcluded = speedreaderExcludedHosts.includes(readerHost);
    const bodyText = [
      preview.title,
      preview.subtitle,
      ...preview.sections.map((s) => `${s.heading} ${s.body}`),
    ].join(' ');
    const readMinutes = estimateReadingMinutes(bodyText);

    return (
      <div
        ref={!isSecondary ? paneScrollRef : undefined}
        onScroll={
          !isSecondary
            ? (e) => {
                setShowScrollTop(e.currentTarget.scrollTop > 200);
              }
            : undefined
        }
        className={`diynosk-scroll relative h-full w-full overflow-y-auto px-6 py-8 transition-colors ${READER_THEME_STYLES[activeReaderTheme]}`}
        style={{ fontSize: readerMode ? `${readerPrefs.fontSize}px` : fontScale }}
      >
        <div
          className={
            readerMode
              ? `mx-auto ${readerWide ? 'max-w-4xl' : 'max-w-2xl'} leading-relaxed ${readerPrefs.font === 'serif' ? 'font-serif' : 'font-sans'}`
              : 'mx-auto max-w-3xl'
          }
        >
          {readerMode && (
            <div className="mb-6 flex flex-wrap items-center justify-between gap-2 border-b border-current/15 pb-3 font-sans text-xs">
              <div className="flex items-center gap-2 font-medium">
                <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Reader Mode</span>
                <span className="font-mono-tabular text-[11px] font-normal opacity-60">
                  · {readMinutes} min read
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setReaderWide((prev) => !prev)}
                  title="Toggle reader line width"
                  className="rounded px-2 py-1 hover:bg-current/10"
                >
                  {readerWide ? 'Narrow' : 'Wide'}
                </button>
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
                <SelectMenu
                  compact
                  ariaLabel="Reader color theme"
                  value={readerPrefs.theme}
                  options={[
                    { value: 'auto', label: 'Auto' },
                    { value: 'dark', label: 'Dark' },
                    { value: 'sepia', label: 'Sepia' },
                    { value: 'light', label: 'Light' },
                  ]}
                  onChange={(next) =>
                    onUpdateReaderPrefs({ theme: next as ReaderTheme })
                  }
                  menuWidthClass="min-w-[120px]"
                />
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
                {onPrintPage && (
                  <button
                    type="button"
                    onClick={onPrintPage}
                    aria-label="Print article"
                    title="Print article (Ctrl+P)"
                    className="rounded p-1 hover:bg-current/10"
                  >
                    <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
                {onToggleSpeedreaderExcludedHost && readerHost && (
                  <button
                    type="button"
                    onClick={() => onToggleSpeedreaderExcludedHost(readerHost)}
                    title={
                      isSpeedreaderExcluded
                        ? 'Re-enable Speedreader on this site'
                        : 'Skip Speedreader auto-distill on this site'
                    }
                    className={`rounded px-2 py-1 text-[11px] hover:bg-current/10 ${
                      isSpeedreaderExcluded ? 'font-semibold underline' : 'opacity-75'
                    }`}
                  >
                    {isSpeedreaderExcluded ? 'Auto off' : 'Skip site'}
                  </button>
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
            <HighlightText text={preview.title} query={findQuery} matchCase={findMatchCase} wholeWord={findWholeWord} />
          </h1>
          <p
            className={`mt-2 max-w-2xl text-sm leading-relaxed ${READER_MUTED_STYLES[activeReaderTheme]}`}
          >
            <HighlightText text={preview.subtitle} query={findQuery} matchCase={findMatchCase} wholeWord={findWholeWord} />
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
                  <HighlightText text={section.heading} query={findQuery} matchCase={findMatchCase} wholeWord={findWholeWord} />
                </h2>
                <p
                  className={`mt-2 leading-relaxed ${
                    readerMode ? '' : 'text-sm'
                  } ${READER_MUTED_STYLES[activeReaderTheme]}`}
                >
                  <HighlightText text={section.body} query={findQuery} matchCase={findMatchCase} wholeWord={findWholeWord} />
                </p>
              </article>
            ))}
          </div>

          {!readerMode && (
            <div className="mt-7 flex flex-wrap gap-2">
              {preview.quickLinks.map((link) => (
                <div
                  key={link.url}
                  className="inline-flex items-center overflow-hidden rounded-lg border border-[var(--diynosk-border)] bg-[var(--diynosk-surface)]"
                >
                  <button
                    type="button"
                    onClick={(e) => {
                      if (e.altKey && onPeekUrl) {
                        onPeekUrl(link.url);
                      } else {
                        onNavigate(link.url, tab.id);
                      }
                    }}
                    title="Click to open · Alt+Click to Peek"
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[var(--diynosk-text)] transition-colors hover:bg-[var(--diynosk-hover)]"
                  >
                    {link.label}
                    <ArrowUpRight className="h-3.5 w-3.5 text-[var(--diynosk-muted)]" aria-hidden="true" />
                  </button>
                  {onPeekUrl && (
                    <button
                      type="button"
                      onClick={() => onPeekUrl(link.url)}
                      aria-label={`Peek ${link.label}`}
                      title={`Peek ${link.label} (Alt+Click)`}
                      className="flex h-full items-center border-l border-[var(--diynosk-border)] px-2 text-[var(--diynosk-muted)] transition-colors hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
                    >
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
        {!isSecondary && showScrollTop && (
          <button
            type="button"
            onClick={() => paneScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' })}
            aria-label="Back to top"
            title="Scroll back to top"
            className="fixed right-6 bottom-6 z-20 flex h-9 w-9 items-center justify-center rounded-full border border-[var(--diynosk-border)] bg-[var(--diynosk-surface-elevated)] text-[var(--diynosk-text)] shadow-lg transition-colors hover:bg-[var(--diynosk-hover)]"
          >
            <ArrowUp className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>
    );
  };

  if (splitTab && splitTab.id !== activeTab?.id && !isDesktop) {
    return (
      <div
        ref={containerRef}
        className={`relative flex flex-1 flex-col overflow-hidden lg:flex-row ${
          draggingSplit ? 'select-none cursor-col-resize' : ''
        }`}
      >
        <div
          className="relative min-h-0 flex-1 overflow-hidden lg:flex-none lg:basis-[var(--split-basis)]"
          style={{ ['--split-basis' as string]: `${splitRatio}%` }}
        >
          <div className="h-full w-full overflow-hidden">{renderTabPane(activeTab, false)}</div>
        </div>

        {/* Mobile / tablet horizontal separator */}
        <div className="h-px shrink-0 bg-[var(--diynosk-border)] lg:hidden" aria-hidden="true" />

        {/* Desktop draggable resize divider */}
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize split view"
          aria-valuenow={Math.round(splitRatio)}
          aria-valuemin={25}
          aria-valuemax={75}
          tabIndex={0}
          onPointerDown={handleSplitPointerDown}
          onDoubleClick={() => setSplitRatio(50)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowLeft') setSplitRatio((r) => Math.max(25, r - 2));
            if (e.key === 'ArrowRight') setSplitRatio((r) => Math.min(75, r + 2));
            if (e.key === 'Enter') setSplitRatio(50);
          }}
          title="Drag to resize · Double-click to reset 50/50"
          className="group relative hidden w-1.5 shrink-0 cursor-col-resize items-center justify-center bg-[var(--diynosk-border)]/70 transition-colors hover:bg-[var(--diynosk-accent)]/60 focus-visible:bg-[var(--diynosk-accent)] focus-visible:outline-none lg:flex"
          style={draggingSplit ? { backgroundColor: 'var(--diynosk-accent)' } : undefined}
        >
          <div
            className={`h-8 w-0.5 rounded-full transition-colors ${
              draggingSplit
                ? 'bg-white'
                : 'bg-[var(--diynosk-muted)]/50 group-hover:bg-white'
            }`}
          />
          {draggingSplit && (
            <div className="pointer-events-none absolute top-3 left-1/2 z-30 -translate-x-1/2 rounded-full border border-[var(--diynosk-border)] bg-[var(--diynosk-surface-elevated)] px-2 py-0.5 font-mono-tabular text-[10px] font-medium whitespace-nowrap text-[var(--diynosk-text)] shadow-lg">
              {Math.round(splitRatio)}% · {Math.round(100 - splitRatio)}%
            </div>
          )}
        </div>

        <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
          <div className="flex h-8 shrink-0 items-center justify-between gap-2 border-b border-[var(--diynosk-border)] bg-[var(--diynosk-surface)] px-3 text-xs text-[var(--diynosk-muted)]">
            <span className="truncate font-medium text-[var(--diynosk-text)]">
              Split · {getDisplayHost(splitTab.url)}
            </span>
            <div className="flex shrink-0 items-center gap-1">
              {onSwapSplit && (
                <button
                  type="button"
                  onClick={onSwapSplit}
                  aria-label="Swap split panes"
                  title="Swap panes"
                  className="flex h-5 w-5 items-center justify-center rounded transition-colors hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
                >
                  <ArrowLeftRight className="h-3 w-3" aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                onClick={onCloseSplit}
                aria-label="Close split pane"
                title="Close split pane"
                className="flex h-5 w-5 items-center justify-center rounded transition-colors hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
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
