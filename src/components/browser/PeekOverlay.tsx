import { ArrowUpRight, Columns2, ExternalLink, Globe, Shield, X } from 'lucide-react';
import { getPreviewPageContent } from '../../utils/browserState';
import { getDisplayHost } from '../../utils/url';

interface PeekOverlayProps {
  url: string | null;
  isDesktop: boolean;
  accentColor: string;
  onClose: () => void;
  onOpenInTab: (url: string) => void;
  onOpenInSplit: (url: string) => void;
}

/**
 * Lightweight Arc/Zen-style "Peek" link preview overlay so users can inspect
 * links without cluttering their open tab bar.
 */
export function PeekOverlay({
  url,
  isDesktop,
  accentColor,
  onClose,
  onOpenInTab,
  onOpenInSplit,
}: PeekOverlayProps) {
  if (!url) return null;

  const host = getDisplayHost(url);
  const preview = getPreviewPageContent(url);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Peek preview: ${host}`}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm sm:p-8"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex h-[min(76vh,680px)] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[var(--diynosk-border)] bg-[var(--diynosk-bg)] text-[var(--diynosk-text)] shadow-2xl"
      >
        {/* Minimal Peek Chrome Bar */}
        <div className="flex h-11 shrink-0 items-center justify-between gap-3 border-b border-[var(--diynosk-border)] bg-[var(--diynosk-surface-elevated)] px-3.5">
          <div className="flex min-w-0 items-center gap-2">
            <Globe className="h-3.5 w-3.5 shrink-0 text-[var(--diynosk-muted)]" aria-hidden="true" />
            <span className="truncate text-xs font-semibold">{host}</span>
            <span className="hidden truncate font-mono text-[11px] text-[var(--diynosk-muted)] sm:inline">
              {url}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {!isDesktop && (
              <button
                type="button"
                onClick={() => {
                  onOpenInSplit(url);
                  onClose();
                }}
                title="Open in Split View"
                className="inline-flex h-7 items-center gap-1 rounded-lg border border-[var(--diynosk-border)] px-2.5 text-[11px] font-medium text-[var(--diynosk-muted)] transition-colors hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
              >
                <Columns2 className="h-3 w-3" aria-hidden="true" />
                <span className="hidden sm:inline">Split</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                onOpenInTab(url);
                onClose();
              }}
              className="inline-flex h-7 items-center gap-1 rounded-lg px-2.5 text-[11px] font-medium text-white transition-opacity hover:opacity-90"
              style={{ backgroundColor: accentColor }}
            >
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
              Open in tab
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close peek preview"
              title="Close (Esc)"
              className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--diynosk-muted)] transition-colors hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Peek Content Body */}
        <div className="diynosk-scroll min-h-0 flex-1 overflow-y-auto px-6 py-7">
          <div className="mx-auto max-w-2xl">
            <div className="flex items-center gap-2 text-[11px] text-[var(--diynosk-muted)]">
              <Shield className="h-3.5 w-3.5" style={{ color: accentColor }} aria-hidden="true" />
              <span>
                Peek overlay · {isDesktop ? 'Open in tab for live WebView2 rendering' : 'Quick preview'}
              </span>
            </div>

            <h2 className="mt-4 font-display text-2xl font-semibold tracking-tight">
              {preview.title}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[var(--diynosk-muted)]">
              {preview.subtitle}
            </p>

            <div className="mt-6 space-y-3">
              {preview.sections.map((section) => (
                <article
                  key={section.heading}
                  className="rounded-xl border border-[var(--diynosk-border)] bg-[var(--diynosk-surface)] p-4"
                >
                  <h3 className="text-sm font-semibold">{section.heading}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[var(--diynosk-muted)]">
                    {section.body}
                  </p>
                </article>
              ))}
            </div>

            <div className="mt-5 flex flex-wrap gap-2">
              {preview.quickLinks.map((link) => (
                <button
                  key={link.url}
                  type="button"
                  onClick={() => {
                    onOpenInTab(link.url);
                    onClose();
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--diynosk-border)] bg-[var(--diynosk-surface)] px-3 py-1.5 text-xs font-medium hover:bg-[var(--diynosk-hover)]"
                >
                  {link.label}
                  <ArrowUpRight className="h-3 w-3 text-[var(--diynosk-muted)]" aria-hidden="true" />
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
