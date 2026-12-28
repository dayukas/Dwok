import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Copy, Download, QrCode, X } from 'lucide-react';
import { getCleanUrl, getDisplayHost } from '../../utils/url';

interface QrCodeModalProps {
  url: string | null;
  accentColor: string;
  onCopyText: (text: string, label: string) => void;
  onClose: () => void;
}

export function QrCodeModal({
  url,
  accentColor,
  onCopyText,
  onClose,
}: QrCodeModalProps) {
  const [dataUrl, setDataUrl] = useState<string>('');
  const [error, setError] = useState<string>('');

  const cleanUrl = url ? getCleanUrl(url) : '';
  const host = cleanUrl ? getDisplayHost(cleanUrl) : '';

  useEffect(() => {
    if (!url) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [url, onClose]);

  useEffect(() => {
    if (!cleanUrl) {
      setDataUrl('');
      setError('');
      return;
    }
    let cancelled = false;
    QRCode.toDataURL(cleanUrl, {
      errorCorrectionLevel: 'M',
      margin: 2,
      width: 280,
      color: {
        dark: '#09090d',
        light: '#ffffff',
      },
    })
      .then((result) => {
        if (!cancelled) {
          setDataUrl(result);
          setError('');
        }
      })
      .catch(() => {
        if (!cancelled) {
          setDataUrl('');
          setError('Could not generate a QR code for this URL.');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [cleanUrl]);

  if (!url) return null;

  const handleDownloadPng = () => {
    if (!dataUrl) return;
    const slug = (host || 'page').replace(/[^a-zA-Z0-9.-]/g, '_');
    const anchor = document.createElement('a');
    anchor.href = dataUrl;
    anchor.download = `dwok-qr-${slug}.png`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="QR code for this page"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xs rounded-2xl border border-[var(--diynosk-border)] bg-[var(--diynosk-surface-elevated)] p-5 text-[var(--diynosk-text)] shadow-2xl"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <QrCode className="h-4 w-4 text-[var(--diynosk-muted)]" aria-hidden="true" />
            <h2 className="text-sm font-semibold">Scan QR Code</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close QR code dialog"
            className="flex h-7 w-7 items-center justify-center rounded-md text-[var(--diynosk-muted)] hover:bg-[var(--diynosk-hover)] hover:text-[var(--diynosk-text)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <p className="mt-1 text-[11px] text-[var(--diynosk-muted)]">
          Generated offline on this device. Tracking parameters stripped automatically.
        </p>

        <div className="mt-4 flex flex-col items-center justify-center rounded-xl border border-[var(--diynosk-border)] bg-white p-4">
          {error ? (
            <p className="py-12 text-center text-xs text-rose-600">{error}</p>
          ) : dataUrl ? (
            <img
              src={dataUrl}
              alt={`QR code linking to ${cleanUrl}`}
              className="h-52 w-52 select-none"
            />
          ) : (
            <div className="h-52 w-52 animate-pulse rounded-lg bg-zinc-200" />
          )}
        </div>

        <div className="mt-3 truncate rounded-lg border border-[var(--diynosk-border)] bg-[var(--diynosk-omnibox)] px-3 py-2 font-mono text-[11px] text-[var(--diynosk-muted)]">
          {cleanUrl}
        </div>

        <div className="mt-4 flex items-center gap-2">
          <button
            type="button"
            onClick={() => onCopyText(cleanUrl, 'Copied clean link')}
            className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg border border-[var(--diynosk-border)] text-xs font-medium text-[var(--diynosk-text)] transition-colors hover:bg-[var(--diynosk-hover)]"
          >
            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            Copy link
          </button>
          <button
            type="button"
            disabled={!dataUrl}
            onClick={handleDownloadPng}
            className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-40"
            style={{ backgroundColor: accentColor }}
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Download
          </button>
        </div>
      </div>
    </div>
  );
}
