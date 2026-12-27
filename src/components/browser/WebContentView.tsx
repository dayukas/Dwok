import { Fragment, useEffect, useRef } from 'react';
import { ArrowUpRight, BookOpen, Shield, X } from 'lucide-react';
import {
  BrowserTheme,
  ContentBounds,
  FingerprintMode,
  PinnedSite,
  SearchEngineId,
  TabMeta,
} from '../../types/browser';
import { getPreviewPageContent } from '../../utils/browserState';
import { getDisplayHost } from '../../utils/url';
import { NewTabPage } from './NewTabPage';

interface WebContentViewProps {
  activeTab: TabMeta | null;
  splitTab: TabMeta | null;
  isDesktop: boolean;
  pinnedSites: PinnedSite[];
  searchEngine: SearchEngineId;
  theme: BrowserTheme;
  accentColor: string;
  totalBlocked: number;
  adblockEnabled: boolean;
  fingerprintProtection: FingerprintMode;
  readerMode: boolean;
  findQuery: string;
  onSyncBounds: (bounds: ContentBounds) => void;
  onNavigate: (input: string, targetTabId?: string) => void;
  onNewPrivateTab: () => void;
  onAddPin: (title: string, url: string, accent: string) => void;
  onRemovePin: (id: string) => void;
  onChangeSearchEngine: (engine: SearchEngineId) => void;
  onChangeTheme: (theme: BrowserTheme) => void;
  onChangeAccent: (hex: string) => void;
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

export function WebContentView({
  activeTab,
  splitTab,
  isDesktop,
  pinnedSites,
  searchEngine,
  theme,
  accentColor,
  totalBlocked,
  adblockEnabled,
  fingerprintProtection,
  readerMode,
  findQuery,
  onSyncBounds,
  onNavigate,
  onNewPrivateTab,
  onAddPin,
  onRemovePin,
  onChangeSearchEngine,
  onChangeTheme,
  onChangeAccent,
  onCloseSplit,
}: WebContentViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  // Sync exact logical bounding box to Tauri v2 child WebView2 instance on Windows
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
          searchEngine={searchEngine}
          theme={theme}
          accentColor={accentColor}
          totalBlocked={totalBlocked}
          adblockEnabled={adblockEnabled}
          fingerprintProtection={fingerprintProtection}
          isPrivate={Boolean(tab?.isPrivate)}
          onNavigate={(raw) => onNavigate(raw, tab?.id)}
          onNewPrivateTab={onNewPrivateTab}
          onAddPin={onAddPin}
          onRemovePin={onRemovePin}
          onChangeSearchEngine={onChangeSearchEngine}
          onChangeTheme={onChangeTheme}
          onChangeAccent={onChangeAccent}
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
    const fontScale = `${Math.round(tab.zoomLevel * 100)}%`;

    return (
      <div
        className="diynosk-scroll h-full w-full overflow-y-auto bg-[var(--diynosk-bg)] px-6 py-8 text-[var(--diynosk-text)]"
        style={{ fontSize: fontScale }}
      >
        <div className={readerMode ? 'mx-auto max-w-2xl font-serif leading-8' : 'mx-auto max-w-3xl'}>
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--diynosk-border)] pb-3 text-xs text-[var(--diynosk-muted)]">
            <span className="font-mono-tabular truncate">{tab.url}</span>
            <div className="flex items-center gap-3">
              {readerMode && (
                <span className="flex items-center gap-1 font-sans font-medium text-[var(--diynosk-text)]">
                  <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                  Reader Mode
                </span>
              )}
              {adblockEnabled && preview.trackersBlocked.length > 0 && (
                <span className="flex items-center gap-1.5 font-sans text-[var(--diynosk-text)]">
                  <Shield className="h-3.5 w-3.5" style={{ color: accentColor }} aria-hidden="true" />
                  Blocked {preview.trackersBlocked.length} tracker
                  {preview.trackersBlocked.length === 1 ? '' : 's'}
                </span>
              )}
            </div>
          </div>

          <h1 className="mt-7 font-display text-3xl font-semibold tracking-tight">
            <HighlightText text={preview.title} query={findQuery} />
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--diynosk-muted)]">
            <HighlightText text={preview.subtitle} query={findQuery} />
          </p>

          <div className="mt-7 grid grid-cols-1 gap-4">
            {preview.sections.map((section) => (
              <div
                key={section.heading}
                className={
                  readerMode
                    ? 'border-l-2 border-[var(--diynosk-border)] pl-4'
                    : 'rounded-xl border border-[var(--diynosk-border)] bg-[var(--diynosk-surface)] p-5'
                }
              >
                <h2 className="text-sm font-semibold">
                  <HighlightText text={section.heading} query={findQuery} />
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[var(--diynosk-muted)]">
                  <HighlightText text={section.body} query={findQuery} />
                </p>
              </div>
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
              Split pane · {getDisplayHost(splitTab.url)}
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
