import { useState } from 'react';
import { Compass, Globe, Loader2 } from 'lucide-react';
import { TabMeta } from '../../types/browser';

interface TabIconProps {
  tab: TabMeta;
  accentColor: string;
}

export function TabIcon({ tab, accentColor }: TabIconProps) {
  const [imgFailed, setImgFailed] = useState(false);

  if (tab.isLoading) {
    return (
      <Loader2
        className="h-3.5 w-3.5 shrink-0 animate-spin"
        style={{ color: accentColor }}
        aria-hidden="true"
      />
    );
  }

  if (tab.isInternal) {
    return (
      <Compass
        className="h-3.5 w-3.5 shrink-0 text-[#8E96A6]"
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

  return (
    <Globe className="h-3.5 w-3.5 shrink-0 text-[#8E96A6]" aria-hidden="true" />
  );
}
