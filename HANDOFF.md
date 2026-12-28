# Diynosk Browser — Living Handoff

> **Maintenance Rule:** Automatically update this file at the end of every session or meaningful feature, fix, or release so any account can resume instantly without losing context. **NEVER write secret values, private keys, tokens, or cookies here.**

## 1. Project Overview
- **Product:** **Diynosk** — fast, lightweight, privacy-first Windows desktop web browser with a clean Chrome/Brave-style desktop shell powered by Tauri v2 + Rust + WebView2.
- **Current Version:** `0.1.0` (`package.json`, `src-tauri/Cargo.toml`, `src-tauri/tauri.conf.json`).
- **Repository:** `dayukas/Dwok` (update `YOUR_GITHUB_USER/diynosk-browser` in `src-tauri/tauri.conf.json -> plugins.updater.endpoints` before publishing releases).
- **Target Platforms:**
  - **Primary:** Windows 10/11 desktop (`Tauri v2.12` / `wry 0.57` + `Rust` + `WebView2`, signed NSIS `.exe` + WiX `.msi`).
  - **Preview:** Web browser (`Vite 8` + `React 19` + `TypeScript` + `Tailwind v4`) with interactive navigation, `localStorage` persistence, session restore, tab groups, drag-to-reorder, omnibox autocomplete, Split View, Reader Mode, Shields, and bookmarks import/export.
- **Reference Architecture Inspirations:**
  - `RustChrome/RustChrome` — Dual shell/core isolation, zero-trust default-denied site permissions, Netscape HTML & JSON bookmark import/export, per-session seeded canvas noise, UTC timezone normalization in strict mode, protocol allowlist, per-site overrides.
  - `addyosmani/rust-browser` — Live 6-stage URL pipeline trace, filter list counts, and top-blocked-trackers breakdown inside the Privacy Inspector (`F12`).
  - `h4ckf0r0day/obscura` — Deterministic per-profile fingerprint seeds (`standard` / `strict`), named identities, SSRF private/metadata host guard, proxy config with fail-closed option, clean Markdown/Text/Links page export, low-RAM tab pooling.

## 2. Architecture & Important Files

### Rust / Tauri v2 Backend (`src-tauri/`)
| File | Responsibility |
| --- | --- |
| `Cargo.toml` | Pinned versions: `tauri ~2.12` (`unstable`), `tauri-build ~2.8`, `tauri-plugin-single-instance 2.5`, `tauri-plugin-updater 2.14`, `tauri-plugin-process 2.4`, `adblock 0.13`, `webview2-com 0.39`, `windows 0.62` (Windows only). |
| `tauri.conf.json` | Restored: App ID `com.diynosk.browser`, `windows: []`, `createUpdaterArtifacts: true`, NSIS + MSI targets, strict CSP, placeholder updater `pubkey` & `endpoints`. |
| `capabilities/default.json` | Restored: grants Tauri IPC **exclusively** to `webviews: ["shell"]`. External tab webviews (`tab-*`) receive **zero** permissions. |
| `build.rs` & `src/main.rs` | Restored Tauri v2 build script and Windows GUI subsystem entrypoint. |
| `src/storage.rs` & `src/url_utils.rs` | Atomic JSON store persistence (`browser_store.json.tmp` rename), strict `http`/`https` allowlist URL resolver, and `is_private_or_metadata_host` SSRF guard + unit tests. |
| `src/lib.rs` | Registers `single-instance`, `updater`, `process`, frameless `main` window (`.shadow(true)`, `.min_inner_size(480.0, 480.0)`), `shell` child webview, `tab_print`, extension management commands (`add_unpacked_extension`, `toggle_extension`, `toggle_extension_pin`, `remove_extension`, `install_chrome_extension`), and download control commands (`remove_download`, `update_download_status`). |
| `src/commands.rs` | Async tab commands (`restore_closed_tab(index?)`), `toggle_pin_tab`, `toggle_mute_tab`, `set_tab_zoom`, `tab_print`, `find_in_page`, `apply_reader_mode`, `clear_browsing_data` (emits `diynosk://downloads-changed`), `clear_downloads`, `remove_download`, `update_download_status`, `update_site_permission`, `update_settings`, strict JSON-only unpacked extension validation & CRUD commands, plus `install_chrome_extension`. |
| `src/tabs.rs` | Multi-webview lifecycle manager: shared `tabs_profile` & `incognito_profile`, removed `--disable-extensions` from `TAB_BROWSER_ARGS` (kept `--disable-component-update`), HTTPS upgrade, `initialization_script` anti-fingerprinting, `recently_closed` stack with indexed restore, `blocked_logs` ring buffer, zoom scaling, `emit_downloads_changed` exported, updated `DownloadItem` metadata fields in `on_download`. |
| `src/win_webview2.rs` | `#[cfg(windows)]` COM hooks: seeded canvas noise + `webdriver` masking (`standard`), WebGL + UTC timezone/DPR normalization (`strict`); shortcut forwarding (`Ctrl+K`, `Ctrl+J`, `Ctrl+P`, `Ctrl+Shift+C`, `Ctrl+Shift+D`, `Ctrl+Shift+Delete`, `Ctrl+,` → `open-settings`, `F5`, etc.); `adblock-rust` sub-resource blocking; `SetMemoryUsageTargetLevel`; `SetIsMuted`. |
| `src/win_chrome.rs` | Transparent `WS_CHILD` `WS_EX_LAYERED` maximize overlay (`HTMAXBUTTON`) for native Windows 11 Snap Layouts. |
| `src/adblock.rs` | Thread-safe `AdblockRuntime` wrapping Brave's `adblock-rust` `Engine` with built-in tracker list + custom rules (`@@` allowlist supported). |

### React Frontend (`src/`)
| File | Responsibility |
| --- | --- |
| `src/utils/adblock.ts` | Categorized Brave-style filter lists (`FILTER_LIST_CATALOG`: EasyList, EasyPrivacy, Social Trackers, Annoyances & Cookies), `getFilterListForDomain`, `getFilterListLabel`, `normalizeDomainRule`, `matchesDomain`, `isHostPaused`, and `evaluateUrlShields` (supports `enabledFilterLists`, `@@` exceptions, per-site pause, and `aggressive` path signatures). |
| `src/utils/bookmarksCodec.ts` | Netscape Bookmark HTML & JSON import/export codec with XSS escaping and `http`/`https` validation. |
| `src/utils/url.ts` | URL resolver, HTTPS upgrade, `stripTrackingParams`, `BUILTIN_SEARCH_BANGS` + `resolveSearchBang`, `isPrivateOrMetadataHost` SSRF guard, and `getCleanUrl`. |
| `src/utils/pageExtractor.ts` | Clean page export (`extractPageAsMarkdown`, `extractPageAsText`, `extractPageLinks`), History export (JSON & formula-safe CSV), `computeTopBlockedDomains`, and `traceUrlPipeline` (shows matched filter list & active Shields mode). |
| `src/utils/browserState.ts` | Defaults (incl. `shieldsMode`, `httpsUpgradeMode`, `blockThirdPartyCookies`, `enabledFilterLists`, `showHomeButton`), `reorderTabs`, `reorderBookmarks`, `closeOtherTabs`, `closeTabsToRight`, `buildOmniboxSuggestions` (incl. `!bang` hints), `resolveSiteRule`, `getBrowserCommands` (incl. `cmd-open-settings`), `formatByteSize`, `deriveFingerprintSeed`, `filterCutoffForTimeRange`, pinned-order `cycleTabId`. |
| `src/utils/extensions.ts` | `THEME_SWATCHES` (5 refined browser themes led by `diynosk-crimson`), `BUILTIN_EXTENSIONS` (4 real-effect extensions: Dark Reader Lite, Cookie Auto-Reject, Clean Reader Auto, JSON Formatter), strict MV2/MV3 `parseExtensionManifest` validator (zero JS eval), permission risk detector, and extension state helpers. |
| `src/utils/downloads.ts` | Download Manager helpers: `formatTransferSpeed`, `formatEta`, `getDownloadProgressPercent`, `computeAggregateSpeed`, `getFileCategory`, `extractFileNameFromUrl`, `isValidDownloadUrl`, `createTrackedDownload`, pause/resume/cancel/retry/clear helpers, `advanceDownloadTick`, `formatDownloadDateHeading`, `groupDownloadsByDate`, and `loadPreviewDownloads` (`localStorage` persistence). |
| `src/utils/chromeStore.ts` | Chrome Web Store & CRX3 helpers: strict `/^[a-p]{32}$/` ID extractor, official Google `clients2.google.com/service/update2/crx` CRX3 URL builder, `validateCrxHeader` (`Cr24` CRX2/CRX3 & ZIP `PK\x03\x04` binary header validator), `createWebStoreExtensionItem`, and curated `CHROME_STORE_FEATURED` catalog with verified real IDs. |
| `src/components/browser/DiynoskLogo.tsx` | Crisp inline SVG brand mark featuring the signature diagonal velvet crimson gradient rounded-square tile with white shield glyph. |
| `src/components/browser/DownloadsPopover.tsx` | Anchored toolbar Download popover opened from the circular progress-ring icon: active count/speed header, per-item progress bars, ETA, Pause/Resume/Cancel/Retry buttons, and quick jump to `Show full download history` (`Ctrl+J`). |
| `src/components/browser/DownloadsView.tsx` | Dedicated full-page Brave-style Downloads page (`Ctrl+J`, sidebar, 3-dot menu, popover, Settings): `DiynoskLogo` + `Downloads` header, centered pill search with clear button, `Clear all`, centered `max-w-[740px]` column, understated filter tabs, expandable `+ Add URL`, contextual active-transfer strip, date-grouped row cards (`Today`, `Yesterday`, `Month D, YYYY`), underlined completed links, strikethrough canceled/failed items, thin inline progress bars, and minimalist icon-only actions. |
| `src/components/browser/ExtensionsPopover.tsx` | Brave-style Extensions popover: clean header + close button, exported `<ExtensionGlyph />` Lucide/monogram icon component, grouped `Active` / `Turned off` rows, Pin/Unpin + `⋮` overflow menu (Enable/Disable, Pin/Unpin, Manage, Remove for non-builtin), and `Manage extensions` footer row. |
| `src/components/browser/ShieldsPanel.tsx` | Authentic Brave-style Shields panel: UP/DOWN site toggle, hero `tabular-nums` blocked count, expandable live blocked-tracker list with one-click Allow (`@@domain`) toggle, Advanced controls accordion (`Disabled`/`Standard`/`Aggressive`, HTTPS upgrade, 3rd-party cookies, scripts, fingerprinting, tracking param stripping), custom domain rules editor, and live URL rule tester. |
| `src/components/browser/BookmarkEditorPopover.tsx` | Chrome/Brave anchored bookmark editor opened via `Ctrl+D`, omnibox Star, Bookmarks Bar `+`, or right-click Edit (Name, URL, Folder datalist, Remove, Done) + `BookmarkBarMenuState`. |
| `src/components/browser/SettingsView.tsx` | Dedicated full-viewport Settings page with left navigation + live search filter across 8 sections: Appearance (visual mini browser theme preview swatches + Diynosk Crimson & Wine Rose accents), Shields & Ad Blocker, **Extensions** (developer mode, Brave-style Chrome Web Store URL/ID installer, Popular Chrome Extensions gallery, `.crx`/`.zip`/`manifest.json` validator, search, cards with permissions/store links & pin/toggle/remove), Bookmarks & Shortcuts, Search & Startup (`!bangs`), Privacy & Site Rules, Profiles & Proxy, and About & Storage. |
| `src/components/browser/BrowserShell.tsx` | Orchestrates tabs, groups, drag-reorder, context menu, bookmark bar context menu & reorder, bookmark editor popover, dedicated `SettingsView` (`Ctrl+,`), persistent Download Manager with live speed/ETA ticks & Pause/Resume/Cancel/Retry controls, Chrome Web Store `.crx` installer, export recording with real byte sizes, per-site rules & Shields pause, query stripping, `!bang` navigation, SSRF private-network guard, page/history/log exports, copy clean URL (`Ctrl+Shift+C`), print (`Ctrl+P`), command palette execution, origin data reset, storage usage readout, inline reset defaults, reading list, custom profiles, session restore, sleeping tabs, Clear Data modal, and shortcuts. |
| `src/components/browser/WindowChrome.tsx` | Chrome/Brave top tab strip with seamless inverted bottom curve shoulders, mouse-wheel horizontal scroll, drag-to-reorder, color-coded tab groups, middle-click close, right-click menu, sleeping tab dimming, Win11 Snap controls. |
| `src/components/browser/TabSidebar.tsx` | Vertical sidebar layout with Pin icon (no `"Pinned · "` text prefix), drag-to-reorder, tab group dots, context menu, Reading List quick icon, and Settings routed to `SettingsView`. |
| `src/components/browser/OmniboxBar.tsx` | Pill omnibox with live autocomplete, optional Home button, zoom%, Reader Mode, Bookmark Star; decluttered right toolbar (`[Pinned extensions]` `[Puzzle]` \| `[Sidebar toggle]` `[Split]` `[Downloads]` `[Vault]` `[Shield]` `[Profile icon]` `[Menu]`) with quiet monochrome Shields when 0 blocked/NTP; clean muted Bookmarks Bar. |
| `src/components/browser/OmniboxPopovers.tsx` | Anchor-positioned popovers: `ShieldsPanel`, `DownloadsPopover`, `ExtensionsPopover` (with `onRemoveExtension`), `BookmarkEditorPopover`, Site Info, Zoom, cleaned `Profiles` popover (no fake OS tags or card clutter), and flattened hairline 3-dot Menu. |
| `src/components/browser/TabContextMenu.tsx` | Right-click menu: Duplicate, Pin/Unpin, Mute/Unmute, Sleep/Wake, Tab Groups, Close, Close Others, Close Tabs to Right, Reopen Closed Tab. |
| `src/components/browser/ClearDataModal.tsx` | Chrome/Brave `Ctrl+Shift+Delete` dialog with time range selector (`Last hour`, `Last 24 hours`, `Last 7 days`, `All time`). |
| `src/components/browser/NewTabPage.tsx` | Minimal Brave/Chrome NTP with `DiynoskLogo` SVG, unboxed stats line, integrated search engine divider, editable Speed Dial shortcuts (add/edit title, URL, accent color/remove), theme/accent bar. |
| `src/components/browser/WebContentView.tsx` | Child WebView2 bounds sync + Split View + Reader Mode (`Auto`/`Dark`/`Sepia`/`Light`, Serif/Sans, `A-`/`A+`, inline MD/TXT export) + forwards `onUpdatePin` to `NewTabPage`. |
| `src/components/browser/TabSearchModal.tsx` | Unified Tab Switcher & Command Palette (`Ctrl+K` / `Ctrl+Shift+A`, prefix `>` for runnable browser commands) across open tabs, recently closed indices, and bookmarks. |
| `src/components/browser/TabIcon.tsx` | Resets favicon error state on URL change + sleeping moon icon. |
| `src/components/browser/BrowserDrawer.tsx` | Bookmarks (edit, HTML/JSON import/export), Reading List, History (JSON/CSV export), full **Download Manager** (`Ctrl+J`: summary metrics, `+ Download URL`, search, status tabs, Pause/Resume/Cancel/Retry/Copy/Remove, Pause All/Resume All/Clear finished), upgraded Privacy Inspector (`F12`: live 6-stage URL trace, filter counts, top blocked trackers bars, JSON log export), Shortcuts (incl. `Ctrl+,`). |

### CI/CD
- `.github/workflows/release.yml`: Updated to use Node.js 22 + `npm`/`npx` consistently (no unconditional `bun`/`bunx` calls after `bun.lock` removal), BOM-free version stamping, `cargo test`, `tauri-apps/tauri-action@v0.6`, `upload-artifact@v4`.

## 3. Current Status & Next Steps

### Completed & Verified
- Restored missing fatal files (`src/utils/adblock.ts`, `src-tauri/src/main.rs`, `src-tauri/build.rs`, `src-tauri/src/storage.rs`, `src-tauri/src/url_utils.rs`, `src-tauri/tauri.conf.json`, `src-tauri/capabilities/default.json`) and replaced broken icon image with `DiynoskLogo` SVG.
- Fixed bugs in `TabSearchModal` (closed-tab index), `TabIcon` (stale error state), `OmniboxPopovers` (hardcoded positioning), `OmniboxBar` (global vs per-tab Shields count), `BrowserShell` (pin sorting, visual tab cycling, missing shortcuts), `commands.rs` (`downloads-changed` event), `win_webview2.rs` (no-op canvas stub & shortcuts), and `release.yml` (npm consistency).
- Removed anti-slop artifacts (`border-l-2`, static pill enclosures, developer-note copy, `"Pinned · "` text prefix) and added real Chrome/Brave/research-driven browser features:
  - Turn 2 additions: `!bang` / `@keyword` search shortcuts (9 built-in + custom manager), clean page export (Markdown / Plain Text / Links), per-site `SiteRule` overrides, proxy config (Direct/System/HTTP/SOCKS5, fail-closed, no plain-storage credentials) + SSRF private/metadata host guard, Copy clean link (`Ctrl+Shift+C`), Print (`Ctrl+P` + Rust `tab_print`), unified `>` Command Palette in `TabSearchModal`, upgraded Privacy Inspector (live 6-stage URL pipeline trace, filter counts, top blocked trackers bar breakdown, JSON log export), History JSON/CSV export (formula-safe), per-origin data/permission reset, storage usage readout + inline Reset Defaults, UTC timezone & DPR normalization in `strict` WebView2 fingerprint script.
  - Turn 3 additions: Authentic Brave-style `ShieldsPanel` (UP/DOWN toggle, hero counter, expandable live blocked-tracker list with one-click Allow toggle, aggressiveness & HTTPS upgrade modes, 3rd-party cookies toggle, categorized filter lists, custom domain rules editor, live URL rule tester); fully working Bookmarks Bar (folders, drag-to-reorder, Ctrl/Middle-click new tab, right-click context menu, `+` add button), anchored `BookmarkEditorPopover` (`Ctrl+D` / Star), editable New Tab Speed Dial shortcuts (title/URL/accent color); dedicated full-viewport `SettingsView` (`Ctrl+,`) with sidebar nav & live search across 7 sections; Windows shortcut forwarding for `Ctrl+,` → `open-settings`.
  - Turn 4 additions: Full **Extensions** feature — removed `--disable-extensions` blocker from `src-tauri/src/tabs.rs`, added Rust `BrowserExtension` model + strict `manifest.json` validation & CRUD commands (`commands.rs` / `lib.rs` / `browserBridge.ts`), built `ExtensionsPopover.tsx`, `OmniboxBar.tsx` `Puzzle` icon + pinned extension quick icons, and `SettingsView.tsx` Extensions manager with built-in real-effect extensions (`Cookie Auto-Reject` links to `annoyances-cookies` filter list, `Dark Reader Lite` softens Light mode previews, `Clean Reader Auto` hints reader controls). Enhanced theme system with **`Diynosk Crimson`** (`#09090D` obsidian + `#C81E45` velvet crimson diagonal gradient mark matching brand asset) as the new default alongside upgraded `Chrome Dark`, `Obsidian`, `Pure Black`, `Light`, mini theme preview swatches, and `Wine Rose` accent preset.
  - Turn 5 additions: Full **Download Manager** (`src/utils/downloads.ts`, `DownloadsPopover.tsx`, toolbar Download button with circular SVG progress ring, upgraded `BrowserDrawer.tsx` Download Manager with summary metrics, `+ Download URL`, search, status tabs, Pause/Resume/Cancel/Retry/Pause All/Resume All/Clear finished, `localStorage` persistence, and real byte sizes logged for exports) plus Brave-style **Chrome Web Store Extensions** (`src/utils/chromeStore.ts` strict 32-char ID extraction, official Google CRX3 update2 endpoint builder, `Cr24` CRX2/CRX3 & ZIP binary header validator, curated popular extensions gallery with verified real IDs, `install_chrome_extension` + download control Rust commands, and upgraded `SettingsView.tsx` Extensions installer).
  - Turn 6 additions: Modeled the **3-dot menu** (`OmniboxPopovers.tsx`) after Chrome Refresh / Material 3 grouped cards (3 quick-action tiles, **"Your Diynosk"** card with local profile row & live active downloads indicator, **"Tools and actions"** with Zoom + Fullscreen pill bar, grouped actions, and Settings/Help footer). Upgraded **`SettingsView.tsx`** to match Chrome/Brave structure with `DiynoskLogo` header, centered pill search bar, Primary/Secondary sidebar groups separated by divider, radio buttons for `On startup`, and 3 new real settings sections: **Performance** (Memory Saver + live `Always keep these sites active` exclusion list + Preload pages), **Downloads** (folder label, ask-where-to-save, bubble toggle, clear-on-exit), and **Accessibility & Language** (font size, default zoom, language, spell check, live `data-reduce-motion` CSS toggle).
  - Turn 7 additions: Built dedicated full-page Brave-style **`DownloadsView.tsx`** (`max-w-[740px]`, centered pill `Search download history` with clear button, `Clear all`, date-grouped cards via `formatDownloadDateHeading` / `groupDownloadsByDate`, underlined completed links, strikethrough canceled/failed items, thin inline progress bars, minimalist icon-only actions, contextual active-transfer strip, expandable `+ Add URL`), wired `downloadsOpen` across `BrowserShell.tsx` (`Ctrl+J`, sidebar, 3-dot menu, popover, Settings, `Escape`, WebView2 `setOverlayOpen`), updated `DownloadsPopover.tsx` footer label to `Show full download history`, and removed duplicate `Memory saver` row from `SettingsView.tsx` Appearance section.
  - Turn 8 additions: Removed all fake/pre-seeded data and test widgets across the browser — `createDefaultStore()` now starts with empty `bookmarks`, `readingList`, `history`, `pinnedSites`, and `totalBlocked: 0` (plus one-time `stripLegacySeedData` migration via `diynosk_clean_seed_v1` preserving user-created items); removed fake `trackersBlocked` lists from `getPreviewPageContent()` and preview navigation; removed `Test URL` / `Live URL rule tester` widgets from `ShieldsPanel.tsx` and `SettingsView.tsx`; rebuilt `NewTabPage.tsx` without the bottom theme bar, fake `16 blocked` counter, or fake colored shortcut circles, adding a minute-aligned real local clock, real site favicons with monogram fallback, real `computeMostVisitedSites()` history shortcuts with one-click pin, and `/` search shortcut; added full `ArrowUp`/`ArrowDown`/`Enter` keyboard navigation to `TabSearchModal.tsx`.
  - Turn 9 additions: Made **Brave Search** the default search engine across web and Rust (`SEARCH_ENGINES`, `createDefaultStore()`, `NewTabPage`, `src-tauri/src/models.rs`, `src-tauri/src/url_utils.rs`); simplified `DownloadsView.tsx` (removed filter tab strip, top-right `+ Add URL` button, and empty-state `Browse extensions` button, keeping clean empty-state `Download a URL` with inline URL form); polished `SettingsView.tsx` (unified `Search & Startup` sidebar label, clear `X` button + `Clear search` empty state, `max-w-4xl` layout, balanced 5-column non-truncating theme swatch row, fixed stale `Appearance` and `Reset browser to defaults` copy, `<kbd>Ctrl+J</kbd>` keycap on `Open Downloads`, and `Keyboard shortcuts` action row in `About & Reset`); wired previously unused `fontSizePreset` (`html[data-font-size]`) and `defaultZoomPercent` (new preview tabs) plus added `showDownloadsButton` (live `OmniboxBar` toggle) and `globalPrivacyControl` (`GPC`) settings.
  - JS/TS unit test files (`src/utils/*.test.ts`) removed in Turn 13 per user request; Rust `#[cfg(test)]` tests remain inside `src-tauri/`.


### Pending (Requires Windows CI / GitHub Repo)
- `rustc`/`cargo` and WebView2 are not installed in this Linux container; validate `cargo test` and Windows COM bindings on `windows-latest`.
- **Next Steps:**
  1. Replace `YOUR_GITHUB_USER/diynosk-browser` and `REPLACE_WITH_MINISIGN_PUBLIC_KEY` in `src-tauri/tauri.conf.json` and add `src-tauri/icons/icon.ico`.
  2. Set repository secret `TAURI_SIGNING_PRIVATE_KEY` (leave password empty unless set).
  3. Trigger Actions → **Release Windows Browser (Tauri v2)** with `publish_release: false` first, then `true`.
  4. Smoke-test on Windows: keyboard shortcuts inside WebView2 tabs, per-tab Shields & sub-resource blocking, Snap Layouts, incognito isolation, and signed updater manifest.

## 4. Known Bugs, Gotchas & CI/Build Lessons Learned
- **Crate Version Alignment:** `tauri ~2.12` locks `wry 0.57`, matching `webview2-com 0.39` and `windows 0.62`. Do not bump `windows`/`webview2-com` independently.
- **Do NOT Mix `TrySuspend` and `MemoryUsageTargetLevel`:** Use `MemoryUsageTargetLevel` (`LOW`/`NORMAL`) exclusively.
- **Shared `data_directory` + `additional_browser_args` Rule:** Every tab sharing `tabs_profile` or `incognito_profile` must pass the exact same `TAB_BROWSER_ARGS`.
- **WebView2 HWND Airspace:** `setOverlayOpen` hides native child WebView2 tabs whenever ANY React drawer, popover, modal, context menu, or find bar is open.
- **Environment:** AI Studio runs Linux Node.js 22 with `npm` only (no `bun.lock`).

## 5. Secrets & Deployment Checklist (Names Only)
- `GITHUB_TOKEN` — Built-in Actions token (`permissions: contents: write`).
- `TAURI_SIGNING_PRIVATE_KEY` — Ed25519 minisign private key matching `plugins.updater.pubkey`.
- `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` — Optional password secret.
- `.gitignore` blocks `*.key` (allows `*.key.pub`), `.env*` (except `.env.example`), `src-tauri/target`, and `node_modules/`.

## 6. Hard Product Constraints & Preferences
- **Aesthetic:** Clean Chrome/Brave-inspired UI led by **`Diynosk Crimson`** (`#09090D` obsidian + `#C81E45` velvet wine gradient mark) alongside `Chrome Dark`, `Obsidian`, `Pure Black`, and `Light`; zero AI slop or static metadata pills.
- **Privacy:** Local-only persistence; `adblock-rust` tracker blocker; per-site Shields pause; tracking-param stripping; zero-trust default-denied permissions; incognito isolation; seeded anti-fingerprinting shields.
- **Security:** `http`/`https`-only navigation; zero Tauri IPC capabilities exposed to external tab webviews; never commit private keys.
- **Lightweight:** Native WebView2 + FlatBuffers `adblock-rust` + `MemoryUsageTargetLevel::LOW` for background tabs.

## 7. Turn 10 Additions (Verified 51/51 Tests)
- **Encrypted Local Password Manager & Autofill Vault (`src/utils/passwordVault.ts`, `PasswordVaultSection.tsx`, `PasswordVaultPopover.tsx`):**
  - Web Crypto **PBKDF2-SHA256 (210,000 iterations)** key derivation + **AES-256-GCM** encryption with random 16-byte salt per vault and fresh 12-byte IV on every write (`diynosk_password_vault_v1`).
  - Master password and derived `CryptoKey` live exclusively in React memory and are never persisted or logged; configurable auto-lock inactivity timer (`vaultAutoLockMinutes`, default 10 min) clears memory immediately.
  - Full vault management under Settings → **Passwords & Autofill** (`Ctrl+Shift+P`), toolbar `KeyRound` autofill popover matching current host/subdomains, CSPRNG password generator, strength meter, master password rotation, and encrypted JSON backup export/import.
- **Custom Theme-Matched Dropdown (`src/components/browser/SelectMenu.tsx`):**
  - Replaced OS-native `<select>` controls across `SettingsView.tsx`, `ShieldsPanel.tsx`, and `OmniboxPopovers.tsx` with an accessible, keyboard-navigable dropdown matching all 5 themes.
- **Settings Search & History Drawer Polish:**
  - Added 34-entry `SETTING_SEARCH_INDEX` with instant clickable search results jumping directly to matching sections, `Ctrl+F` focus shortcut inside Settings, and `Escape` clearing search before closing Settings.
  - Upgraded History drawer with date grouping (`Today`, `Yesterday`, full date), distinct empty states, clearable search bar, `tabular-nums` timestamps, and `Delete browsing data…` footer action.
- **Full Chrome & Brave Windows Keyboard Shortcuts:**
  - Added categorized, searchable Shortcuts drawer and wired `Alt+D`, `F6`, `Alt+Home`, `Ctrl+F4`, `Ctrl+PageDown`/`PageUp`, `Ctrl+Shift+R`, `Ctrl+F5`, `Ctrl+Shift+O`, `Ctrl+Shift+I`, `Ctrl+Shift+P`, `Ctrl+S`, `Ctrl+Shift+M`, `Alt+F`/`Alt+E`, `F1`, `F3`, and `F11`.
- **Verification:** `tsc --noEmit` (0 errors), `vite build` succeeded, `npx tsx --test src/utils/*.test.ts` **51/51 passing** (includes 7 new `passwordVault.test.ts` security & round-trip tests).

## 8. Turn 11 Additions (Verified 53/53 Tests)
- **Google Account & Read-Only Gmail Integration (`src/lib/googleAuth.ts`, `GoogleSignInButton.tsx`):**
  - Client-side Firebase Auth with `GoogleAuthProvider` (`userinfo.email`, `userinfo.profile`, `gmail.readonly`). Access token kept strictly in memory (cleared on sign-out and `401`).
  - Added live **Google Account & Gmail** panel in Settings → **Profiles & Proxy** (unread count, recent inbox subjects, retry/sign-out) and synced account summary into the 3-dot menu **"Your Diynosk"** card.
- **Google / Chrome Password CSV Import (`src/utils/passwordVault.ts`, `PasswordVaultSection.tsx`):**
  - Added `parsePasswordsCsv`, `mergeVaultEntries` (host+username deduplication), and formula-safe `exportPasswordsToCsv` supporting Google Password Manager, Chrome, Brave, Edge, and Firefox CSV headers.
  - Added `Import CSV` inside unlocked Passwords & Autofill plus a direct link to `passwords.google.com/options` (noting Google does not expose an API to pull saved passwords directly).
- **Shields & Extensions Upgrades:**
  - Added 2 new filter lists (`cryptomining-block`, `regional-telemetry`), domain counts, and `.txt` ABP/hosts rule list **Import / Export** (`parseFilterListFile`).
  - Added verified **Privacy Badger** and **Stylus** to the Chrome Web Store directory, category filter tabs (`All`, `Privacy`, `Appearance`, `Security`, `Video`, `Developer`), and `Enable all` / `Disable all` control for installed extensions.
- **Copy & Aesthetic Cleanup:** Tightened UI copy across Settings, Shields, Extensions, Passwords, and Chrome Web Store cards to remove verbose/AI-style phrasing.
- **Verification:** `tsc --noEmit` (0 errors), `vite build` succeeded, `npx tsx --test src/utils/*.test.ts` **53/53 passing**.
## 9. Turn 12 Security Audit & OS-Keyring Hardening (Verified 50/50 JS Tests)
- **Zero Plaintext / Zero Browser-Storage Password Storage:**
  - Removed all `localStorage` password vault helpers (`loadStoredVaultEnvelope`, `saveStoredVaultEnvelope`, `clearStoredVaultEnvelope`, Web Crypto envelope code) and removed plaintext `exportPasswordsToCsv` from `src/utils/passwordVault.ts`.
  - Added `purgeLegacyVaultStorage()` called on startup in `BrowserShell.tsx` to clear any legacy `diynosk_password_vault_v1` key from `localStorage` and `sessionStorage`.
  - Web preview (`!isDesktop`) cleanly disables real password storage (retaining only the in-memory CSPRNG password generator, `passwords.google.com` link, and zero-storage `validatePasswordsCsvDryRun()` format check).
- **Rust OS-Keyring + Pure-Rust Authenticated Encryption (`src-tauri/src/vault.rs`, `src-tauri/Cargo.toml`):**
  - Added pure-Rust zero-C++ dependencies: `aes-gcm 0.10` (`aesni`, `zeroize`), `zeroize 1.8` (`derive`), `rand_core 0.6` (`getrandom`), `base64 0.22`, and Windows-only `keyring 3.6` (`windows-native`).
  - Generates and stores a single random 256-bit vault key in Windows Credential Manager (DPAPI) under `com.diynosk.browser` / `vault-master-key-v1`; wrapped in `VaultKey` with `Zeroize + ZeroizeOnDrop`. Returns clean `Err(...)` without panicking on non-Windows targets or when the keyring backend is unavailable.
  - Encrypts every entry's `username`, `password`, and `notes` on disk (`vault.enc`, gitignored) using **AES-256-GCM** with a fresh random 96-bit nonce (`OsRng`) per entry and AAD bound to `"{id}|{url}"`.
  - Atomic writes (`vault.enc.tmp` → `sync_all()` → `0o600` creation mode on Unix → `fs::rename`, cleaning up temp files on error).
  - Pure-Rust CSV importer wraps raw CSV and parsed cells in `Zeroizing<String>`, explicitly zeroizes skipped/duplicate password strings, validates `http://`/`https://` schemes, and deduplicates by `(host, lowercase_username)`.
- **Least-Privilege Boundaries & OAuth Audit:**
  - `src-tauri/capabilities/default.json` remains strictly scoped to `"windows": ["main"], "webviews": ["shell"]` (zero IPC permissions for `tab-*` webviews).
  - Exposed 7 minimal IPC commands (`vault_status`, `vault_list_metadata`, `vault_save_entry`, `vault_delete_entry`, `vault_reveal_password`, `vault_import_csv`, `vault_wipe`). React state holds metadata only (`id`, `siteName`, `url`, `username`, `hasNotes`); a single password is decrypted only on explicit reveal/copy/Fill click.
  - Audited `firebase-applet-config.json` and `src/lib/googleAuth.ts`: zero `client_secret`s or service-account keys committed; OAuth access token strictly in memory (cleared on sign-out and `401`); minimal scopes (`userinfo.email`, `userinfo.profile`, `gmail.readonly`).
- **Verification:**
  - JS/TS: `compile_applet` succeeded, `tsc --noEmit` (0 errors), `npx tsx --test src/utils/*.test.ts` **50/50 passing**, security grep returned zero matches for legacy vault storage helpers, `exportPasswordsToCsv`, `VaultCredential`, or `client_secret`.
  - **Windows CI Pending:** `rustc`/`cargo` are unavailable in this Linux container. Run `cargo test --lib` inside `src-tauri/` on `windows-latest` to execute the 3 Rust vault unit tests (`encrypt_decrypt_round_trip_and_aad_binding`, `csv_import_validates_schemes_dedups_and_encrypts`, `atomic_write_replaces_vault_cleanly`) and verify `windows-native` keyring compilation.

## 10. Turn 13 UI Declutter, Test Cleanup & CI Fixes
- **Removed JS/TS Test Files:** Deleted all 5 `src/utils/*.test.ts` files (`benchmarks`, `waitlist`, `browserState`, `features`, `passwordVault`) while keeping runtime code and Rust `#[cfg(test)]` modules intact.
- **CI & Tauri v2 Config Fixes:**
  - `.github/workflows/release.yml`: fixed invalid `tauri-apps/tauri-action@v1` → `tauri-apps/tauri-action@v0.6`.
  - `src-tauri/tauri.conf.json`: removed legacy Tauri v1 `"active": true` under `plugins.updater`.
- **Brave-Style Extensions Popover (`src/components/browser/ExtensionsPopover.tsx`):**
  - Replaced colored letter tiles, `vX.Y.Z` tags, `Built-in` subtitles, and red toggle switches with a clean header (`Extensions` + `×`), grouped `Active` / `Turned off` rows, exported `<ExtensionGlyph />` Lucide/monogram icons, Pin/Unpin buttons, `⋮` overflow menu (Enable/Disable, Pin/Unpin, Manage, Remove for non-builtin), and a `Manage extensions` footer row.
  - Prevented overflow menu clipping on short extension lists (`≤6` items) and fixed `openUp` boolean positioning.
- **Toolbar & Chrome Declutter (`OmniboxBar.tsx`, `BrowserShell.tsx`, `OmniboxPopovers.tsx`, `NewTabPage.tsx`, `WindowChrome.tsx`):**
  - Ordered right toolbar to `[Pinned extensions]` `[Puzzle]` \| `[Sidebar toggle]` `[Split]` `[Downloads]` `[Vault]` `[Shield]` `[Profile icon]` `[Menu]`; removed duplicate Find button, `"Personal"` text label, and redundant Reading List pill icon.
  - Wired `PanelLeft` sidebar toggle in `BrowserShell.tsx` (`sidebarActive`, switches `tabLayout` to `'sidebar'` or toggles open state) and quiet monochrome Shields when 0 blocked or on internal pages.
  - Cleaned Bookmarks Bar icons (muted `Globe` / `Folder` and tighter empty hint).
  - Cleaned **Profiles** popover (removed fake `Windows`/`Linux` OS tags, red icon, and card boxes) and flattened **3-dot Menu** (removed nested bordered boxes in favor of hairline dividers).
  - Switched `NewTabPage.tsx` clock to `font-display tabular-nums` and tightened `WindowChrome.tsx` tab strip height to `h-[38px]`.

## 11. Turn 14 Minimal Brave-Style Toolbar & Menu Polish
- **Right Toolbar Declutter (`OmniboxBar.tsx`, `BrowserShell.tsx`, `WindowChrome.tsx`, `types/browser.ts`, `browserState.ts`):**
  - Default right toolbar is now `[Pinned extensions]` `[Puzzle]` \| `[Sidebar]` `[Shield]` `[Menu]` — matching Brave's clean minimal layout with zero side-by-side duplicate rectangle icons (`PanelLeft` + `Columns2`) and no permanent `KeyRound` or `User` clutter.
  - Made **Split View**, **Downloads**, **Passwords**, and **Profile** contextual/optional (`showSplitButton`, `showDownloadsButton`, `showPasswordsButton`, `showProfileButton`, all defaulting to `false`):
    - **Split View** auto-appears while split view is open (or toggled in Settings → Appearance).
    - **Downloads** auto-appears with its progress ring during active downloads (or toggled in Settings → Appearance).
    - **Passwords** auto-appears when a site has saved matching logins (or toggled in Settings → Appearance).
    - **Profile** lives cleanly inside the 3-dot menu (or toggled in Settings → Appearance).
  - Removed the duplicate `PanelLeft` button from `WindowChrome.tsx` (in `sidebar` mode) and made the toolbar `Sidebar` toggle cleanly flip between vertical sidebar and top tabs in one click with a softer active tint.
  - Unified navigation and right-toolbar icons to crisp `15px–16px` sizing and `strokeWidth={1.65}` (`1.75` for `MoreVertical`).
- **Settings & 3-Dot Menu (`SettingsView.tsx`, `OmniboxPopovers.tsx`):**
  - Added toggles for `Show split view button`, `Show passwords button`, and `Show profile button` under Settings → Appearance (next to Home and Downloads).
  - Fixed the stray `rounded-t-xl` class inside the 3-dot menu, unified every menu row to `rounded-lg px-2.5 py-2`, and removed bordered boxes around the `MD`/`TXT`/`Links` export actions.

## 12. Turn 15 Advanced Appearance & Theme Studio
- **Theme Engine (`src/utils/themes.ts`, `src/types/browser.ts`, `src/index.css`):**
  - Added `ThemePalette`, `CustomThemePreset`, `NtpAppearanceConfig`, and `AppearanceConfig` on `BrowserSettings` (`appearance`, `customThemes`).
  - Built 16 curated presets: **Famous Sites & Apps** (`GitHub Dark`, `Discord`, `Spotify`, `Linear`, `Notion Light`, `Vercel`, `X / Twitter`, `YouTube Dark`, `Arc Midnight`, `Reddit Dark`) and **Classic Palettes** (`Dracula`, `Catppuccin Mocha`, `Nord`, `Tokyo Night`, `Gruvbox Dark`, `Rosé Pine`).
  - Added live CSS custom property application (`applyAppearanceToDocument`), WCAG contrast ratio calculator (`AAA`/`AA`/`Low`), smart hover wash derivation, safe image URL sanitizer (`https://`, `http://`, `data:image/`), JSON theme export/import (`buildExportThemeJson`, `parseImportedThemeJson`), and safe live `<style id="diynosk-custom-css">` injection.
  - Added CSS rules for `data-font-ui`, `data-density` (`compact`/`comfortable`/`spacious`), `data-radius` (`sharp`/`compact`/`default`/`rounded`/`pill`), `data-tab-shape` (`rounded`/`classic`/`flat`), and `data-omnibox-style` (`pill`/`rounded`/`flat`/`underline`).
- **Studio UI (`src/components/browser/AppearanceStudio.tsx`, `SettingsView.tsx`):**
  - Mounted **Advanced Appearance** inside Settings → Appearance with a live miniature browser preview and 4 clean tabs:
    - **Presets:** Save/delete custom themes, Import/Export JSON, Famous Sites & Classic Palettes with mini chrome previews.
    - **Colors:** Live editor for all 10 surface/ink/accent tokens (`frame`, `toolbar`, `bg`, `surface`, `surfaceElevated`, `omnibox`, `border`, `text`, `muted`, `accent`), per-token reset, Dark/Light scheme toggle, and live WCAG contrast ratios.
    - **Layout & Type:** Interface font (`DM Sans`, `System UI`, `Bricolage`, `Serif`, `JetBrains Mono`), UI scale slider (`85–125%`), Toolbar density, Corner radius, Tab shape, and Address bar style.
    - **New Tab & CSS:** Background mode (`Ambient glow`, `Solid theme`, `Gradient` w/ angle slider, `Custom color`, `Wallpaper` URL or local upload w/ `Dim` & `Blur`), visibility toggles (`clock`, `24h`, `date`, `brand mark`, `shortcuts`, `top bar`), and live Custom CSS editor.
- **Live Wiring (`BrowserShell.tsx`, `WindowChrome.tsx`, `OmniboxBar.tsx`, `WebContentView.tsx`, `NewTabPage.tsx`):**
  - Wired `applyAppearanceToDocument` into `BrowserShell.tsx`, added density/tab/omnibox CSS hooks, and updated `NewTabPage.tsx` to render custom backgrounds, scoped wallpapers, 24-hour clock format, and element visibility toggles live.

## 13. Turn 16 Advanced Appearance UI Polish & Power Controls
- **Expanded Theme Presets & Search (`src/utils/themes.ts`, `src/components/browser/AppearanceStudio.tsx`):**
  - Grew `FAMOUS_SITE_THEMES` from 16 → **22 presets** (added `Twitch`, `Figma`, `VS Code`, `Solarized Dark`, `Everforest`, `Monokai Pro`).
  - Added live preset search, `All` / `Sites & Apps` / `Palettes` / `Saved` segmented filter, and hover **Duplicate** / **Delete** controls on preset cards.
- **Studio UI & Visual Polish (`src/components/browser/AppearanceStudio.tsx`, `src/index.css`):**
  - Replaced boxed native checkboxes and outlined button rows with reusable `<Segmented />` pill tracks (eliminating orphan wrapping like `Soft` under `Corner radius`) and `<MiniToggle />` pill switches.
  - Styled dark-mode-native range sliders (`input[type="range"].diynosk-slider`) to eliminate the bright default white browser track.
  - Shortened `APPEARANCE_FONTS` specimen labels (`DM Sans`, `System`, `Display`, `Serif`, `Mono`) so cards never truncate.
  - Added subtle inner rings (`ring-1 ring-inset ring-white/10`) on near-black color swatches and expanded the live mini browser preview to include a miniature New Tab strip (clock, greeting, glow/gradient, glass blur, border weight, and tab shape).
- **Color Power Tools (`src/utils/themes.ts`, `AppearanceStudio.tsx`):**
  - Added `hexToHsl`, `hslToHex`, `generateHarmoniousPalette`, `generateRandomPalette`, `fixPaletteContrast` (auto-nudges text/accent luminance until WCAG AA ≥ 4.5:1), and `paletteToCssString` (`Copy CSS` button).
- **New Layout, Surface & New Tab Controls (`src/types/browser.ts`, `src/index.css`, `WindowChrome.tsx`, `TabSidebar.tsx`, `NewTabPage.tsx`):**
  - Added `tabWidth` (`compact`/`standard`/`wide`/`fill`, skipping pinned tabs via `data-pinned`), `sidebarWidth` (`190–300px` via `--diynosk-sidebar-w`), `borderWeight` (`none`/`subtle`/`standard`/`crisp`), `letterSpacing` (`tight`/`normal`/`relaxed`), `glassMode` (`backdrop-filter: blur` frosted surfaces), and dynamic `::selection` accent highlight.
  - Added New Tab controls: `clockFont` (`display`/`sans`/`mono`/`serif`), `clockSize` (`small`/`medium`/`large`), `searchBarWidth` (`compact`/`standard`/`wide`), `greeting` text input, 6 gradient presets (`Velvet`, `Midnight`, `Arctic`, `Ember`, `Forest`, `Steel`), and 6 one-click Custom CSS snippets with active line count, `Copy`, and `Clear`.
- **Verification:** `compile_applet` and `lint_applet` (`tsc --noEmit`) passed with zero errors.

## 14. Turn 17 Custom Diynosk Brand Logo & Dropdown UI Polish
- **Custom Diynosk Vector Logo (`src/components/browser/DiynoskLogo.tsx`, `public/favicon.svg`, `index.html`):**
  - Replaced the generic shield-with-dot placeholder with a custom geometric **faceted `D` prism mark** with an inner speed-notch diamond accent, deep velvet crimson diagonal gradient (`#E11D48` → `#9F1239` → `#3B0718`), subtle specular sheen, crisp inner hairline rim, and full dynamic accent-color support across custom themes.
  - Added matching `/public/favicon.svg` and wired `<link rel="icon" type="image/svg+xml" href="/favicon.svg" />` in `index.html` (also removed the stale hardcoded `selection:bg-[#D9531E]` class so dynamic theme `::selection` applies everywhere).
- **Theme-Matched Dropdowns (`src/components/browser/SelectMenu.tsx`, `NewTabPage.tsx`, `ClearDataModal.tsx`, `WebContentView.tsx`):**
  - Upgraded `SelectMenu` with optional `icon`, `variant="ghost"`, `align="left" | "right"`, `Home`/`End` keyboard navigation, and frosted `backdrop-blur-xl` elevated popover styling with accent checkmarks.
  - Replaced the jarring OS-native `<select>` inside the New Tab search bar with a borderless ghost `SelectMenu`, custom crisp inline icons (`SearchEngineGlyph`) and one-line descriptions for `Brave Search`, `DuckDuckGo`, `Google`, and `Kagi`.
  - Replaced remaining native `<select>` dropdowns in `ClearDataModal.tsx` (Time range) and `WebContentView.tsx` (Reader Mode theme) with `SelectMenu`.

## 15. Turn 18 Dwok Brand Rebrand & Origami "W" Prism Logo
- **Custom Dwok Logo (`src/components/browser/DiynoskLogo.tsx`, `public/favicon.svg`):**
  - Replaced the previous `D` prism mark with a custom **origami folded `W` prism blade** and centered luminous diamond core inside the obsidian-crimson squircle tile (`#E11D48` → `#9F1239` → `#2D0614`), adapting dynamically to any custom theme accent color.
  - Exported `DwokLogo` (with backwards-compatible `DiynoskLogo` alias) and updated `/public/favicon.svg` to match identically.
- **Visible Browser Product Naming (`Dwok`):**
  - Updated visible browser UI branding from `Diynosk` to **`Dwok`** across `index.html` (`<title>` / OG metadata), `NewTabPage.tsx`, `WindowChrome.tsx`, `SettingsView.tsx`, `DownloadsView.tsx`, `OmniboxBar.tsx`, `OmniboxPopovers.tsx`, `ShieldsPanel.tsx`, `AppearanceStudio.tsx` (`dwok-theme-*.json`), `PasswordVaultPopover.tsx`, `PasswordVaultSection.tsx`, `extensions.ts` / `browserState.ts` (`Dwok Crimson`), `themes.ts`, `bookmarksCodec.ts`, and `browserBridge.ts`.
  - Kept internal CSS variables (`--diynosk-*`), `localStorage` keys (`diynosk_preview_store_v1`), `diynosk://` URLs, theme IDs (`'diynosk-crimson'`), and `metadata.json` intact to preserve saved user state and workspace compatibility.

## 16. Turn 19 Diynosk-Family Dwok Logo Redesign
- **Reference-Aligned Brand Mark (`src/components/browser/DiynoskLogo.tsx`, `public/favicon.svg`):**
  - Redesigned **`DwokLogo`** to sit seamlessly alongside Diynosk's **Vesper** and **Animds** icons: a deep matte **obsidian squircle** (`#141219` → `#0A090D` → `#060508`) with a faint radial crimson-rust core aura, precision hairline bevel rim, bold **blush-rose → crimson → rust-vermilion `D`** (`#FDA4AF` → `#F43F5E` → `#E11D48` → `#EA5824`), and a tapered **white-to-rose orbital blade** cutting diagonally across the `D` using an exact SVG `<mask>` negative-space cutout.
  - Adapts dynamically to custom theme accent colors while preserving the signature matte obsidian squircle tile.
  - Synced identical SVG markup to `/public/favicon.svg` and refined logo sizing in `WindowChrome.tsx` (`19px`) and `NewTabPage.tsx` (`32px`).

## 17. Turn 20 Celestial Rose-Obsidian Dwok Compass-Star Logo
- **Final Logo Refinement (`src/components/browser/DiynoskLogo.tsx`, `public/favicon.svg`):**
  - Replaced the `D` + swoosh mark with a **`64×64` precision-grid celestial compass-star emblem** matching the user's exact reference aesthetic: deep matte obsidian-plum squircle (`#110D10` → `#060406`), subtle rose hairline rim, silky blush-rose to crimson vertical gradient (`#FFE2E7` → `#FB7185` → `#E11D48`), subtle two-tone sculptural compass facets, obsidian diamond-eye aperture with luminous dot core, masked dashed outer meridian ring, split back/front tilted orbital ellipse, mathematically placed satellite node (`17.1, 45.2`), and upper-right companion sparkle.
  - Adapts dynamically to custom theme accents while keeping the matte obsidian squircle.

## 18. Turn 21 Original Dwok Compass-Lens Browser Logo
- **Distinct Brand Identity (`src/components/browser/DiynoskLogo.tsx`, `public/favicon.svg`):**
  - Clarified from user screenshot that the celestial star mark belongs to **Diynosk AI**. Replaced it with an **original browser emblem** for **Dwok** in the same Diynosk family finish: matte obsidian-plum squircle (`#120D10` → `#060406`), faint rose rim & cardinal tick bezel, sculpted blush-rose-to-crimson globe ring (`r=17.2`), exact SVG `<mask>` split around a **4-facet tilted navigation compass needle**, obsidian pivot ring, and luminous center core dot.
  - Adapts dynamically to custom theme accent colors and stays crisp from 16px titlebar size to launcher scale.

## 19. Turn 22 Shell Dropdowns, Resizable Split View & NTP Customize
- **Zero Native `<select>` Dropdowns Across Browser Shell (`src/components/browser/BrowserDrawer.tsx`):**
  - Replaced all 7 remaining OS-native `<select>` controls inside `BrowserDrawer.tsx` (Search Engine, Startup, Profile Mode & Platform, Fingerprint Mode, Site Rule Mode, Proxy Mode) with theme-matched `SelectMenu`.
- **Resizable Split View & Swap Panes (`src/components/browser/WebContentView.tsx`, `BrowserShell.tsx`):**
  - Replaced the static 50/50 split grid with a smooth pointer-drag vertical divider (`25%`–`75%` clamped, keyboard `ArrowLeft`/`ArrowRight`/`Enter` accessible, double-click resets to `50/50`, live `%` badge while dragging, `lg:basis-[var(--split-basis)]` so stacked mobile panes stay balanced).
  - Added an `ArrowLeftRight` **Swap panes** button in the Split View header wired to `onSwapSplit` in `BrowserShell.tsx`.
- **New Tab Quick-Customize (`src/components/browser/NewTabPage.tsx`, `BrowserShell.tsx`):**
  - Added an understated sticky bottom-right **Customize** button on non-private New Tab pages that opens **Settings → Appearance** (`Advanced Appearance Studio`) in one click.
  - Preserved the compass-lens **Dwok** logo and existing `src/utils/*.test.ts` files per user direction.
  - Replaced hand-drawn search engine SVGs in `NewTabPage.tsx` with real official favicons (`search.brave.com`, `duckduckgo.com`, `google.com`, `kagi.com`, `sz=64` with colored monogram offline fallback) and widened the menu to `min-w-[248px]` so every description fits on one crisp line.

## 20. Turn 24 User-Only Extensions Cleanup
- **Removed Pre-Installed Fake Extensions (`src/utils/extensions.ts`, `src/utils/browserState.ts`, `src/components/browser/BrowserShell.tsx`):**
  - Emptied `BUILTIN_EXTENSIONS` (`[]`) and set `createDefaultStore().extensions` to `[]` so the Extensions surface is reserved strictly for real user-installed extensions (Chrome Web Store URL/ID, `.crx`/`.zip`, or unpacked `manifest.json`).
  - Built-in browser capabilities (cookie blocking via `annoyances-cookies` filter list, Reader Mode, dark themes) remain natively in Shields, the toolbar, and Appearance settings instead of posing as extensions.
  - Updated `loadPreviewStore` in `BrowserShell.tsx` to strip legacy persisted `source === 'builtin'` entries on startup while preserving any real user-installed extensions, and replaced remaining `?? BUILTIN_EXTENSIONS` fallbacks with `?? []`.
- **Cleaner Empty States (`src/components/browser/ExtensionsPopover.tsx`, `src/components/browser/SettingsView.tsx`):**
  - Updated `ExtensionsPopover.tsx` when empty to display a quiet `Puzzle` icon, `"No extensions installed"`, `"Install extensions from the Chrome Web Store or load an unpacked folder."`, and an **`Add extensions`** button that closes the popover and opens Settings → Extensions.
  - Updated `SettingsView.tsx` Extensions grid empty state to distinguish `"No extensions installed yet..."` from `"No extensions match your search."`.
- **Verification:** `compile_applet` (`vite build`) and `lint_applet` (`tsc --noEmit`) passed with zero errors.

## 21. Dwok Modern Browser Upgrades (Spaces, Collapsible Sidebar, Peek, Web Panels, Auto-Sleep, Custom Shortcuts & GDPR Cookie Shield)
- **Collapsible Vertical Tabs & Spaces (`src/components/browser/TabSidebar.tsx`, `src/components/browser/BrowserShell.tsx`, `src/types/browser.ts`, `src/utils/browserState.ts`, `src/lib/browserBridge.ts`):**
  - Upgraded `TabSidebar` to a collapsible Arc/Zen-style sidebar (`w-[52px]` icon rail when collapsed, full Space switcher + tab list + panel row + utility footer when expanded).
  - Added three default Spaces (`Personal`, `Work`, `Research`) with color dots; both `WindowChrome` and `TabSidebar` scope visible tabs, `Ctrl+1..9` jumping, cycling, and close-tab fallback to the active Space.
  - Wired `desktopBridge.createTab(url, isPrivate, spaceId)` to pass the active Space into the Tauri backend.
- **Per-Space Isolation on Windows WebView2 (`src-tauri/src/models.rs`, `src-tauri/src/tabs.rs`, `src-tauri/src/commands.rs`, `src-tauri/src/lib.rs`):**
  - Added backwards-compatible `#[serde(default)]` `space_id` on `TabMeta` and `active_space_id` / `cookie_banner_auto_reject` on `BrowserSettings`.
  - Added `sanitize_space_id` (`[a-z0-9-]`, max 32 chars, fallback `"personal"`) and updated `tabs_profile_dir` so `"personal"` preserves `tabs_profile` (existing user sessions) while other Spaces use separate `app_local_data_dir/spaces/<space_id>` WebView2 data directories for real cookie/storage isolation.
- **Peek Link Preview Overlay (`src/components/browser/PeekOverlay.tsx`, `WebContentView.tsx`, `TabContextMenu.tsx`, `BrowserShell.tsx`):**
  - Added a centered frosted `PeekOverlay` (`Open in tab`, `Split` in web preview, `Close`, backdrop dismiss, `Esc` shortcut) triggered via `Alt+Click` / `Eye` button in preview links or `"Peek preview"` in the tab context menu.
  - Included `peekUrl !== null` in the HWND airspace `setOverlayOpen` guard so native WebView2 child tabs hide cleanly on Windows when Peek is open.
- **Smart Tab Sleeping & Side Web Panels (`src/components/browser/BrowserShell.tsx`, `TabSidebar.tsx`, `WebPanelDrawer.tsx`, `SettingsView.tsx`):**
  - Added automatic idle tab sleeping (configurable `5`, `15`, `30`, or `60` minutes under Settings → Performance), skipping active, split, pinned, internal, and excluded host tabs, plus a lightweight `X active · Y sleeping` status footer and one-click `Sleep idle` button in the sidebar. (On Windows WebView2, background tabs continue using `SetMemoryUsageTargetLevel(LOW)` without mixing `TrySuspend`/`Resume`.)
  - Added slide-out `WebPanelDrawer` (`Ctrl+E`) with a local-only zero-network `Notes` scratchpad (`localStorage` key `dwok_panel_notes_v1`), pre-pinned `Vesper` and `Translate` links, and a custom `http://`/`https://` pin form.
- **Customizable Keyboard Shortcuts (`src/utils/shortcuts.ts`, `src/components/browser/ShortcutsSettingsSection.tsx`, `SettingsView.tsx`, `BrowserShell.tsx`):**
  - Added **Settings → Keyboard Shortcuts** with key-recording across 24 actions (`Tabs`, `Navigation`, `View`, `Tools`), live conflict warnings, per-action reset, and `Reset all`. Wired `findShortcutActionForEvent` in `BrowserShell` (skipped while editing bindings) and forwarded `Ctrl+E` (`toggle-panel`) in `src-tauri/src/win_webview2.rs`.
- **Built-in GDPR Cookie Banner Shield (`src-tauri/src/win_webview2.rs`, `src-tauri/src/tabs.rs`, `ShieldsPanel.tsx`, `SettingsView.tsx`):**
  - Added `build_cookie_banner_init_script()` injected exclusively into external child webviews when `adblock_enabled && cookie_banner_auto_reject`. Applies lightweight cosmetic CSS hiding for common CMP containers plus a safe single-pass reject-only clicker (never clicks Accept, no heavy MutationObserver).
  - Added `"Auto-reject & hide cookie banners"` toggle synced with `annoyances-cookies` in both `ShieldsPanel` and `SettingsView`.
- **Honesty & Security Notes:**
  - `src-tauri/src/vault.rs` (OS-keyring + AES-256-GCM password vault) and `src-tauri/capabilities/default.json` (zero-IPC external tabs) remain untouched.
  - No fake Chrome Web Store runtime compatibility or cloud sync was added; Settings → Extensions and WebPanelDrawer honestly explain WebView2 limitations.
  - No new npm or Cargo dependencies were added.
- **Verification Status:**
  - `compile_applet` (`vite build`) and `lint_applet` (`tsc --noEmit`) verified green in the Linux preview environment.
  - Because `rustc`/`cargo` are not installed in this Linux container, run `cargo check` / `cargo test --lib` and full Tauri build verification on Windows CI (`windows-latest`).

## 22. Strict Site Permissions & Windows v0.1.0 Release Setup
- **Strict Deny-by-Default Site Permissions Popup (`src/components/browser/SitePermissionPrompt.tsx`, `BrowserShell.tsx`, `OmniboxPopovers.tsx`, `SettingsView.tsx`, `src/types/browser.ts`, `src/utils/browserState.ts`, `src/lib/browserBridge.ts`):**
  - Expanded `SitePermissionRule` and `resolveSitePermission` to enforce strict deny-by-default across all 6 sensitive capabilities: **Camera**, **Microphone**, **Location**, **Notifications**, **Clipboard read**, and **Screen / Media capture**.
  - Added obsidian-dark `SitePermissionPrompt` anchored beneath the address bar with domain + permission icon/label, **`Block`** and **`Allow`** actions, **`Remember my decision`** selector (`Until I close this site` / `Always` / `Ask every time`), **`Esc`** / close dismissal (defaults to deny), and a quick **`Site Permissions`** link to Settings → Privacy & Security.
  - Tracks session-only grants (`sessionPermissions`) in memory only and automatically revokes them when the last open tab for that origin closes; `SettingsView` lists active session grants separately with one-click **`Revoke`** alongside persisted origin rules.
  - Includes a **`Preview permission prompt…`** trigger in the Site Info popover when running in the browser preview shell so the prompt can be tested without WebView2.
- **Native Windows WebView2 Interception (`src-tauri/src/win_webview2.rs`, `models.rs`, `state.rs`, `tabs.rs`, `commands.rs`, `lib.rs`):**
  - Hooked `ICoreWebView2::add_PermissionRequested` in `attach_tab_webview2_hooks`: checks in-memory `session_permissions` first, then `store.site_permissions`, allows strictly when resolved to `"allow"`, and fails closed (`COREWEBVIEW2_PERMISSION_STATE_DENY` + `SetHandled(true)`) otherwise while emitting `diynosk://permission-requested` to the trusted `shell` webview whenever approval is needed.
  - Added `resolve_permission_request` and `remove_site_permission` Tauri commands, cleared `session_permissions` on last-tab-close (`close_tab_impl`) and `clear_browsing_data`, and kept `src-tauri/capabilities/default.json` locked strictly to `webviews: ["shell"]` (zero IPC on `tab-*` webviews) and `src-tauri/src/vault.rs` untouched.
- **Missing Windows Tauri v2 Release Assets & Branding (`src-tauri/build.rs`, `src-tauri/icons/*`, `src-tauri/tauri.conf.json`, `.github/workflows/release.yml`, `src-tauri/src/lib.rs`, `src-tauri/src/tabs.rs`, `src-tauri/src/win_webview2.rs`):**
  - Added `src-tauri/build.rs` (`tauri_build::build()`).
  - Generated 4x-supersampled Dwok compass-lens icons from `public/favicon.svg`: multi-size `src-tauri/icons/icon.ico` (`16`–`256` px), `32x32.png`, `128x128.png`, `128x128@2x.png`, `icon.png`, and `tray-icon.png`.
  - Updated `src-tauri/tauri.conf.json` (`productName: "Dwok"`, `identifier: "com.dwok.browser"`, full `bundle.icon` array, updater endpoint `https://github.com/dayukas/Dwok/releases/latest/download/latest.json`, and embedded Ed25519 minisign `pubkey`), plus `Dwok` window title and CI release labels.
  - Updated `.github/workflows/release.yml` to run `cargo check --all-targets` and `cargo test --lib -- --nocapture` before building signed NSIS/MSI/updater artifacts.
- **Next Steps to Ship `v0.1.0`:**
  1. In GitHub → **Settings → Secrets and variables → Actions**, add **`TAURI_SIGNING_PRIVATE_KEY`** (provided separately in chat; leave **`TAURI_SIGNING_PRIVATE_KEY_PASSWORD`** empty or omit).
  2. Push changes to `main` and trigger **Build & Release Windows** manually (`workflow_dispatch`) with `publish_release: false` first to confirm `cargo check`, `cargo test --lib`, NSIS/MSI bundling, and updater signing succeed on `windows-latest`.
  3. Run a smoke test of the downloaded artifact on Windows, then re-run (or tag `v0.1.0`) with `publish_release: true` to publish the signed GitHub Release and `latest.json`.

## 23. Turn 25 CI Updater Signing Fix & Dwok Crimson Default
- **GitHub Actions Updater Signing Fix (`.github/workflows/release.yml`):**
  - Fixed `failed to decode secret key: incorrect updater private key password: Key is not encrypted` by adding a pre-build Node inspection step (`Prepare Tauri updater signing configuration`) that unwraps Tauri v2's outer Base64 key wrapper when present and reads the inner minisign header (`kdf_alg` + `kdf_opslimit`/`kdf_memlimit`) without printing any secret material:
    - **Unencrypted key:** omits `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` completely (even if left set in GitHub Secrets) and logs a `::warning::` so the CLI never hits `Key is not encrypted`.
    - **Encrypted key:** passes `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` and fails fast before compiling Rust if the secret is missing.
    - **Unsigned builds:** added optional `sign_updater` input (`default: false`); when disabled or `TAURI_SIGNING_PRIVATE_KEY` is empty, writes a temporary `src-tauri/tauri.unsigned.conf.json` (`{"bundle":{"createUpdaterArtifacts":false}}`) instead of brittle inline `pwsh` JSON quoting, cleans it up in `if: always()`, and omits updater signing cleanly for both artifact-only and release builds.
  - Rotated to a new password-encrypted Tauri v2 signing keypair (public key ID **`25DB6F5E66562259`**) and updated `src-tauri/tauri.conf.json` (`plugins.updater.pubkey`). Private key and password are **never** stored in the repo.
  - Verified the real generated keypair end-to-end with `@tauri-apps/cli` (`tauri signer sign` succeeds with the password, fails without/wrong password) and verified the workflow detector returns `SIGN_UPDATER=true, KEY_IS_ENCRYPTED=true` with password and fails fast without it.
- **Dwok Crimson Default Theme (`index.html`, `src/components/browser/BrowserDrawer.tsx`):**
  - Confirmed `diynosk-crimson` (`Dwok Crimson` — `"Obsidian & crimson"`, `#09090d` background, `#C81E45` accent) is the default across `src/utils/browserState.ts`, `src/utils/themes.ts`, `src/utils/extensions.ts`, `src/index.css`, and `src-tauri/src/models.rs`.
  - Added `data-theme="diynosk-crimson"` to `<html>` in `index.html` to eliminate flash of wrong theme before hydration.
  - Added `Dwok Crimson` as the primary (`col-span-2`) theme option inside `BrowserDrawer.tsx`'s quick settings panel (resets accent to `#C81E45` when selected).
- **Verification:**
  - `compile_applet` (`vite build`) and `lint_applet` (`tsc --noEmit`) passed with zero errors.
  - Headless Chromium check (`1440x900`) confirmed fresh-load `data-theme="diynosk-crimson"`, `--diynosk-accent: #c81e45`, `--diynosk-bg: #09090d`, 0 console errors, 0 horizontal overflow, and `Dwok Crimson` (`Obsidian & crimson`) active in Settings → Appearance.
  - `npx --yes tsx --test src/utils/*.test.ts` passed **48/48** after aligning the 2 stale assertions (`showDownloadsButton` contextual default from Turn 14 and empty user-only `BUILTIN_EXTENSIONS` from Turn 24).
  - Next step: update **both** `TAURI_SIGNING_PRIVATE_KEY` and `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` in GitHub → **Settings → Secrets and variables → Actions**, push the updated `src-tauri/tauri.conf.json` and `.github/workflows/release.yml`, and run the Windows workflow.

## 24. Turn 26 Clean Bars, Real Favicons, Session Restore, Last-Tab Exit, Sign-In & Brave Features
- **Clean Bars & Zero Test Seeds (`src-tauri/src/models.rs`, `src/utils/browserState.ts`, `src/components/browser/OmniboxBar.tsx`):**
  - Removed all pre-seeded bookmarks (`bm-rust`, `bm-tauri`, `bm-mdn`) and 6 pinned sites from `BrowserStore::default()` in Rust (`models.rs`) so desktop starts empty just like Web preview.
  - Added `'bm-youtube'` to `LEGACY_SEED_BOOKMARK_IDS` in `browserState.ts`.
  - Removed the `"Press Ctrl+D or + to save a bookmark"` placeholder text when the bookmarks bar is empty.
- **Resilient Site Favicons Everywhere (`src/utils/url.ts`, `src/components/browser/SiteFavicon.tsx`, `OmniboxBar.tsx`, `TabIcon.tsx`, `NewTabPage.tsx`, `src-tauri/src/url_utils.rs`):**
  - Added `getFaviconCandidates(url)` (Google S2 `sz=64` → DuckDuckGo `ip3/<host>.ico` → `<origin>/favicon.ico`) and reusable `<SiteFavicon />` component with `referrerPolicy="no-referrer"` and automatic fallback cycling.
  - Replaced hardcoded `<Globe />` icons in bookmarks bar items, bookmark folder menus, and omnibox autocomplete suggestions (`url`, `bookmark`, `history`), upgraded `TabIcon.tsx` and `NewTabPage.tsx`, and updated Rust `favicon_url_for` to return Google S2 `sz=64`.
- **Brave-Style Session Restore & Last-Tab Exit (`src-tauri/src/models.rs`, `tabs.rs`, `lib.rs`, `src/utils/browserState.ts`, `BrowserShell.tsx`, `SettingsView.tsx`, `BrowserDrawer.tsx`):**
  - Defaulted `startupBehavior` to `'restore'` across Web and Rust (`BrowserSettings` + `BrowserStore.session_tabs` / `session_active_index`), persisting non-private open tabs on tab lifecycle events and `WindowEvent::CloseRequested` and restoring them on startup.
  - Added `closeWindowOnLastTab` (default `true`): closing the final tab exits the `main` window cleanly on desktop (clearing saved session) and displays a clean `"Dwok window closed"` screen with `"Open new window"` / `"Reopen last tab"` actions in Web preview.
- **Google Sign-In Diagnostics & Inline Errors (`src/lib/googleAuth.ts`, `BrowserShell.tsx`, `SettingsView.tsx`):**
  - Added `formatGoogleAuthError(err)` mapping exact Firebase Auth codes (`auth/popup-blocked`, `auth/popup-closed-by-user`, `auth/unauthorized-domain` naming the exact host, `auth/operation-not-allowed`, `auth/network-request-failed`, `auth/internal-error`), prevented concurrent popup calls, and enabled `auth.useDeviceLanguage()`.
  - Rendered `gmailError` inline with a **Retry** button inside the signed-out **Google Account & Gmail** card (previously it only rendered when already signed in).
- **Top Brave Features Added (`src/types/browser.ts`, `src/utils/url.ts`, `BrowserShell.tsx`, `ShieldsPanel.tsx`, `SettingsView.tsx`, `src-tauri/src/tabs.rs`):**
  - **De-AMP direct URLs** (`deAmpUrl`, default ON): bypasses Google AMP viewer/cache wrappers and `?amp=1` flags while preserving functional query params and hash (also chained into `getCleanUrl`).
  - **Forgetful Browsing** (global toggle in Settings → Shields + per-site toggle in Shields panel): clears a site's session permissions and history entries when closing its last open tab (both Web preview and Rust `close_tab_impl`).
  - **Speedreader auto-distill** (`speedreaderAutoEnabled` + `isLikelyArticleUrl`): automatically enables Reader Mode on article and docs pages.
- **Verification:**
  - `npx --yes tsx --test src/utils/*.test.ts`: **45/45 passing** (added `src/utils/url.test.ts` covering favicon candidates, De-AMP query/hash preservation, `getCleanUrl`, and article detection; updated `browserState.test.ts` for new defaults).
  - `compile_applet` (`vite build`) and `lint_applet` (`tsc --noEmit`): 0 errors.
  - Headless Chromium check (`1440×900`): verified spotless empty bookmarks bar, real GitHub Octocat favicon rendering (`complete: true, naturalWidth: 32`), multi-tab session restore across page reload (`github.com` + `rust-lang.org` with live icons), Shields & Settings toggles, and `"Dwok window closed"` screen on closing the last tab, with 0 console errors.
  - **Windows CI Pending:** `rustc`/`cargo` are unavailable in this Linux container; run `cargo check --all-targets` and `cargo test --lib` on `windows-latest` to verify the Rust session-restore, Forgetful Browsing, and `models.rs` changes.
  - **Firebase Authorized Domain Note:** If Google Sign-In shows `auth/unauthorized-domain` on a preview URL or `tauri.localhost`, add that exact hostname under **Firebase Console → Authentication → Settings → Authorized domains**.

## 25. Turn 27 Browser Power-User Enhancements & Session Hardening
- **One-Click Site Shred & Forgetful Sites Manager (`ShieldsPanel.tsx`, `SettingsView.tsx`, `BrowserShell.tsx`):**
  - Added **`Shred <host> data & close tabs`** inside the Shields panel (and **`Forget site data & close`** in the Tab Context Menu), clearing history, site permissions, paused Shields state, site rules, and recently-closed matches for that host while closing all its open tabs (honoring `closeWindowOnLastTab`).
  - Added the **Sites forgotten on close** (`forgetfulHosts`) list editor (add/remove host chips) and **Speedreader skipped sites** chip list under Settings → **Shields & Ad Blocker**.
- **Tab History Menu, Site Info & Recently Closed (`OmniboxBar.tsx`, `OmniboxPopovers.tsx`, `BrowserShell.tsx`):**
  - Added right-click **Back / Forward tab history dropdown** showing real entries with `<SiteFavicon />` and instant history jump (`handleJumpToHistoryIndex`), closing cleanly on `Escape` or outside click/right-click.
  - Added **Copy clean link** directly inside the **Site Info** popover header (non-internal pages).
  - Added a compact **Recently closed** quick list (up to 3 items with `<SiteFavicon />`) directly under `Reopen closed tab` inside the 3-dot Menu.
- **Tab Context Menu & Reader Mode Polish (`TabContextMenu.tsx`, `WebContentView.tsx`, `BrowserShell.tsx`, `src/utils/browserState.ts`, `src-tauri/src/models.rs`):**
  - Upgraded the Tab Context Menu with **Copy clean link**, **Close group tabs** (when in a group), **Move to space** submenu, and **Forget site data & close**.
  - Upgraded Reader Mode with reading time estimate (`· N min read` via `estimateReadingMinutes`), **Wide / Narrow** column toggle, **Print** button, and per-site **`Skip site` / `Auto off`** Speedreader exclusion toggle (`speedreaderExcludedHosts`, mirrored as `speedreader_excluded_hosts` in Rust `BrowserSettings`).
  - Hardened session restore with `sanitizeRestoredSession` (filters private/non-http(s) URLs, deduplicates tab/group IDs, cleans dangling `groupId`/`activeTabId`, and persists/restores `activeSpaceId`).
- **Verification:**
  - `npx --yes tsx --test src/utils/*.test.ts`: **48/48 passing** (added unit tests for `sanitizeRestoredSession`, `toggleHostInList`, and `estimateReadingMinutes`).
  - `compile_applet` (`vite build`) and `lint_applet` (`tsc --noEmit`): 0 errors (verified again after the `Escape` dismissal fix in `OmniboxBar.tsx` and `activeSpaceId` restore sync).
  - Headless Chromium (`1440×900`): verified Back history dropdown with live Rust favicon, Reader Mode bar (`1 min read`, `Wide`, `Print`, `Skip site` → `Auto off` toast), Site Info `Copy clean link`, Shields `Shred v2.tauri.app data & close tabs`, Tab Context Menu (`Copy clean link`, `Move to space`, `Forget site data & close`), 3-dot Menu `Recently closed`, and Settings → Shields `Sites forgotten on close` live host addition, with 0 console errors. Caught and fixed `Escape` key dismissal on the Back/Forward history dropdown.
  - **Windows CI Pending:** `rustc`/`cargo` are unavailable in this Linux container; run `cargo check --all-targets` and `cargo test --lib` on `windows-latest` to verify `speedreader_excluded_hosts` in `src-tauri/src/models.rs`.

## 26. Turn 28 Desktop & Web App Icon Parity, Offline QR Code & Browser Utilities
- **New Dwok Compass-Lens App Icon Set (`src-tauri/icons/*`, `public/*`, `public/manifest.webmanifest`, `index.html`):**
  - Rendered the exact `public/favicon.svg` mark via headless Chromium (preserving SVG gradients, negative-space `<mask>`, and transparent squircle corners) into `src-tauri/icons/icon.png` (`512×512`) and generated crisp Lanczos-resized desktop icons: `32x32.png`, `128x128.png`, `128x128@2x.png` (`256×256`), and a genuine multi-size Vista+ Windows `icon.ico` (16, 32, 48, 64, 128, and 256 px PNG frames) matching `src-tauri/tauri.conf.json`.
  - Added web/PWA icons (`public/favicon-32x32.png`, `public/apple-touch-icon.png`, `public/icon-192.png`, `public/icon-512.png`), `public/manifest.webmanifest`, and corresponding `<link>`/`<meta name="theme-color">` tags in `index.html`.
  - Synced `accentColor` on `<DwokLogo />` in `SettingsView.tsx`, `DownloadsView.tsx`, and the closed-window state in `BrowserShell.tsx`.
- **Offline QR Code Sharing (`src/components/browser/QrCodeModal.tsx`, `OmniboxPopovers.tsx`, `BrowserShell.tsx`):**
  - Installed `qrcode` (`@types/qrcode`) and added an offline QR code dialog triggered from both **Site Info** and the **3-dot Menu** (automatically strips AMP and tracking params via `getCleanUrl`, supports **Copy link**, **Download** PNG, and `Escape`/backdrop close).
- **Reading List Quick Toggle & History Cleanup (`OmniboxPopovers.tsx`, `BrowserDrawer.tsx`, `BrowserShell.tsx`):**
  - Added a one-click **Save to reading list / Remove from reading list** action in both the **Site Info** header and **3-dot Menu**.
  - Added a per-host **Delete all history from `<host>`** trash action next to entries in the **History** drawer.
- **Verification:**
  - `npx --yes tsx --test src/utils/*.test.ts`: **48/48 passing**.
  - `compile_applet` (`vite build`) and `lint_applet` (`tsc --noEmit`): 0 errors.
  - Headless Chromium (`1440×900`): verified all 6 new icon/manifest routes load cleanly, Back history dropdown closes cleanly on `Escape`, offline QR code modal strips `?utm_source=test` and renders a crisp scannable QR image, Reading List quick toggle works inside Site Info, and History drawer shows the per-host delete action (`v2.tauri.app`) with 0 console errors or warnings.
  - **Windows CI Note:** `src-tauri/icons/` now contains all required Tauri v2 bundle icons (`32x32.png`, `128x128.png`, `128x128@2x.png`, `icon.ico`, `icon.png`); verify desktop bundling (`cargo check --all-targets`, `cargo test --lib`, NSIS/MSI) on `windows-latest`.


## 27. Ten Everyday Browser Essentials (Turn 29)

- **Added 10 missing browser features (zero duplicates with existing `Ctrl+1..9`, middle-click close, and tab mute toggles):**
  1. **Find in Page options & match stepper** (`src/components/browser/FindInPageBar.tsx`, `src/components/browser/WebContentView.tsx`, `src/utils/browserState.ts`): added **Match case (`Aa`)**, **Whole word (`W`)**, and **`1 / N` match stepper** with matching preview highlight support.
  2. **Omnibox `Alt+Enter` open in new tab** (`src/components/browser/OmniboxBar.tsx`, `src/components/browser/BrowserShell.tsx`): supports opening typed URLs, search bangs, or highlighted suggestions in a new tab.
  3. **Close duplicate tabs** (`findDuplicateTabIds` in `src/utils/browserState.ts` → `TabContextMenu.tsx`, `OmniboxPopovers.tsx`, `BrowserShell.tsx`): removes redundant non-pinned/non-active duplicate tabs with live count badge.
  4. **Copy all open tab URLs** (`formatAllTabUrls` → `OmniboxPopovers.tsx`, `BrowserShell.tsx`): copies deduplicated, tracking-stripped URLs of open non-private web tabs.
  5. **Named tab sessions** (`SavedSession`, `SAVED_SESSIONS_KEY`, new `src/components/browser/SessionsModal.tsx`): save current web tabs under a name, restore (**Open** or **Replace**), and delete saved sessions locally.
  6. **Tab group rename, recolor & ungroup all** (`src/components/browser/TabContextMenu.tsx`, `src/components/browser/BrowserShell.tsx`): inline group editor with name input, 6 color swatches, and one-click **Ungroup all**.
  7. **Export & import settings backup (`.json`)** (`buildSettingsBackupPayload`, `sanitizeSettingsBackup` → `SettingsView.tsx` About & Reset → **Backup & Restore**): portable secret-free JSON backup of preferences, bookmarks, and pinned shortcuts (no passwords or OAuth tokens).
  8. **Mute other tabs & unmute all tabs** (`src/components/browser/TabContextMenu.tsx`, `src/components/browser/BrowserShell.tsx`): quick audio management across open tabs.
  9. **Offline network status banner** (`src/components/browser/BrowserShell.tsx`): displays a slim offline strip via `navigator.onLine` / `online` / `offline` events.
  10. **Paste & go** (`src/components/browser/OmniboxPopovers.tsx`, `src/components/browser/BrowserShell.tsx`): reads clipboard URL or search text and navigates cleanly, with a graceful focus fallback if clipboard read is blocked.
- **Verification:**
  - `npx --yes tsx --test src/utils/*.test.ts`: **52/52 passing**.
  - `compile_applet` (`vite build`) and `lint_applet` (`tsc --noEmit`): 0 errors.
  - Headless Chromium (`1440×900`): verified `Alt+Enter` new tab navigation, Find in Page (`1 / 3` → `2 / 3` → Match case `Aa` → `0 / 0`), tab duplication + **Close duplicate tabs 1**, **Saved sessions…** save flow, **Edit group (Docs)…** / **Ungroup all**, **Mute other tabs**, and **Settings → About & Reset → Backup & Restore**, with **0 console errors and 0 warnings**.
  - **Windows CI Note:** `rustc`/`cargo` are not installed in this Linux container; verify native desktop compilation and tests (`cargo check --all-targets`, `cargo test --lib`, NSIS/MSI bundling) on `windows-latest`.

## 28. Ten More Power-User Browser Essentials (Turn 30)

- **Added 10 more real-browser features with unit tests and browser verification:**
  1. **Omnibox instant calculator** (`src/utils/calculator.ts`, `src/utils/calculator.test.ts`, `src/utils/browserState.ts`, `src/components/browser/OmniboxBar.tsx`): safe recursive-descent arithmetic parser (`+`, `-`, `*`, `/`, `^`, `%`, parentheses, and `X% of Y`) with zero `eval`/`Function`; shows an `= Result` row in omnibox suggestions that copies the result on select/Enter.
  2. **Bookmark folder "Open all in new tabs"** (`src/components/browser/OmniboxBar.tsx`, `src/components/browser/BrowserShell.tsx`): adds **Open all in new tabs** with count badge at the bottom of bookmark bar folder menus when a folder holds 2+ items.
  3. **Bookmark all open tabs** (`collectUniqueBookmarkableTabs` in `src/utils/browserState.ts` → `OmniboxPopovers.tsx`, `BrowserShell.tsx`): saves all unique non-internal, non-private open web tabs into a dated `Open Tabs (YYYY-MM-DD)` bookmark folder.
  4. **Close tabs to the left** (`closeTabsToLeft` in `src/utils/browserState.ts` → `TabContextMenu.tsx`, `BrowserShell.tsx`): closes unpinned tabs to the left of the context-clicked tab while keeping pinned tabs and remaining tabs intact.
  5. **Sort tabs by domain** (`sortTabsByDomain` in `src/utils/browserState.ts` → `TabContextMenu.tsx`, `OmniboxPopovers.tsx`, `BrowserShell.tsx`): groups pinned tabs first, sorts web tabs alphabetically by host then title, and keeps internal tabs at the end.
  6. **Reload all tabs** (`TabContextMenu.tsx`, `OmniboxPopovers.tsx`, `BrowserShell.tsx`): triggers reload across all open web tabs.
  7. **Copy link as Markdown** (`formatMarkdownLink` in `src/utils/browserState.ts` → `TabContextMenu.tsx`, `OmniboxPopovers.tsx`, `BrowserShell.tsx`): copies `[Title](clean-url)` with escaped brackets and tracking parameters stripped.
  8. **Reopen tab in private tab** (`TabContextMenu.tsx`, `BrowserShell.tsx`): launches the selected tab's URL inside a fresh private tab.
  9. **Per-tab auto-reload timer (`Off`, `30s`, `1m`, `5m`)** (`TabContextMenu.tsx`, `BrowserShell.tsx`): configurable periodic reload interval per tab with interval cleanup on update/unmount.
  10. **Floating "Back to top" button & Escape folder dismiss** (`src/components/browser/WebContentView.tsx`, `src/components/browser/OmniboxBar.tsx`): displays a floating scroll-to-top button once a page pane scrolls past `200px`, and closes open bookmark bar folders cleanly on `Escape`.
- **Verification:**
  - `npx --yes tsx --test src/utils/*.test.ts`: **59/59 passing** (52 existing + 7 new tests).
  - `compile_applet` (`vite build`) and `lint_applet` (`tsc --noEmit`): 0 errors.
  - Headless Chromium (`1440×900`): verified omnibox calculator (`15% of 240` → `= 36`), **Bookmark all open tabs** creating `Open Tabs (2026-12-28)` folder with **Open all in new tabs 2**, **Copy link as Markdown**, **Reopen in private tab**, **Auto-reload**, **Close tabs to the left**, **Reload all tabs**, and **Sort tabs by domain** (`rust-lang.org`, `v2.tauri.app`, `New Tab`) with **0 console errors and 0 warnings**.
  - **Windows CI Note:** `rustc`/`cargo` are not installed in this Linux container; run native desktop checks (`cargo check --all-targets`, `cargo test --lib`, NSIS/MSI bundling) on `windows-latest`.
