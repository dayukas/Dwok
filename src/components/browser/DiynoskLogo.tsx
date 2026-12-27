import { useId } from 'react';

interface DwokLogoProps {
  size?: number;
  accentColor?: string;
  className?: string;
}

/**
 * Original geometric brand mark for Dwok Browser — built in Diynosk's signature
 * matte obsidian-plum & blush-rose-to-crimson aesthetic (matching Vesper, Animds,
 * and Diynosk AI) while remaining unmistakably a browser emblem: a precision
 * compass-lens ring cleanly pierced by a faceted navigation needle.
 * Dynamically adapts to custom theme accent colors.
 */
export function DwokLogo({
  size = 18,
  accentColor = '#C81E45',
  className = '',
}: DwokLogoProps) {
  const uid = useId().replace(/:/g, '');
  const tileGradId = `dwok-tile-${uid}`;
  const auraGradId = `dwok-aura-${uid}`;
  const ringGradId = `dwok-ring-${uid}`;
  const northLightId = `dwok-nl-${uid}`;
  const northMidId = `dwok-nm-${uid}`;
  const southMidId = `dwok-sm-${uid}`;
  const southDeepId = `dwok-sd-${uid}`;
  const ringMaskId = `dwok-ring-mask-${uid}`;

  const normalized = accentColor.trim().toLowerCase();
  const isCrimson =
    normalized === '#c81e45' ||
    normalized === '#b81d42' ||
    normalized === '#e11d48';

  const rimColor = isCrimson ? '#FB7185' : accentColor;
  const pivotDotColor = isCrimson ? '#FFE4E8' : '#FFFFFF';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <defs>
        {/* Pure matte obsidian-plum squircle matching the Diynosk suite */}
        <linearGradient id={tileGradId} x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#120D10" />
          <stop offset="55%" stopColor="#0A0709" />
          <stop offset="100%" stopColor="#060406" />
        </linearGradient>

        {/* Subtle radial crimson core haze */}
        <radialGradient
          id={auraGradId}
          cx="0"
          cy="0"
          r="1"
          gradientUnits="userSpaceOnUse"
          gradientTransform="translate(32 32) scale(27)"
        >
          <stop offset="0%" stopColor={isCrimson ? '#E11D48' : accentColor} stopOpacity="0.16" />
          <stop offset="60%" stopColor={isCrimson ? '#881337' : accentColor} stopOpacity="0.04" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0" />
        </radialGradient>

        {/* Outer globe-lens ring gradient */}
        <linearGradient id={ringGradId} x1="14" y1="14" x2="50" y2="50" gradientUnits="userSpaceOnUse">
          {isCrimson ? (
            <>
              <stop offset="0%" stopColor="#FFE2E7" />
              <stop offset="48%" stopColor="#FB7185" />
              <stop offset="100%" stopColor="#BE123C" />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.92" />
              <stop offset="42%" stopColor={accentColor} />
              <stop offset="100%" stopColor={accentColor} stopOpacity="0.65" />
            </>
          )}
        </linearGradient>

        {/* Faceted compass needle gradients (4 clean watchmaker planes) */}
        <linearGradient id={northLightId} x1="32" y1="10" x2="26" y2="32" gradientUnits="userSpaceOnUse">
          {isCrimson ? (
            <>
              <stop offset="0%" stopColor="#FFF1F3" />
              <stop offset="100%" stopColor="#FDA4AF" />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="100%" stopColor={accentColor} stopOpacity="0.88" />
            </>
          )}
        </linearGradient>

        <linearGradient id={northMidId} x1="32" y1="10" x2="38" y2="32" gradientUnits="userSpaceOnUse">
          {isCrimson ? (
            <>
              <stop offset="0%" stopColor="#FDA4AF" />
              <stop offset="100%" stopColor="#F43F5E" />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.72" />
              <stop offset="100%" stopColor={accentColor} />
            </>
          )}
        </linearGradient>

        <linearGradient id={southMidId} x1="32" y1="32" x2="26" y2="52" gradientUnits="userSpaceOnUse">
          {isCrimson ? (
            <>
              <stop offset="0%" stopColor="#E11D48" />
              <stop offset="100%" stopColor="#9F1239" />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor={accentColor} stopOpacity="0.85" />
              <stop offset="100%" stopColor={accentColor} stopOpacity="0.52" />
            </>
          )}
        </linearGradient>

        <linearGradient id={southDeepId} x1="32" y1="32" x2="38" y2="52" gradientUnits="userSpaceOnUse">
          {isCrimson ? (
            <>
              <stop offset="0%" stopColor="#BE123C" />
              <stop offset="100%" stopColor="#6B0F2A" />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor={accentColor} stopOpacity="0.62" />
              <stop offset="100%" stopColor={accentColor} stopOpacity="0.32" />
            </>
          )}
        </linearGradient>

        {/* Exact laser-cut negative-space gap where the compass needle crosses the ring */}
        <mask id={ringMaskId} maskUnits="userSpaceOnUse">
          <rect width="64" height="64" fill="#FFFFFF" />
          <g transform="rotate(42 32 32)">
            <path
              d="M32 9.5L39.2 32L32 52.5L24.8 32L32 9.5Z"
              fill="#000000"
              stroke="#000000"
              strokeWidth="4.2"
              strokeLinejoin="round"
            />
          </g>
        </mask>
      </defs>

      {/* Matte obsidian squircle tile */}
      <rect x="0.8" y="0.8" width="62.4" height="62.4" rx="16.8" fill={`url(#${tileGradId})`} />
      <rect x="0.8" y="0.8" width="62.4" height="62.4" rx="16.8" fill={`url(#${auraGradId})`} />
      <rect
        x="1"
        y="1"
        width="62"
        height="62"
        rx="16.6"
        stroke={rimColor}
        strokeOpacity="0.16"
        strokeWidth="1.2"
      />

      {/* Quiet watchmaker degree ring & cardinal ticks */}
      <circle
        cx="32"
        cy="32"
        r="24.2"
        stroke={rimColor}
        strokeOpacity="0.15"
        strokeWidth="1"
      />
      <g stroke={isCrimson ? '#FDA4AF' : accentColor} strokeOpacity="0.34" strokeWidth="1.35" strokeLinecap="round">
        <line x1="32" y1="6.4" x2="32" y2="9.2" />
        <line x1="32" y1="54.8" x2="32" y2="57.6" />
        <line x1="6.4" y1="32" x2="9.2" y2="32" />
        <line x1="54.8" y1="32" x2="57.6" y2="32" />
      </g>

      {/* Sculpted outer globe-lens ring, cleanly split around the needle */}
      <circle
        cx="32"
        cy="32"
        r="17.2"
        mask={`url(#${ringMaskId})`}
        stroke={`url(#${ringGradId})`}
        strokeWidth="4.1"
      />

      {/* Precision 4-facet navigation needle aimed North-East */}
      <g transform="rotate(42 32 32)">
        <path d="M32 10.5L25.6 32H32V10.5Z" fill={`url(#${northLightId})`} />
        <path d="M32 10.5L38.4 32H32V10.5Z" fill={`url(#${northMidId})`} />
        <path d="M32 51.5L25.6 32H32V51.5Z" fill={`url(#${southMidId})`} />
        <path d="M32 51.5L38.4 32H32V51.5Z" fill={`url(#${southDeepId})`} />
      </g>

      {/* Clean obsidian pivot ring & luminous center core */}
      <circle cx="32" cy="32" r="4.1" fill="#0A0709" />
      <circle cx="32" cy="32" r="2" fill={pivotDotColor} />
    </svg>
  );
}

/** Backwards-compatible alias while internal identifiers remain unchanged. */
export const DiynoskLogo = DwokLogo;
