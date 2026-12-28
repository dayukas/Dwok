import { useEffect, useMemo, useState } from 'react';
import { Compass, EyeOff, Globe, Loader2, Moon } from 'lucide-react';
import { TabMeta } from '../../types/browser';
import { getFaviconCandidates } from '../../utils/url';

interface TabIconProps {
  tab: TabMeta;
  accentColor: string;
}

export function TabIcon({ tab, accentColor }: TabIconProps) {
  const candidates = useMemo(() => {
    if (tab.isInternal) return [];
    const fallbacks = getFaviconCandidates(tab.url);
    if (tab.favicon && /^https?:\/\//i.test(tab.favicon)) {
      return [tab.favicon, ...fallbacks.filter((item) => item !== tab.favicon)];
    }
    return fallbacks;
  }, [tab.favicon, tab.isInternal, tab.url]);

  const candidateKey = candidates.join('|');
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    setIdx(0);
  }, [candidateKey]);

  if (tab.isLoading) {
    return (
      <Loader2
        className="h-3.5 w-3.5 shrink-0 animate-spin"
        style={{ color: accentColor }}
        aria-hidden="true"
      />
    );
  }

  if (tab.isSleeping) {
    return (
      <Moon
        className="h-3.5 w-3.5 shrink-0 text-[var(--diynosk-muted)] opacity-70"
        aria-hidden="true"
      />
    );
  }

  if (tab.isInternal) {
    if (tab.isPrivate) {
      return (
        <EyeOff
          className="h-3.5 w-3.5 shrink-0 text-[#A78BFA]"
          aria-hidden="true"
        />
      );
    }
    return (
      <Compass
        className="h-3.5 w-3.5 shrink-0 text-[var(--diynosk-muted)]"
        aria-hidden="true"
      />
    );
  }

  const activeSrc = idx < candidates.length ? candidates[idx] : null;
  if (activeSrc) {
    return (
      <img
        src={activeSrc}
        alt=""
        referrerPolicy="no-referrer"
        onError={() => setIdx((prev) => prev + 1)}
        className="h-3.5 w-3.5 shrink-0 rounded-[3px] object-contain"
      />
    );
  }

  if (tab.isPrivate) {
    return (
      <EyeOff
        className="h-3.5 w-3.5 shrink-0 text-[#A78BFA]"
        aria-hidden="true"
      />
    );
  }

  return (
    <Globe className="h-3.5 w-3.5 shrink-0 text-[var(--diynosk-muted)]" aria-hidden="true" />
  );
}
