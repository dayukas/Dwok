import { useId } from 'react';

interface DiynoskLogoProps {
  size?: number;
  accentColor?: string;
  className?: string;
}

/**
 * Crisp inline geometric brand mark for Diynosk Browser.
 * Renders the signature diagonal velvet gradient rounded-square tile with pure white shield glyph.
 */
export function DiynoskLogo({
  size = 18,
  accentColor = '#C81E45',
  className = '',
}: DiynoskLogoProps) {
  const gradId = useId();
  const isCrimson =
    accentColor.toLowerCase() === '#c81e45' || accentColor.toLowerCase() === '#b81d42';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="24" y2="24" gradientUnits="userSpaceOnUse">
          {isCrimson ? (
            <>
              <stop offset="0%" stopColor="#D1264D" />
              <stop offset="52%" stopColor="#8A1432" />
              <stop offset="100%" stopColor="#460C1C" />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor={accentColor} />
              <stop offset="100%" stopColor={accentColor} stopOpacity="0.62" />
            </>
          )}
        </linearGradient>
      </defs>
      <rect width="24" height="24" rx="6.5" fill={isCrimson ? `url(#${gradId})` : '#0B0B0F'} />
      {!isCrimson && <rect width="24" height="24" rx="6.5" fill={`url(#${gradId})`} />}
      <rect
        x="0.5"
        y="0.5"
        width="23"
        height="23"
        rx="6"
        stroke="white"
        strokeOpacity="0.16"
      />
      <path
        d="M12 5.25L17.75 8.15V12.2C17.75 15.58 15.29 18.2 12 19.1C8.71 18.2 6.25 15.58 6.25 12.2V8.15L12 5.25Z"
        stroke="white"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="12" r="2.2" fill="white" />
    </svg>
  );
}
