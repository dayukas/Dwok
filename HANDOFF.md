# Diynosk Browser — Living Handoff

> **Maintenance Rule:** Automatically update this file at the end of every session or meaningful feature, fix, or release so any account can resume instantly without losing context. **NEVER write secret values, private keys, tokens, or cookies here.**

## 1. Project Overview
- **Product:** **Diynosk** — fast, lightweight, privacy-first Windows desktop web browser with a Brave/Chrome-inspired top-tab desktop shell powered by Tauri v2 + Rust + WebView2.
- **Current Version:** `0.1.0` (`package.json`, `src-tauri/Cargo.toml`, `src-tauri/tauri.conf.json`).
- **Repository URL:** `TBD — replace YOUR_GITHUB_USER/diynosk-browser in src-tauri/tauri.conf.json -> plugins.updater.endpoints`.
- **Target Platforms:**
  - **Primary:** Windows 10/11 desktop (`Tauri v2.12` / `wry 0.57` + `Rust` + `WebView2`, signed NSIS `.exe` + WiX `.msi`).
  - **Preview:** Web browser (`Vite` + `React 19` + `TypeScript` + `Tailwind v4`) with interactive mock navigation, `localStorage` persistence, Split View, Reader Mode, Shields, and live shell/UI testing.
- **Reference Architecture Inspirations:**
  - `RustChrome/RustChrome` — Dual shell/core isolation, zero-trust default-denied site permissions, anti-fingerprinting defaults, semantic multi-theme palette.
  - `addyosmani/rust-browser` — 4-stage render pipeline visibility inside the Engine & Privacy Inspector.
  - `h4ckf0r0day/obscura` — Fingerprint shielding (`standard` / `strict`), named identities/profiles, tracker request stream, low memory usage.

## 2. Architecture & Important Files

### Rust / Tauri v2 Backend (`src-tauri/`)
| File | Responsibility |
| --- | --- |
| `Cargo.toml` | Pinned versions: `tauri ~2.12` (`unstable`), `tauri-build ~2.8`, `tauri-plugin-single-instance 2.5`, `tauri-plugin-updater 2.14`, `tauri-plugin-process 2.4`, `adblock 0.13`, `webview2-com 0.39`, `windows 0.62` (Windows target only), lean release profile (`lto = true`, `opt-level = "s"`, `strip = true`). |
| `tauri.conf.json` | App ID `com.diynosk.browser`, `windows: []` (created in `lib.rs`), `createUpdaterArtifacts: true`, NSIS + MSI targets, `icon.ico`, updater `pubkey` & `endpoints`, strict CSP. |
| `capabilities/default.json` | Grants IPC privileges **exclusively** to `webviews: ["shell"]`. External tab webviews (`tab-*`) receive **zero** Tauri permissions. |
| `src/lib.rs` | Registers `single-instance` first, `updater`, `process`, frameless `main` window (`.shadow(true)`, `.min_inner_size(480.0, 480.0)`), and `shell` child webview. Registers all tab, shield, permission, zoom, mute, pin, reader, find, and clear-data commands. |
| `src/commands.rs` | Async tab commands (`create_tab(url, is_private)`, `close_tab`, `restore_closed_tab`, `switch_tab`, `navigate_tab`), `toggle_pin_tab`, `toggle_mute_tab`, `set_tab_zoom`, `find_in_page`, `apply_reader_mode`, `clear_browsing_data`, `update_site_permission`, `update_settings` (`AdblockRuntime` live reload). |
| `src/tabs.rs` | Multi-webview lifecycle manager: shared `tabs_profile` & isolated `incognito_profile` (`WebviewBuilder::incognito(true)` for private tabs), automatic HTTPS upgrade, `initialization_script` anti-fingerprinting injection, `recently_closed` stack (cap 20), `blocked_logs` ring buffer (cap 150), tab pin sorting, zoom scaling (`webview.set_zoom`), and WebView2 low-RAM idle pool. |
| `src/win_webview2.rs` | `#[cfg(windows)]` COM hooks (plus non-Windows stubs): (1) `AcceleratorKeyPressed` shortcut forwarding (`Ctrl+T/Shift+T/Shift+N/Shift+A/Shift+B/W/L/R/B/H/D/F/+/-/0/\`, `Ctrl(+Shift)+Tab`, `F12`); (2) `WebResourceRequested` + `adblock-rust` blocking + script shield; (3) `ICoreWebView2_19::SetMemoryUsageTargetLevel` (`LOW`/`NORMAL`); (4) `ICoreWebView2_8::SetIsMuted` for per-tab audio muting; (5) `build_fingerprint_init_script` (`standard` / `strict`). |
| `src/win_chrome.rs` | Transparent `WS_CHILD` `WS_EX_LAYERED` maximize overlay (`HTMAXBUTTON`) for native Windows 11 Snap Layouts. |
| `src/adblock.rs` | Thread-safe `AdblockRuntime` wrapping `adblock-rust` `Engine`, supporting both tracker/ad filter sets and optional strict script blocking. |
| `src/models.rs`, `state.rs`, `storage.rs`, `url_utils.rs` | Backwards-compatible serde models (`#[serde(default)]` on new fields), atomic JSON persistence, `http`/`https` allowlist. |

### React Frontend (`src/`)
| File | Responsibility |
| --- | --- |
| `src/components/browser/BrowserShell.tsx` | State orchestration, 19 keyboard shortcuts (`keydown` + `diynosk://shortcut`), HWND overlay tracking (`drawer`, popovers, tab search, find bar), dual desktop/preview persistence (`localStorage`). |
| `src/components/browser/WindowChrome.tsx` | Brave/Chrome integrated top tab strip (`Chrome Dark` default frame merging with toolbar), pinned tab rail, per-tab mute/pin/close controls, `+` / New Private Tab / Tab Search chevron, Win11 Snap Layout caption controls. |
| `src/components/browser/OmniboxBar.tsx` | Chrome/Brave pill omnibox, Site Info & Permissions lock trigger, Zoom indicator, Reader Mode & Bookmark Star buttons, Shields counter button, Split View, Find, Profile badge, 3-dot Chromium menu, and toggleable Bookmarks Bar (`Ctrl+Shift+B`). |
| `src/components/browser/OmniboxPopovers.tsx` | Interactive popovers for **Diynosk Shields** (tracker toggle, fingerprint mode, HTTPS upgrade, block scripts), **Zero-Trust Site Permissions** (camera/mic/location/notifications default `deny`), **Zoom Controls**, **Browser Identity Profiles**, and **Chromium 3-Dot Menu**. |
| `src/components/browser/NewTabPage.tsx` | Clean Brave/Chrome New Tab page: shields counter, New Private Tab launch, search bar with engine selector, 7-item centered circular Speed Dial tiles + shortcut creator, and theme/accent footer (`Chrome Dark`, `Obsidian`, `Pure Black`, `Light`). |
| `src/components/browser/WebContentView.tsx` | Child WebView2 bounds reporter (`ResizeObserver`) + web preview supporting **Split View** side-by-side panes, **Reader Mode**, **Zoom scaling**, and **Find-in-Page** highlight markers. |
| `src/components/browser/FindInPageBar.tsx` & `TabSearchModal.tsx` | Floating `Ctrl+F` find bar and `Ctrl+Shift+A` tab switcher + closed tab reopener. |
| `src/components/browser/BrowserDrawer.tsx` | Bookmarks, History, Downloads, **Engine & Privacy Inspector (`F12`)** (live blocked request stream + 4-stage pipeline), Keyboard Shortcuts, and Settings (themes, topbar/sidebar, bookmarks bar, profiles, shields, **Clear Browsing Data**, **Check for Updates `v0.1.0`**). |
| `src/utils/*.test.ts` | 15 `node:test` unit tests covering URL resolution, HTTPS upgrades, adblock rules, zoom clamping/stepping, pinned sorting, tab cycling, site permissions, and find counting. |

### CI/CD
- `.github/workflows/release.yml`: Manual `workflow_dispatch` on `windows-latest` with SemVer tag (`v0.1.0`) and `publish_release` toggle. Runs `bun install --frozen-lockfile` (with automatic `bun install` fallback if lockfile drifts), BOM-free Node version stamping, `bun run lint`, `bun run build`, `cargo test`, **`tauri-apps/tauri-action@v1`** (`updaterJsonPreferNsis: true`), and `upload-artifact@v4`.

## 3. Current Status & Next Steps

### Completed & Verified (This Container)
- Fixed snapshot revert crash (`package.json`, `index.html`, `src/index.css`, `src/App.tsx`, `.gitignore`) and hardened `.github/workflows/release.yml` + `bun.lock` dependency check.
- Upgraded Rust backend (`models.rs`, `state.rs`, `adblock.rs`, `win_webview2.rs`, `tabs.rs`, `commands.rs`, `lib.rs`) with incognito tabs, tab pinning, audio muting (`ICoreWebView2_8`), page zoom (`set_zoom`), closed tab restore, HTTPS upgrade, anti-fingerprinting injection, site permissions, blocked log ring buffer, and Clear Browsing Data.
- Redesigned UI cleanly in Brave/Chrome style (`chrome-dark` default topbar + `light`, `obsidian`, `pure-black` themes; zero AI slop).
- Verified:
  - `npx --yes tsx --test src/utils/*.test.ts`: **15/15 tests pass**.
  - `compile_applet` (`vite build`) and `lint_applet` (`tsc --noEmit`): **0 errors**.
  - `bun install --frozen-lockfile --dry-run`: **pass**.
  - Live browser verification in Chromium via `playwright-cli`: tested New Tab, URL navigation, Shields popover, Split View + Find in Page, Engine & Privacy Inspector, and Chrome Light theme with **0 console errors** and **0 horizontal overflow**.

### Pending (Requires Windows CI / GitHub Repo)
- `rustc`/`cargo` and WebView2 are **not** installed in this Linux container, so `cargo test`, `win_webview2.rs` / `win_chrome.rs` COM bindings, and `adblock 0.13` compilation must be validated on `windows-latest`.
- **Exact Next Steps:**
  1. Push this workspace to GitHub via the AI Studio GitHub panel and update `YOUR_GITHUB_USER/diynosk-browser` in `src-tauri/tauri.conf.json`.
  2. Add repository secret `TAURI_SIGNING_PRIVATE_KEY` (leave password secret empty unless rotated).
  3. Trigger Actions → **Release Windows Browser (Tauri v2)** with `v0.1.0` (`publish_release: false` first to confirm `cargo test` + Windows COM compilation, then `true` to publish `latest.json` + `.sig` + `.exe` + `.msi`).
  4. Smoke-test on Windows: `Ctrl+T/Shift+T/Shift+N/W/L/R/F/+/-/0/F12` inside external tabs, tab mute/pin/zoom, incognito isolation, sub-resource blocking stream, and Snap Layouts.

## 4. Known Bugs, Gotchas & CI/Build Lessons Learned
- **Crate Version Alignment:** `tauri ~2.12` locks `wry 0.57`, matching `webview2-com 0.39` and `windows 0.62`. Do not bump `windows`/`webview2-com` independently.
- **Do NOT Mix `TrySuspend` and `MemoryUsageTargetLevel`:** Use `MemoryUsageTargetLevel` (`LOW`/`NORMAL`) exclusively.
- **Shared `data_directory` + `additional_browser_args` Rule:** Every tab sharing `tabs_profile` or `incognito_profile` MUST pass the exact same `TAB_BROWSER_ARGS` string to avoid `HRESULT(0x8007134f)`.
- **WebView2 HWND Airspace:** `setOverlayOpen` hides native child WebView2 tabs whenever ANY React drawer, popover, modal, or find bar is open.
- **Windows UTF-8 BOM Trap:** Keep version stamping in `node -e` (never PowerShell 5.1 `Set-Content -Encoding UTF8`).

## 5. Secrets & Deployment Checklist (Names Only)
- `GITHUB_TOKEN` — Built-in Actions token (`permissions: contents: write`).
- `TAURI_SIGNING_PRIVATE_KEY` — Ed25519 minisign private key matching `plugins.updater.pubkey` in `src-tauri/tauri.conf.json`.
- `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` — Optional password secret.
- `.gitignore` blocks `*.key` (allows `*.key.pub`), `.env*` (except `.env.example`), `src-tauri/target`, `.playwright-cli`, and `node_modules/`.

## 6. Hard Product Constraints & Preferences
- **Aesthetic:** Clean Brave/Chrome-inspired top-tab UI (`Chrome Dark` default + `Obsidian`, `Pure Black`, `Chrome Light`); customizable accent colors; zero AI slop or cluttered pills.
- **Privacy:** Local-only persistence; `adblock-rust` tracker blocker; zero-trust default-denied site permissions; incognito isolation; anti-fingerprinting shields; automatic HTTPS upgrade.
- **Security:** `http`/`https`-only navigation; zero Tauri IPC capabilities exposed to external tab webviews; never commit private keys.
- **Lightweight:** Native WebView2 + FlatBuffers `adblock-rust` + `MemoryUsageTargetLevel::LOW` for background tabs.
