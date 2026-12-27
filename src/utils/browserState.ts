import {
  BrowserStore,
  NEWTAB_URL,
  SitePermissionRule,
  TabMeta,
} from '../types/browser';

export const APP_VERSION = '0.1.0';
export const WEB_PREVIEW_STORAGE_KEY = 'diynosk_browser_preview_store_v2';

export const ACCENT_PRESETS = [
  { id: 'rust', label: 'Rust Vermilion', hex: '#D9531E' },
  { id: 'glacier', label: 'Chrome Blue', hex: '#3B82F6' },
  { id: 'sage', label: 'Shield Mint', hex: '#10B981' },
  { id: 'iris', label: 'Private Iris', hex: '#8B5CF6' },
  { id: 'amber', label: 'Amber Gold', hex: '#F59E0B' },
] as const;

export const PROFILE_PRESETS = [
  { id: 'Default', label: 'Personal', note: 'Standard shields & saved bookmarks' },
  { id: 'Work', label: 'Work', note: 'Strict script & work isolation' },
  { id: 'Research', label: 'Research', note: 'Reader-first & zero-history bias' },
] as const;

export const ZOOM_STEPS = [0.5, 0.67, 0.75, 0.8, 0.9, 1.0, 1.1, 1.25, 1.5, 1.75, 2.0] as const;

export function clampZoom(value: number): number {
  return Math.min(2.0, Math.max(0.5, Math.round(value * 100) / 100));
}

export function stepZoom(current: number, direction: 1 | -1): number {
  if (direction === 1) {
    const next = ZOOM_STEPS.find((z) => z > current + 0.01);
    return next ?? 2.0;
  }
  const rev = [...ZOOM_STEPS].reverse();
  const next = rev.find((z) => z < current - 0.01);
  return next ?? 0.5;
}

export function sortTabsPinnedFirst(tabs: TabMeta[]): TabMeta[] {
  const pinned = tabs.filter((t) => t.isPinned);
  const regular = tabs.filter((t) => !t.isPinned);
  return [...pinned, ...regular];
}

export function resolveSitePermission(
  rules: SitePermissionRule[],
  origin: string
): SitePermissionRule {
  const existing = rules.find((r) => r.origin === origin);
  if (existing) return existing;
  // RustChrome zero-trust baseline: deny/ask by default until explicitly granted
  return {
    origin,
    camera: 'deny',
    microphone: 'deny',
    location: 'deny',
    notifications: 'deny',
  };
}

export function countFindMatches(text: string, query: string): number {
  const q = query.trim().toLowerCase();
  if (!q) return 0;
  const hay = text.toLowerCase();
  let count = 0;
  let pos = 0;
  while (pos <= hay.length) {
    const found = hay.indexOf(q, pos);
    if (found === -1) break;
    count += 1;
    pos = found + q.length;
  }
  return count;
}

export function createDefaultStore(): BrowserStore {
  return {
    bookmarks: [
      {
        id: 'bm-rust',
        title: 'Rust Language',
        url: 'https://www.rust-lang.org/',
        createdAt: 1735200000000,
      },
      {
        id: 'bm-tauri',
        title: 'Tauri v2 Docs',
        url: 'https://v2.tauri.app/',
        createdAt: 1735200001000,
      },
      {
        id: 'bm-mdn',
        title: 'MDN Web Docs',
        url: 'https://developer.mozilla.org/',
        createdAt: 1735200002000,
      },
      {
        id: 'bm-github',
        title: 'GitHub',
        url: 'https://github.com/',
        createdAt: 1735200003000,
      },
    ],
    history: [
      {
        id: 'hist-init-1',
        title: 'Tauri v2 — Multi-Webview Guide',
        url: 'https://v2.tauri.app/',
        visitedAt: Date.now() - 1000 * 60 * 14,
      },
      {
        id: 'hist-init-2',
        title: 'Rust Programming Language',
        url: 'https://www.rust-lang.org/',
        visitedAt: Date.now() - 1000 * 60 * 42,
      },
    ],
    pinnedSites: [
      { id: 'pin-github', title: 'GitHub', url: 'https://github.com/', accent: '#4B5563' },
      { id: 'pin-rust', title: 'Rust', url: 'https://www.rust-lang.org/', accent: '#D9531E' },
      { id: 'pin-tauri', title: 'Tauri', url: 'https://v2.tauri.app/', accent: '#0891B2' },
      { id: 'pin-mdn', title: 'MDN Docs', url: 'https://developer.mozilla.org/', accent: '#2563EB' },
      { id: 'pin-crates', title: 'Crates.io', url: 'https://crates.io/', accent: '#D97706' },
      { id: 'pin-wiki', title: 'Wikipedia', url: 'https://www.wikipedia.org/', accent: '#7C3AED' },
    ],
    settings: {
      searchEngine: 'duckduckgo',
      theme: 'chrome-dark',
      accentColor: '#D9531E',
      tabLayout: 'topbar',
      homepage: NEWTAB_URL,
      adblockEnabled: true,
      customBlockedDomains: [],
      bookmarksBarVisible: true,
      fingerprintProtection: 'standard',
      httpsUpgrade: true,
      blockScripts: false,
      activeProfile: 'Default',
    },
    totalBlocked: 14,
    sitePermissions: [],
  };
}

export function cycleTabId(
  tabs: TabMeta[],
  activeTabId: string | null,
  direction: 1 | -1
): string | null {
  if (tabs.length === 0) return null;
  const idx = tabs.findIndex((t) => t.id === activeTabId);
  if (idx === -1) return tabs[0].id;
  const next = (idx + direction + tabs.length) % tabs.length;
  return tabs[next].id;
}

export interface PreviewPageContent {
  title: string;
  subtitle: string;
  host: string;
  trackersBlocked: string[];
  sections: { heading: string; body: string }[];
  quickLinks: { label: string; url: string }[];
}

export function getPreviewPageContent(rawUrl: string): PreviewPageContent {
  let host = rawUrl;
  let searchQuery = '';
  try {
    const parsed = new URL(rawUrl);
    host = parsed.hostname.replace(/^www\./, '');
    searchQuery = parsed.searchParams.get('q') ?? '';
  } catch {
    host = rawUrl;
  }

  if (searchQuery) {
    return {
      title: `Search results for "${searchQuery}"`,
      subtitle: `Private query preview routed via ${host}`,
      host,
      trackersBlocked: ['doubleclick.net', 'google-analytics.com'],
      sections: [
        {
          heading: 'Diynosk WebView2 Engine Note',
          body: 'Inside the Windows desktop app, this query loads live inside an isolated child WebView2 process with zero access to Tauri IPC commands.',
        },
        {
          heading: 'Matched Resource · Tauri v2 Multi-Webview',
          body: 'Use Window::add_child with WebviewBuilder to mount lightweight independent tab webviews beneath the frameless shell chrome.',
        },
        {
          heading: 'Matched Resource · Anti-Fingerprinting Shield',
          body: 'Pre-parse initialization scripts mask hardware concurrency, device memory, and canvas readout noise before third-party scripts inspect the navigator.',
        },
      ],
      quickLinks: [
        { label: 'Open Rust Docs', url: 'https://www.rust-lang.org/' },
        { label: 'Open Tauri v2', url: 'https://v2.tauri.app/' },
        { label: 'Open MDN', url: 'https://developer.mozilla.org/' },
      ],
    };
  }

  if (host.includes('rust-lang')) {
    return {
      title: 'Rust Programming Language',
      subtitle: 'A language empowering everyone to build reliable and efficient software.',
      host,
      trackersBlocked: [],
      sections: [
        {
          heading: 'Performance',
          body: 'Rust is blazingly fast and memory-efficient: with no runtime or garbage collector, it powers Diynosk background state, URL validation, and domain filtering.',
        },
        {
          heading: 'Reliability',
          body: 'Rust’s rich type system and ownership model guarantee memory-safety and thread-safety, eliminating whole classes of crashes before shipping.',
        },
      ],
      quickLinks: [
        { label: 'Browse Crates.io', url: 'https://crates.io/' },
        { label: 'Visit Tauri v2', url: 'https://v2.tauri.app/' },
      ],
    };
  }

  if (host.includes('tauri')) {
    return {
      title: 'Tauri v2 Documentation',
      subtitle: 'Build smaller, faster, and more secure desktop applications with WebView2 and Rust.',
      host,
      trackersBlocked: [],
      sections: [
        {
          heading: 'Multi-Webview Architecture',
          body: 'Diynosk mounts a trusted React shell webview for browser chrome and spawns unprivileged child WebView2 tabs per open site.',
        },
        {
          heading: 'Signed Auto-Updates',
          body: 'tauri-plugin-updater checks latest.json on GitHub Releases and verifies Ed25519 minisign signatures before installing.',
        },
      ],
      quickLinks: [
        { label: 'GitHub', url: 'https://github.com/' },
        { label: 'Rust Language', url: 'https://www.rust-lang.org/' },
      ],
    };
  }

  if (host.includes('github')) {
    return {
      title: 'GitHub',
      subtitle: 'Repositories, Actions CI/CD, and signed Windows releases for Diynosk Browser.',
      host,
      trackersBlocked: ['collector.github.com'],
      sections: [
        {
          heading: 'Release Workflow Ready',
          body: 'Trigger .github/workflows/release.yml via workflow_dispatch with a Semantic Version like v0.1.0 to compile NSIS (.exe), WiX (.msi), .sig, and latest.json.',
        },
        {
          heading: 'Signing Key Isolation',
          body: 'The private updater key is never committed to git. Store it in the TAURI_SIGNING_PRIVATE_KEY repository secret.',
        },
      ],
      quickLinks: [
        { label: 'Tauri v2 Docs', url: 'https://v2.tauri.app/' },
        { label: 'Crates.io', url: 'https://crates.io/' },
      ],
    };
  }

  return {
    title: host,
    subtitle: 'Interactive web preview shell — full live rendering runs on Windows WebView2.',
    host,
    trackersBlocked: ['doubleclick.net', 'googletagmanager.com'],
    sections: [
      {
        heading: 'Live Navigation Ready on Windows',
        body: 'This hosted web preview simulates multi-tab navigation, history stacks, bookmarks, split view, reader mode, and domain blocking locally so you can test every feature from any OS.',
      },
      {
        heading: 'Privacy & Protocol Guard',
        body: 'Navigation enforces an http/https allowlist, upgrades eligible links to HTTPS, and checks requests against Brave adblock-rust rules before rendering.',
      },
    ],
    quickLinks: [
      { label: 'Rust Language', url: 'https://www.rust-lang.org/' },
      { label: 'Tauri v2 Docs', url: 'https://v2.tauri.app/' },
      { label: 'GitHub', url: 'https://github.com/' },
    ],
  };
}
