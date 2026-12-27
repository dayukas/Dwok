import { useEffect, useState } from 'react';
import { Compass, EyeOff, Globe, Loader2, Moon } from 'lucide-react';
import { TabMeta } from '../../types/browser';

interface TabIconProps {
  tab: TabMeta;
  accentColor: string;
}

export function TabIcon({ tab, accentColor }: TabIconProps) {
  const [imgFailed, setImgFailed] = useState(false);

  // Reset error state whenever a tab navigates to a new favicon URL.
  useEffect(() => {
    setImgFailed(false);
  }, [tab.favicon]);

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

  if (tab.favicon && !imgFailed) {
    return (
      <img
        src={tab.favicon}
        alt=""
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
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
