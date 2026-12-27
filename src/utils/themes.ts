import {
  AppearanceConfig,
  AppearanceDensityId,
  AppearanceFontId,
  AppearanceOmniboxStyleId,
  AppearanceRadiusId,
  AppearanceTabShapeId,
  BrowserFontSize,
  BrowserTheme,
  CustomThemePreset,
  NtpAppearanceConfig,
  ThemePalette,
} from '../types/browser';

export const DEFAULT_NTP_APPEARANCE: NtpAppearanceConfig = {
  showClock: true,
  clock24h: false,
  clockFont: 'display',
  clockSize: 'medium',
  showDate: true,
  showBranding: true,
  showShortcuts: true,
  showTopStats: true,
  greeting: '',
  searchBarWidth: 'standard',
  backgroundMode: 'glow',
  backgroundColor: '#09090d',
  gradientFrom: '#1a0b12',
  gradientTo: '#09090d',
  gradientAngle: 145,
  imageUrl: '',
  imageDim: 45,
  imageBlur: 0,
};

export const NTP_GRADIENT_PRESETS = [
  { id: 'velvet', label: 'Velvet', from: '#2d0c19', to: '#09090d', angle: 145 },
  { id: 'indigo', label: 'Midnight', from: '#1e1b4b', to: '#09090d', angle: 150 },
  { id: 'nordic', label: 'Arctic', from: '#162c3a', to: '#0e141a', angle: 135 },
  { id: 'ember', label: 'Ember', from: '#36190d', to: '#0c0908', angle: 140 },
  { id: 'forest', label: 'Forest', from: '#0f281e', to: '#080e0c', angle: 155 },
  { id: 'steel', label: 'Steel', from: '#1e2229', to: '#0b0c10', angle: 160 },
];

export const CUSTOM_CSS_SNIPPETS = [
  {
    id: 'glass-bar',
    label: 'Glass toolbar',
    css: '.diynosk-toolbar-row { backdrop-filter: blur(18px) saturate(140%); }',
  },
  {
    id: 'glow-focus',
    label: 'Omnibox glow',
    css: '#diynosk-omnibox-form:focus-within { box-shadow: 0 0 0 2px color-mix(in srgb, var(--diynosk-accent) 28%, transparent); }',
  },
  {
    id: 'accent-tab',
    label: 'Accent top tab',
    css: '.diynosk-tab-item[data-active="true"]::before { content: ""; position: absolute; inset: 0 8px auto; height: 2px; border-radius: 99px; background: var(--diynosk-accent); }',
  },
  {
    id: 'no-bookmark-border',
    label: 'Clean bookmarks',
    css: 'nav[aria-label="Bookmarks bar"] { border-top-color: transparent !important; }',
  },
  {
    id: 'bold-tabs',
    label: 'Bold active tab',
    css: '.diynosk-tab-item[data-active="true"] { font-weight: 600; }',
  },
  {
    id: 'soft-ntp',
    label: 'Subtle clock',
    css: '#newtab-search { border-radius: 12px; }',
  },
];

export const BASE_THEME_PALETTES: Record<BrowserTheme, ThemePalette> = {
  'diynosk-crimson': {
    scheme: 'dark',
    frame: '#050507',
    toolbar: '#13131a',
    bg: '#09090d',
    surface: '#111117',
    surfaceElevated: '#181821',
    omnibox: '#0a0a0f',
    border: '#26222c',
    text: '#f3f3f7',
    muted: '#9893a3',
    accent: '#c81e45',
  },
  'chrome-dark': {
    scheme: 'dark',
    frame: '#14161a',
    toolbar: '#2b2e34',
    bg: '#1e2024',
    surface: '#26292e',
    surfaceElevated: '#31343a',
    omnibox: '#1b1d21',
    border: '#3a3e46',
    text: '#eceef1',
    muted: '#9aa0aa',
    accent: '#d9531e',
  },
  obsidian: {
    scheme: 'dark',
    frame: '#07080c',
    toolbar: '#161923',
    bg: '#0c0e14',
    surface: '#131620',
    surfaceElevated: '#1c202c',
    omnibox: '#0b0d12',
    border: '#242938',
    text: '#eef0f5',
    muted: '#8f98aa',
    accent: '#7c3aed',
  },
  'pure-black': {
    scheme: 'dark',
    frame: '#000000',
    toolbar: '#0b0b0f',
    bg: '#000000',
    surface: '#09090c',
    surfaceElevated: '#121218',
    omnibox: '#030305',
    border: '#201f26',
    text: '#f5f5f7',
    muted: '#8e8d98',
    accent: '#c81e45',
  },
  light: {
    scheme: 'light',
    frame: '#e3e5ea',
    toolbar: '#ffffff',
    bg: '#fbfbfc',
    surface: '#f2f3f6',
    surfaceElevated: '#ffffff',
    omnibox: '#f1f2f5',
    border: '#d8dbe2',
    text: '#14151a',
    muted: '#5b5f69',
    accent: '#b81d42',
  },
};

export const FAMOUS_SITE_THEMES: CustomThemePreset[] = [
  // Famous sites & apps
  {
    id: 'site-github-dark',
    name: 'GitHub Dark',
    tagline: 'Primer deep navy slate',
    category: 'site',
    palette: {
      scheme: 'dark',
      frame: '#010409',
      toolbar: '#0d1117',
      bg: '#0d1117',
      surface: '#161b22',
      surfaceElevated: '#1f242c',
      omnibox: '#010409',
      border: '#30363d',
      text: '#e6edf3',
      muted: '#8b949e',
      accent: '#2f81f7',
    },
  },
  {
    id: 'site-discord',
    name: 'Discord',
    tagline: 'Ash gray & blurple',
    category: 'site',
    palette: {
      scheme: 'dark',
      frame: '#1e1f22',
      toolbar: '#2b2d31',
      bg: '#313338',
      surface: '#2b2d31',
      surfaceElevated: '#383a40',
      omnibox: '#1e1f22',
      border: '#3f4147',
      text: '#f2f3f5',
      muted: '#949ba4',
      accent: '#5865f2',
    },
  },
  {
    id: 'site-spotify',
    name: 'Spotify',
    tagline: 'Matte black & electric green',
    category: 'site',
    palette: {
      scheme: 'dark',
      frame: '#000000',
      toolbar: '#121212',
      bg: '#121212',
      surface: '#181818',
      surfaceElevated: '#242424',
      omnibox: '#0a0a0a',
      border: '#2a2a2a',
      text: '#ffffff',
      muted: '#b3b3b3',
      accent: '#1db954',
    },
  },
  {
    id: 'site-linear',
    name: 'Linear',
    tagline: 'Ultra-dark indigo ink',
    category: 'site',
    palette: {
      scheme: 'dark',
      frame: '#050506',
      toolbar: '#0d0e11',
      bg: '#08090a',
      surface: '#121316',
      surfaceElevated: '#1a1b20',
      omnibox: '#0b0c0e',
      border: '#26272f',
      text: '#f7f8f8',
      muted: '#8a8f98',
      accent: '#5e6ad2',
    },
  },
  {
    id: 'site-notion-light',
    name: 'Notion Light',
    tagline: 'Warm paper & charcoal',
    category: 'site',
    palette: {
      scheme: 'light',
      frame: '#ebeae6',
      toolbar: '#f7f6f3',
      bg: '#ffffff',
      surface: '#f7f6f3',
      surfaceElevated: '#ffffff',
      omnibox: '#efeee9',
      border: '#e2e0da',
      text: '#37352f',
      muted: '#787774',
      accent: '#2383e2',
    },
  },
  {
    id: 'site-vercel',
    name: 'Vercel',
    tagline: 'Pure monochrome high contrast',
    category: 'site',
    palette: {
      scheme: 'dark',
      frame: '#000000',
      toolbar: '#0a0a0a',
      bg: '#000000',
      surface: '#0a0a0a',
      surfaceElevated: '#141414',
      omnibox: '#050505',
      border: '#242424',
      text: '#ededed',
      muted: '#888888',
      accent: '#ffffff',
    },
  },
  {
    id: 'site-x',
    name: 'X / Twitter',
    tagline: 'Lights out & sky blue',
    category: 'site',
    palette: {
      scheme: 'dark',
      frame: '#000000',
      toolbar: '#0b0c0e',
      bg: '#000000',
      surface: '#16181c',
      surfaceElevated: '#1d1f23',
      omnibox: '#202327',
      border: '#2f3336',
      text: '#e7e9ea',
      muted: '#71767b',
      accent: '#1d9bf0',
    },
  },
  {
    id: 'site-youtube',
    name: 'YouTube Dark',
    tagline: 'Cinema dark & crimson red',
    category: 'site',
    palette: {
      scheme: 'dark',
      frame: '#0f0f0f',
      toolbar: '#181818',
      bg: '#0f0f0f',
      surface: '#212121',
      surfaceElevated: '#282828',
      omnibox: '#121212',
      border: '#303030',
      text: '#f1f1f1',
      muted: '#aaaaaa',
      accent: '#ff0033',
    },
  },
  {
    id: 'site-arc',
    name: 'Arc Midnight',
    tagline: 'Twilight plum & coral',
    category: 'site',
    palette: {
      scheme: 'dark',
      frame: '#131126',
      toolbar: '#1c1936',
      bg: '#16132b',
      surface: '#1f1c3b',
      surfaceElevated: '#28244a',
      omnibox: '#120f24',
      border: '#342f5c',
      text: '#f4f2ff',
      muted: '#a49ec4',
      accent: '#ff7a90',
    },
  },
  {
    id: 'site-reddit',
    name: 'Reddit Dark',
    tagline: 'Deep teal slate & orange-red',
    category: 'site',
    palette: {
      scheme: 'dark',
      frame: '#081012',
      toolbar: '#0f1a1c',
      bg: '#0b1416',
      surface: '#132024',
      surfaceElevated: '#1a282d',
      omnibox: '#1a282d',
      border: '#25373d',
      text: '#eef2f3',
      muted: '#8ea0a6',
      accent: '#ff4500',
    },
  },

  // Classic editor & developer palettes
  {
    id: 'pal-dracula',
    name: 'Dracula',
    tagline: 'Vampire purple & soft pink',
    category: 'palette',
    palette: {
      scheme: 'dark',
      frame: '#1e1f29',
      toolbar: '#282a36',
      bg: '#282a36',
      surface: '#303341',
      surfaceElevated: '#383b4c',
      omnibox: '#21222c',
      border: '#44475a',
      text: '#f8f8f2',
      muted: '#a2abc9',
      accent: '#bd93f9',
    },
  },
  {
    id: 'pal-catppuccin',
    name: 'Catppuccin Mocha',
    tagline: 'Cozy pastel lavender night',
    category: 'palette',
    palette: {
      scheme: 'dark',
      frame: '#11111b',
      toolbar: '#181825',
      bg: '#1e1e2e',
      surface: '#181825',
      surfaceElevated: '#313244',
      omnibox: '#11111b',
      border: '#313244',
      text: '#cdd6f4',
      muted: '#a6adc8',
      accent: '#cba6f7',
    },
  },
  {
    id: 'pal-nord',
    name: 'Nord',
    tagline: 'Arctic blue-gray frost',
    category: 'palette',
    palette: {
      scheme: 'dark',
      frame: '#242933',
      toolbar: '#2e3440',
      bg: '#2e3440',
      surface: '#3b4252',
      surfaceElevated: '#434c5e',
      omnibox: '#242933',
      border: '#4c566a',
      text: '#eceff4',
      muted: '#b2bac9',
      accent: '#88c0d0',
    },
  },
  {
    id: 'pal-tokyo-night',
    name: 'Tokyo Night',
    tagline: 'Electric midnight blue',
    category: 'palette',
    palette: {
      scheme: 'dark',
      frame: '#13141c',
      toolbar: '#16161e',
      bg: '#1a1b26',
      surface: '#1f2335',
      surfaceElevated: '#292e42',
      omnibox: '#13141c',
      border: '#343b58',
      text: '#c0caf5',
      muted: '#8f98c4',
      accent: '#7aa2f7',
    },
  },
  {
    id: 'pal-gruvbox',
    name: 'Gruvbox Dark',
    tagline: 'Retro warm espresso & amber',
    category: 'palette',
    palette: {
      scheme: 'dark',
      frame: '#1d2021',
      toolbar: '#282828',
      bg: '#282828',
      surface: '#32302f',
      surfaceElevated: '#3c3836',
      omnibox: '#1d2021',
      border: '#504945',
      text: '#ebdbb2',
      muted: '#bdae93',
      accent: '#fe8019',
    },
  },
  {
    id: 'pal-rose-pine',
    name: 'Rosé Pine',
    tagline: 'Muted dusk & blush rose',
    category: 'palette',
    palette: {
      scheme: 'dark',
      frame: '#14121d',
      toolbar: '#191724',
      bg: '#191724',
      surface: '#1f1d2e',
      surfaceElevated: '#26233a',
      omnibox: '#14121d',
      border: '#403d52',
      text: '#e0def4',
      muted: '#908caa',
      accent: '#ebbcba',
    },
  },
  {
    id: 'site-twitch',
    name: 'Twitch',
    tagline: 'Charcoal & neon violet',
    category: 'site',
    palette: {
      scheme: 'dark',
      frame: '#0e0e10',
      toolbar: '#18181b',
      bg: '#0e0e10',
      surface: '#18181b',
      surfaceElevated: '#1f1f23',
      omnibox: '#0e0e10',
      border: '#2f2f35',
      text: '#efeff1',
      muted: '#adadb8',
      accent: '#9146ff',
    },
  },
  {
    id: 'site-figma',
    name: 'Figma',
    tagline: 'Studio dark & canvas blue',
    category: 'site',
    palette: {
      scheme: 'dark',
      frame: '#1e1e1e',
      toolbar: '#2c2c2c',
      bg: '#1e1e1e',
      surface: '#2c2c2c',
      surfaceElevated: '#383838',
      omnibox: '#1e1e1e',
      border: '#444444',
      text: '#ffffff',
      muted: '#b3b3b3',
      accent: '#0d99ff',
    },
  },
  {
    id: 'site-vscode',
    name: 'VS Code',
    tagline: 'Modern dark editor chrome',
    category: 'site',
    palette: {
      scheme: 'dark',
      frame: '#181818',
      toolbar: '#1f1f1f',
      bg: '#1e1e1e',
      surface: '#252526',
      surfaceElevated: '#2d2d30',
      omnibox: '#141414',
      border: '#333333',
      text: '#d4d4d4',
      muted: '#9d9d9d',
      accent: '#0078d4',
    },
  },
  {
    id: 'pal-solarized',
    name: 'Solarized Dark',
    tagline: 'Deep ocean teal classic',
    category: 'palette',
    palette: {
      scheme: 'dark',
      frame: '#00212b',
      toolbar: '#073642',
      bg: '#002b36',
      surface: '#073642',
      surfaceElevated: '#0b4250',
      omnibox: '#00212b',
      border: '#194f5c',
      text: '#eee8d5',
      muted: '#93a1a1',
      accent: '#268bd2',
    },
  },
  {
    id: 'pal-everforest',
    name: 'Everforest',
    tagline: 'Warm sage & soft moss',
    category: 'palette',
    palette: {
      scheme: 'dark',
      frame: '#232a2e',
      toolbar: '#2d353b',
      bg: '#2d353b',
      surface: '#343f44',
      surfaceElevated: '#3d484d',
      omnibox: '#232a2e',
      border: '#475258',
      text: '#d3c6aa',
      muted: '#9da9a0',
      accent: '#a7c080',
    },
  },
  {
    id: 'pal-monokai',
    name: 'Monokai Pro',
    tagline: 'Espresso gray & warm gold',
    category: 'palette',
    palette: {
      scheme: 'dark',
      frame: '#221f22',
      toolbar: '#2d2a2e',
      bg: '#2d2a2e',
      surface: '#363337',
      surfaceElevated: '#403e41',
      omnibox: '#221f22',
      border: '#524f54',
      text: '#fcfcfa',
      muted: '#a39fa4',
      accent: '#ffd866',
    },
  },
];

export const PALETTE_FIELD_META: Array<{
  key: keyof Omit<ThemePalette, 'scheme'>;
  label: string;
  hint: string;
}> = [
  { key: 'frame', label: 'Window Frame', hint: 'Top tab strip & title bar' },
  { key: 'toolbar', label: 'Toolbar', hint: 'Navigation bar & active tab' },
  { key: 'bg', label: 'Page Canvas', hint: 'New Tab & main background' },
  { key: 'surface', label: 'Panels & Cards', hint: 'Sidebar & settings sections' },
  { key: 'surfaceElevated', label: 'Popovers & Menus', hint: 'Dropdowns, dialogs & overlays' },
  { key: 'omnibox', label: 'Address Bar', hint: 'URL bar & input backgrounds' },
  { key: 'border', label: 'Borders', hint: 'Hairlines & dividers' },
  { key: 'text', label: 'Primary Text', hint: 'Headings & body copy' },
  { key: 'muted', label: 'Muted Text', hint: 'Labels, hints & secondary icons' },
  { key: 'accent', label: 'Accent Color', hint: 'Highlights, active rings & buttons' },
];

export const APPEARANCE_FONTS: Array<{
  id: AppearanceFontId;
  label: string;
  preview: string;
  cssValue: string;
}> = [
  {
    id: 'sans',
    label: 'DM Sans',
    preview: 'Geometric',
    cssValue: '"DM Sans", ui-sans-serif, system-ui, sans-serif',
  },
  {
    id: 'system',
    label: 'System',
    preview: 'Native OS',
    cssValue: 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif',
  },
  {
    id: 'display',
    label: 'Display',
    preview: 'Bricolage',
    cssValue: '"Bricolage Grotesque", ui-sans-serif, system-ui, sans-serif',
  },
  {
    id: 'serif',
    label: 'Serif',
    preview: 'Editorial',
    cssValue: 'Georgia, Cambria, "Times New Roman", serif',
  },
  {
    id: 'mono',
    label: 'Mono',
    preview: 'JetBrains',
    cssValue: '"JetBrains Mono", ui-monospace, SFMono-Regular, monospace',
  },
];

export const TAB_WIDTH_OPTIONS = [
  { id: 'compact' as const, label: 'Compact' },
  { id: 'standard' as const, label: 'Standard' },
  { id: 'wide' as const, label: 'Wide' },
  { id: 'fill' as const, label: 'Fill' },
];

export const BORDER_WEIGHT_OPTIONS = [
  { id: 'none' as const, label: 'None' },
  { id: 'subtle' as const, label: 'Subtle' },
  { id: 'standard' as const, label: 'Standard' },
  { id: 'crisp' as const, label: 'Crisp' },
];

export const LETTER_SPACING_OPTIONS = [
  { id: 'tight' as const, label: 'Tight' },
  { id: 'normal' as const, label: 'Normal' },
  { id: 'relaxed' as const, label: 'Relaxed' },
];

export const RADIUS_OPTIONS: Array<{
  id: AppearanceRadiusId;
  label: string;
  px: string;
}> = [
  { id: 'sharp', label: 'Sharp', px: '0px' },
  { id: 'compact', label: 'Compact', px: '4px' },
  { id: 'default', label: 'Default', px: '8px' },
  { id: 'rounded', label: 'Rounded', px: '14px' },
  { id: 'pill', label: 'Soft', px: '20px' },
];

export const DENSITY_OPTIONS: Array<{ id: AppearanceDensityId; label: string }> = [
  { id: 'compact', label: 'Compact' },
  { id: 'comfortable', label: 'Comfortable' },
  { id: 'spacious', label: 'Spacious' },
];

export const TAB_SHAPE_OPTIONS: Array<{ id: AppearanceTabShapeId; label: string }> = [
  { id: 'rounded', label: 'Rounded' },
  { id: 'classic', label: 'Classic' },
  { id: 'flat', label: 'Flat' },
];

export const OMNIBOX_STYLE_OPTIONS: Array<{ id: AppearanceOmniboxStyleId; label: string }> = [
  { id: 'pill', label: 'Pill' },
  { id: 'rounded', label: 'Rounded' },
  { id: 'flat', label: 'Flat' },
  { id: 'underline', label: 'Underline' },
];

const HEX_COLOR_RE = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;

export function normalizeHexColor(value: string, fallback = '#000000'): string {
  const trimmed = value.trim();
  if (!HEX_COLOR_RE.test(trimmed)) return fallback;
  if (trimmed.length === 4) {
    const [, r, g, b] = trimmed;
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
  }
  return trimmed.toLowerCase();
}

function hexToRgb(hex: string): [number, number, number] {
  const norm = normalizeHexColor(hex, '#000000');
  return [
    parseInt(norm.slice(1, 3), 16),
    parseInt(norm.slice(3, 5), 16),
    parseInt(norm.slice(5, 7), 16),
  ];
}

export function computeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function isLightHex(hex: string): boolean {
  return computeLuminance(hex) > 0.45;
}

export function computeContrastRatio(a: string, b: string): number {
  const l1 = computeLuminance(a);
  const l2 = computeLuminance(b);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

export function deriveSmartHover(bgHex: string): string {
  return isLightHex(bgHex) ? 'rgba(20, 21, 26, 0.07)' : 'rgba(255, 255, 255, 0.08)';
}

function shiftHex(hex: string, amount: number): string {
  const [r, g, b] = hexToRgb(hex).map((v) =>
    Math.max(0, Math.min(255, Math.round(v + amount)))
  );
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b
    .toString(16)
    .padStart(2, '0')}`;
}

export function sanitizeImageUrl(url: string | undefined): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (/^https?:\/\//i.test(trimmed) || /^data:image\/(png|jpe?g|webp|gif|svg\+xml);base64,/i.test(trimmed)) {
    return trimmed;
  }
  return '';
}

export function resolveEffectivePalette(
  theme: BrowserTheme,
  accentColor: string,
  appearance?: AppearanceConfig
): ThemePalette {
  const base = BASE_THEME_PALETTES[theme] ?? BASE_THEME_PALETTES['diynosk-crimson'];
  const custom = appearance?.customPalette;
  const mergedBg = custom?.bg ? normalizeHexColor(custom.bg, base.bg) : base.bg;
  const scheme: 'dark' | 'light' = custom?.scheme
    ? custom.scheme
    : custom?.bg
      ? isLightHex(mergedBg)
        ? 'light'
        : 'dark'
      : base.scheme;

  return {
    scheme,
    frame: custom?.frame ? normalizeHexColor(custom.frame, base.frame) : base.frame,
    toolbar: custom?.toolbar ? normalizeHexColor(custom.toolbar, base.toolbar) : base.toolbar,
    bg: mergedBg,
    surface: custom?.surface ? normalizeHexColor(custom.surface, base.surface) : base.surface,
    surfaceElevated: custom?.surfaceElevated
      ? normalizeHexColor(custom.surfaceElevated, base.surfaceElevated)
      : base.surfaceElevated,
    omnibox: custom?.omnibox ? normalizeHexColor(custom.omnibox, base.omnibox) : base.omnibox,
    border: custom?.border ? normalizeHexColor(custom.border, base.border) : base.border,
    text: custom?.text ? normalizeHexColor(custom.text, base.text) : base.text,
    muted: custom?.muted ? normalizeHexColor(custom.muted, base.muted) : base.muted,
    accent: normalizeHexColor(custom?.accent ?? accentColor, base.accent),
  };
}

export function getNtpAppearance(appearance?: AppearanceConfig): NtpAppearanceConfig {
  return {
    ...DEFAULT_NTP_APPEARANCE,
    ...(appearance?.ntp ?? {}),
  };
}

const FONT_SIZE_PRESET_PX: Record<BrowserFontSize, number> = {
  small: 14.5,
  medium: 16,
  large: 17.5,
  'x-large': 19,
};

export function applyAppearanceToDocument(
  theme: BrowserTheme,
  accentColor: string,
  fontSizePreset: BrowserFontSize = 'medium',
  reduceMotion = false,
  appearance?: AppearanceConfig
): void {
  const root = document.documentElement;
  const palette = resolveEffectivePalette(theme, accentColor, appearance);
  const hasCustomPalette =
    Boolean(appearance?.customPalette) &&
    Object.keys(appearance?.customPalette ?? {}).length > 0;

  root.dataset.theme = theme;
  root.dataset.reduceMotion = reduceMotion ? 'true' : 'false';
  root.dataset.fontSize = fontSizePreset;
  root.dataset.fontUi = appearance?.fontFamily ?? 'sans';
  root.dataset.radius = appearance?.radiusScale ?? 'default';
  root.dataset.density = appearance?.toolbarDensity ?? 'comfortable';
  root.dataset.tabShape = appearance?.tabShape ?? 'rounded';
  root.dataset.tabWidth = appearance?.tabWidth ?? 'standard';
  root.dataset.borderWeight = appearance?.borderWeight ?? 'standard';
  root.dataset.letterSpacing = appearance?.letterSpacing ?? 'normal';
  root.dataset.glass = appearance?.glassMode ? 'true' : 'false';
  root.dataset.omniboxStyle = appearance?.omniboxStyle ?? 'pill';
  root.classList.toggle('dark', palette.scheme === 'dark');

  const style = root.style;
  style.colorScheme = palette.scheme;
  style.setProperty('--diynosk-accent', palette.accent);
  style.setProperty('--diynosk-accent-soft', shiftHex(palette.accent, -26));
  style.setProperty(
    '--diynosk-accent-gradient',
    `linear-gradient(135deg, ${shiftHex(palette.accent, 14)} 0%, ${shiftHex(palette.accent, -28)} 100%)`
  );
  style.setProperty(
    '--diynosk-sidebar-w',
    `${Math.max(190, Math.min(300, appearance?.sidebarWidth ?? 232))}px`
  );

  if (hasCustomPalette) {
    style.setProperty('--diynosk-frame', palette.frame);
    style.setProperty('--diynosk-toolbar', palette.toolbar);
    style.setProperty('--diynosk-bg', palette.bg);
    style.setProperty('--diynosk-surface', palette.surface);
    style.setProperty('--diynosk-surface-elevated', palette.surfaceElevated);
    style.setProperty('--diynosk-omnibox', palette.omnibox);
    style.setProperty('--diynosk-border', palette.border);
    style.setProperty('--diynosk-text', palette.text);
    style.setProperty('--diynosk-muted', palette.muted);
    style.setProperty('--diynosk-hover', deriveSmartHover(palette.bg));
  } else {
    for (const prop of [
      '--diynosk-frame',
      '--diynosk-toolbar',
      '--diynosk-bg',
      '--diynosk-surface',
      '--diynosk-surface-elevated',
      '--diynosk-omnibox',
      '--diynosk-border',
      '--diynosk-text',
      '--diynosk-muted',
      '--diynosk-hover',
    ]) {
      style.removeProperty(prop);
    }
  }

  // Apply UI font
  const fontMeta = APPEARANCE_FONTS.find((f) => f.id === (appearance?.fontFamily ?? 'sans'));
  if (fontMeta) {
    style.setProperty('--diynosk-font-ui', fontMeta.cssValue);
  }

  // Apply UI scale (combines with fontSizePreset only if user adjusted uiScale)
  if (typeof appearance?.uiScale === 'number' && appearance.uiScale !== 100) {
    const clamped = Math.max(85, Math.min(125, appearance.uiScale));
    style.fontSize = `${((FONT_SIZE_PRESET_PX[fontSizePreset] ?? 16) * clamped) / 100}px`;
  } else {
    style.fontSize = '';
  }

  // Inject custom CSS safely inside dedicated <style> element
  const cssId = 'diynosk-custom-css';
  const customCss = (appearance?.customCss ?? '').trim();
  let tag = document.getElementById(cssId) as HTMLStyleElement | null;
  if (customCss) {
    if (!tag) {
      tag = document.createElement('style');
      tag.id = cssId;
      document.head.appendChild(tag);
    }
    tag.textContent = customCss;
  } else if (tag) {
    tag.remove();
  }
}

export function buildExportThemeJson(
  name: string,
  palette: ThemePalette,
  appearance?: AppearanceConfig
): string {
  const payload: CustomThemePreset = {
    id: `user-${Date.now()}`,
    name: name.trim() || 'My Dwok Theme',
    tagline: 'Custom exported theme',
    category: 'user',
    palette,
    fontFamily: appearance?.fontFamily ?? 'sans',
    radiusScale: appearance?.radiusScale ?? 'default',
    omniboxStyle: appearance?.omniboxStyle ?? 'pill',
    tabShape: appearance?.tabShape ?? 'rounded',
  };
  return JSON.stringify(payload, null, 2);
}

export function parseImportedThemeJson(
  raw: string
): { preset: CustomThemePreset | null; error: string | null } {
  try {
    const parsed = JSON.parse(raw) as Partial<CustomThemePreset>;
    if (!parsed || typeof parsed !== 'object' || !parsed.palette || typeof parsed.palette !== 'object') {
      return { preset: null, error: 'Theme JSON must include a palette object.' };
    }
    const base = BASE_THEME_PALETTES['diynosk-crimson'];
    const p = parsed.palette as Partial<ThemePalette>;
    const bg = p.bg ? normalizeHexColor(p.bg, base.bg) : base.bg;
    const palette: ThemePalette = {
      scheme: p.scheme === 'light' || p.scheme === 'dark' ? p.scheme : isLightHex(bg) ? 'light' : 'dark',
      frame: p.frame ? normalizeHexColor(p.frame, base.frame) : base.frame,
      toolbar: p.toolbar ? normalizeHexColor(p.toolbar, base.toolbar) : base.toolbar,
      bg,
      surface: p.surface ? normalizeHexColor(p.surface, base.surface) : base.surface,
      surfaceElevated: p.surfaceElevated
        ? normalizeHexColor(p.surfaceElevated, base.surfaceElevated)
        : base.surfaceElevated,
      omnibox: p.omnibox ? normalizeHexColor(p.omnibox, base.omnibox) : base.omnibox,
      border: p.border ? normalizeHexColor(p.border, base.border) : base.border,
      text: p.text ? normalizeHexColor(p.text, base.text) : base.text,
      muted: p.muted ? normalizeHexColor(p.muted, base.muted) : base.muted,
      accent: p.accent ? normalizeHexColor(p.accent, base.accent) : base.accent,
    };
    const preset: CustomThemePreset = {
      id: `user-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: typeof parsed.name === 'string' && parsed.name.trim() ? parsed.name.trim().slice(0, 40) : 'Imported Theme',
      tagline: typeof parsed.tagline === 'string' && parsed.tagline.trim() ? parsed.tagline.trim().slice(0, 60) : 'Custom theme',
      category: 'user',
      palette,
      fontFamily: parsed.fontFamily,
      radiusScale: parsed.radiusScale,
      omniboxStyle: parsed.omniboxStyle,
      tabShape: parsed.tabShape,
    };
    return { preset, error: null };
  } catch {
    return { preset: null, error: 'Invalid JSON file. Please select a valid Dwok theme JSON.' };
  }
}

function hexToHsl(hex: string): [number, number, number] {
  const [rRaw, gRaw, bRaw] = hexToRgb(hex);
  const r = rRaw / 255;
  const g = gRaw / 255;
  const b = bRaw / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      default:
        h = (r - g) / d + 4;
        break;
    }
    h *= 60;
  }
  return [h, s * 100, l * 100];
}

function hslToHex(h: number, s: number, l: number): string {
  const hue = ((h % 360) + 360) % 360;
  const sat = Math.max(0, Math.min(100, s)) / 100;
  const lig = Math.max(0, Math.min(100, l)) / 100;
  const c = (1 - Math.abs(2 * lig - 1)) * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = lig - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  if (hue < 60) [r, g, b] = [c, x, 0];
  else if (hue < 120) [r, g, b] = [x, c, 0];
  else if (hue < 180) [r, g, b] = [0, c, x];
  else if (hue < 240) [r, g, b] = [0, x, c];
  else if (hue < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  const toHex = (v: number) =>
    Math.round((v + m) * 255)
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

/** Generate a cohesive 10-token palette tinted subtly by the given accent hue. */
export function generateHarmoniousPalette(
  accentHex: string,
  scheme: 'dark' | 'light'
): ThemePalette {
  const normAccent = normalizeHexColor(accentHex, '#c81e45');
  const [h] = hexToHsl(normAccent);
  if (scheme === 'light') {
    return {
      scheme: 'light',
      frame: hslToHex(h, 12, 91),
      toolbar: hslToHex(h, 10, 99),
      bg: hslToHex(h, 10, 97),
      surface: hslToHex(h, 10, 95),
      surfaceElevated: '#ffffff',
      omnibox: hslToHex(h, 12, 93),
      border: hslToHex(h, 11, 84),
      text: hslToHex(h, 14, 11),
      muted: hslToHex(h, 9, 41),
      accent: normAccent,
    };
  }
  return {
    scheme: 'dark',
    frame: hslToHex(h, 16, 4),
    toolbar: hslToHex(h, 14, 9),
    bg: hslToHex(h, 15, 6),
    surface: hslToHex(h, 14, 9),
    surfaceElevated: hslToHex(h, 13, 13),
    omnibox: hslToHex(h, 16, 5),
    border: hslToHex(h, 13, 18),
    text: hslToHex(h, 12, 95),
    muted: hslToHex(h, 10, 62),
    accent: normAccent,
  };
}

/** Generate a tasteful random dark or light palette. */
export function generateRandomPalette(scheme: 'dark' | 'light'): ThemePalette {
  const hue = Math.floor(Math.random() * 360);
  const sat = scheme === 'dark' ? 68 + Math.floor(Math.random() * 20) : 65 + Math.floor(Math.random() * 20);
  const lig = scheme === 'dark' ? 60 + Math.floor(Math.random() * 10) : 42 + Math.floor(Math.random() * 8);
  return generateHarmoniousPalette(hslToHex(hue, sat, lig), scheme);
}

/** Nudge text and accent luminance until both clear WCAG AA (4.5:1) against the canvas. */
export function fixPaletteContrast(palette: ThemePalette): ThemePalette {
  let text = palette.text;
  let accent = palette.accent;
  const isDark = palette.scheme === 'dark';

  if (computeContrastRatio(text, palette.bg) < 4.5) {
    text = isDark ? '#f4f4f8' : '#121318';
  }
  if (computeContrastRatio(accent, palette.bg) < 4.5) {
    const [h, s, l] = hexToHsl(accent);
    let nextL = l;
    for (let i = 0; i < 14; i++) {
      nextL = isDark ? Math.min(82, nextL + 4) : Math.max(24, nextL - 4);
      const candidate = hslToHex(h, Math.max(55, s), nextL);
      if (computeContrastRatio(candidate, palette.bg) >= 4.5) {
        accent = candidate;
        break;
      }
      accent = candidate;
    }
  }
  return { ...palette, text, accent };
}

export function paletteToCssString(palette: ThemePalette): string {
  return [
    ':root {',
    `  --diynosk-frame: ${palette.frame};`,
    `  --diynosk-toolbar: ${palette.toolbar};`,
    `  --diynosk-bg: ${palette.bg};`,
    `  --diynosk-surface: ${palette.surface};`,
    `  --diynosk-surface-elevated: ${palette.surfaceElevated};`,
    `  --diynosk-omnibox: ${palette.omnibox};`,
    `  --diynosk-border: ${palette.border};`,
    `  --diynosk-text: ${palette.text};`,
    `  --diynosk-muted: ${palette.muted};`,
    `  --diynosk-accent: ${palette.accent};`,
    '}',
  ].join('\n');
}
