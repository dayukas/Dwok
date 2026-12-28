import { useEffect, useMemo, useState } from 'react';
import { Globe } from 'lucide-react';
import { extractInitials, getFaviconCandidates } from '../../utils/url';

interface SiteFaviconProps {
  url: string;
  title?: string;
  preferredSrc?: string | null;
  size?: number;
  className?: string;
  fallback?: 'globe' | 'initials';
}

/**
 * Loads a site's real favicon using a resilient multi-source fallback chain:
 * preferred URL (if provided) -> Google S2 -> DuckDuckGo icon -> origin `/favicon.ico`.
 */
export function SiteFavicon({
  url,
  title = '',
  preferredSrc = null,
  size = 14,
  className = '',
  fallback = 'globe',
}: SiteFaviconProps) {
  const candidates = useMemo(() => {
    const list = getFaviconCandidates(url);
    if (preferredSrc && /^https?:\/\//i.test(preferredSrc)) {
      return [preferredSrc, ...list.filter((item) => item !== preferredSrc)];
    }
    return list;
  }, [url, preferredSrc]);

  const candidateKey = candidates.join('|');
  const [index, setIndex] = useState(0);

  useEffect(() => {
    setIndex(0);
  }, [candidateKey]);

  const activeSrc = index < candidates.length ? candidates[index] : null;

  if (!activeSrc) {
    if (fallback === 'initials') {
      return (
        <span
          className={`inline-flex shrink-0 items-center justify-center font-semibold text-[var(--diynosk-text)] ${className}`}
          style={{ width: size, height: size, fontSize: Math.max(9, Math.round(size * 0.48)) }}
          aria-hidden="true"
        >
          {extractInitials(title || url)}
        </span>
      );
    }
    return (
      <Globe
        className={`shrink-0 text-[var(--diynosk-muted)] ${className}`}
        style={{ width: size, height: size }}
        aria-hidden="true"
      />
    );
  }

  return (
    <img
      src={activeSrc}
      alt=""
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setIndex((prev) => prev + 1)}
      className={`shrink-0 rounded-[3px] object-contain ${className}`}
      style={{ width: size, height: size }}
    />
  );
}
