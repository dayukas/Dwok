import { useEffect, useRef } from 'react';
import { ArrowUpRight, Shield } from 'lucide-react';
import { ContentBounds, PinnedSite, SearchEngineId, TabMeta } from '../../types/browser';
import { getPreviewPageContent } from '../../utils/browserState';
import { NewTabPage } from './NewTabPage';

interface WebContentViewProps {
  activeTab: TabMeta | null;
  isDesktop: boolean;
  pinnedSites: PinnedSite[];
  searchEngine: SearchEngineId;
  accentColor: string;
  totalBlocked: number;
  adblockEnabled: boolean;
  onSyncBounds: (bounds: ContentBounds) => void;
  onNavigate: (input: string) => void;
  onAddPin: (title: string, url: string, accent: string) => void;
  onRemovePin: (id: string) => void;
  onChangeAccent: (hex: string) => void;
}

export function WebContentView({
  activeTab,
  isDesktop,
  pinnedSites,
  searchEngine,
  accentColor,
  totalBlocked,
  adblockEnabled,
  onSyncBounds,
  onNavigate,
  onAddPin,
  onRemovePin,
  onChangeAccent,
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

  const showNewTab = !activeTab || activeTab.isInternal;

  if (showNewTab) {
    return (
      <div ref={containerRef} className="relative flex-1 overflow-hidden">
        <NewTabPage
          pinnedSites={pinnedSites}
          searchEngine={searchEngine}
          accentColor={accentColor}
          totalBlocked={totalBlocked}
          adblockEnabled={adblockEnabled}
          onNavigate={onNavigate}
          onAddPin={onAddPin}
          onRemovePin={onRemovePin}
          onChangeAccent={onChangeAccent}
        />
      </div>
    );
  }

  // On Windows Tauri desktop, the native WebView2 child sits cleanly over this container.
  if (isDesktop) {
    return (
      <div
        ref={containerRef}
        className="relative flex-1 bg-[var(--diynosk-bg)]"
        aria-label={`Web content for ${activeTab.title}`}
      />
    );
  }

  // Interactive preview card renderer when running outside Windows WebView2
  const preview = getPreviewPageContent(activeTab.url);

  return (
    <div
      ref={containerRef}
      className="diynosk-scroll relative flex-1 overflow-y-auto bg-[var(--diynosk-bg)] px-6 py-10"
    >
      <div className="mx-auto max-w-3xl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--diynosk-border)] pb-4 text-xs text-[#8E96A6]">
          <span className="font-mono-tabular">{activeTab.url}</span>
          {adblockEnabled && preview.trackersBlocked.length > 0 && (
            <span className="flex items-center gap-1.5 text-[#D5DAE3]">
              <Shield className="h-3.5 w-3.5" style={{ color: accentColor }} aria-hidden="true" />
              Blocked {preview.trackersBlocked.length} tracker
              {preview.trackersBlocked.length === 1 ? '' : 's'}
            </span>
          )}
        </div>

        <h1 className="mt-7 font-display text-3xl font-semibold tracking-tight text-white">
          {preview.title}
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#9BA3B4]">
          {preview.subtitle}
        </p>

        <div className="mt-8 grid grid-cols-1 gap-4">
          {preview.sections.map((section) => (
            <div
              key={section.heading}
              className="rounded-xl border border-[var(--diynosk-border)] bg-[var(--diynosk-surface)] p-5"
            >
              <h2 className="text-sm font-semibold text-[#ECEEF2]">
                {section.heading}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#9BA3B4]">
                {section.body}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-8 flex flex-wrap gap-2">
          {preview.quickLinks.map((link) => (
            <button
              key={link.url}
              type="button"
              onClick={() => onNavigate(link.url)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-3.5 py-2 text-xs font-medium text-[#ECEEF2] transition-colors hover:border-white/20 hover:bg-white/[0.08]"
            >
              {link.label}
              <ArrowUpRight className="h-3.5 w-3.5 text-[#8E96A6]" aria-hidden="true" />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
