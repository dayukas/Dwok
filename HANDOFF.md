# Diynosk Browser — Living Handoff

> **Maintenance Rule:** Automatically update this file at the end of every session or meaningful feature, fix, or release so any account can resume instantly without losing context. **NEVER write secret values, private keys, tokens, or cookies here.**

## 1. Project Overview
- **Product:** **Diynosk** — fast, lightweight, obsidian-dark desktop web browser inspired by Arc and Zen Browser.
- **Current Version:** `0.1.0` (`package.json`, `src-tauri/Cargo.toml`, `src-tauri/tauri.conf.json`).
- **Repository URL:** `TBD — replace YOUR_GITHUB_USER/diynosk-browser in src-tauri/tauri.conf.json -> plugins.updater.endpoints`.
- **Target Platforms:**
  - **Primary:** Windows 10/11 desktop (`Tauri v2` + `Rust` + `WebView2`, signed NSIS `.exe` + WiX `.msi`).
  - **Preview:** Web browser (`Vite` + `React 19` + `TypeScript` + `Tailwind v4`) with interactive mock navigation, `localStorage` persistence, and live shell/UI testing.
- **Strategic Engine Decision (Research Summary):**
  - **Now (MVP / Production):** **Tauri v2 + Wry (WebView2)** — ~10–15 MB installers, OS-patched Chromium engine, 100% web compatibility, capability-scoped Rust IPC.
  - **Not CEF/Electron:** 100–200 MB+ bundle bloat and manual zero-day Chromium patching overhead.
  - **Future R&D Path:** Evaluate **Servo / Verso** only after MVP stability if dropping the WebView2 dependency becomes a priority. Avoid hand-rolled HTML/CSS engines for general browsing.

## 2. Architecture & Important Files

### Rust / Tauri v2 Backend (`src-tauri/`)
| File | Responsibility |
| --- | --- |
| `Cargo.toml` | `tauri = { version = "2", features = ["unstable"] }` (required for `Window::add_child`), `tauri-plugin-single-instance`, `tauri-plugin-updater`, `tauri-plugin-process`, lean release profile (`lto = true`, `opt-level = "s"`, `strip = true`). |
| `tauri.conf.json` | App ID `com.diynosk.browser`, `windows: []` (created in `lib.rs`), `createUpdaterArtifacts: true`, NSIS + MSI targets, `icon.ico`, updater `pubkey` & `endpoints`, strict CSP. |
| `capabilities/default.json` | Grants IPC privileges **exclusively** to `webviews: ["shell"]`. External tab webviews (`tab-*`) get **zero** Tauri permissions. |
| `src/lib.rs` | Registers `single-instance` first, `updater`, `process`. Spawns frameless `main` `Window` + `shell` child webview (`.auto_resize()`) off a worker thread to prevent Windows setup deadlocks. |
| `src/commands.rs` | All `#[tauri::command]` handlers. Tab lifecycle commands (`create_tab`, `close_tab`, `switch_tab`, `navigate_tab`, `tab_go_home`) are `async fn` to avoid Windows WebView2 STA deadlocks. |
| `src/tabs.rs` | Multi-webview manager (`Window::add_child`, `LogicalPosition`/`LogicalSize`, `show`/`hide`/`close`), `on_navigation` (protocol guard + adblock), `on_document_title_changed`, `on_page_load`, `on_download`. Uses `EventTarget::webview("shell")`. |
| `src/state.rs` | `AppState(Mutex<RuntimeState>)` — all `MutexGuard` locks are scoped in short blocks and dropped before any Tauri/WebView/IO call. |
| `src/url_utils.rs` | Omnibox resolver (`http`/`https` allowlist, blocks `javascript:`, `file:`, `data:`, `vbscript:`) + unit tests. |
| `src/adblock.rs` | Subdomain-safe domain/host blocker (built-in tracker list + custom rules) + unit tests. |
| `src/storage.rs` | Atomic local-only JSON store (`<app_data_dir>/diynosk_store.json`) via temp write + rename. |
| `src/models.rs` | Serde models (`camelCase`) synced 1:1 with `src/types/browser.ts`. |
| `icons/` | Multi-size Windows `icon.ico`, `32x32.png`, `128x128.png`, `128x128@2x.png`, `icon.png`, `icon.icns`, Appx logos. |

### React Frontend (`src/`)
| File | Responsibility |
| --- | --- |
| `src/components/browser/BrowserShell.tsx` | State orchestration, keyboard shortcuts (`Ctrl+T/W/L/R/B/H/D`, `Ctrl+Tab`, `Escape`), dual-mode Tauri vs `localStorage` preview, accurate preview tracker counts. |
| `src/components/browser/WindowChrome.tsx` | Custom frameless titlebar (`data-tauri-drag-region`), Windows min/max/close, optional horizontal top tab bar. |
| `src/components/browser/TabSidebar.tsx` | Arc/Zen-inspired collapsible vertical tab rail + utility dock (`Bookmarks`, `History`, `Downloads`, `Settings`). |
| `src/components/browser/OmniboxBar.tsx` | Back/Forward/Reload/Home, smart URL/search input, TLS lock, Bookmark star, Ad-Shield toggle, topbar drawer shortcuts, loading hairline. |
| `src/components/browser/NewTabPage.tsx` | Minimal obsidian New Tab page: clock, search bar, pinned sites CRUD, accent color swatches, blocked tracker counter. |
| `src/components/browser/WebContentView.tsx` | Measures viewport via `ResizeObserver` and calls `sync_content_bounds` on desktop; renders interactive preview pages on web. |
| `src/components/browser/BrowserDrawer.tsx` | Slide-over panel: Bookmarks, History (filter/clear), Downloads, Settings (theme, accent, layout, search engine, homepage, adblock rules, **Check for Updates** showing `v0.1.0`). |
| `src/lib/browserBridge.ts` | Runtime bridge (`window.__TAURI_INTERNALS__`), IPC wrappers, event listeners, `@tauri-apps/plugin-updater` + `@tauri-apps/plugin-process`. |
| `src/utils/url.ts`, `adblock.ts`, `browserState.ts` | Pure logic modules covered by `node:test` suites (`*.test.ts`). |

### CI/CD
- `.github/workflows/release.yml`: Manual `workflow_dispatch` on `windows-latest` with `version` (SemVer like `v0.1.0`) and `publish_release` toggle. Uses `oven-sh/setup-bun@v2` (with `npm install --include=optional` fallback), BOM-free Node version stamping, `cargo test`, `tauri-apps/tauri-action@v0` (`updaterJsonPreferNsis: true`), and artifact upload.

## 3. Current Status & Next Steps

### Completed & Verified (This Container)
- Complete `src-tauri/` Tauri v2 + Rust multi-webview backend (updated to `async fn` tab commands + worker-thread window setup + `.auto_resize()` on `shell`).
- Obsidian-dark / Pure-black browser shell & New Tab page with working dual-mode web preview.
- 18/18 unit tests passing (`url`, `adblock`, legacy utility tests), `tsc --noEmit` clean, Vite build clean, verified in headless Chromium (New Tab, navigation, tabs, topbar/sidebar, Pure Black, Settings/Update UI, adblock guard, zero console errors/broken images).
- Genuine Tauri v2 (`tauri-cli 2.13.1`) Ed25519 minisign updater keypair generated (`pubkey` in `tauri.conf.json`, zero private `.key` files on disk/repo).
- Multi-size Windows `icon.ico` + PNG icons generated from bespoke Diynosk `D` icon.

### Pending (Requires Windows CI / GitHub Repo)
- `rustc`/`cargo` and WebView2 are **not** available in this Linux container, so `cargo test` and native Windows bundling have not executed yet.
- **Exact Next Steps:**
  1. Push repo to GitHub and replace `YOUR_GITHUB_USER/diynosk-browser` in `src-tauri/tauri.conf.json`.
  2. Add repository secret `TAURI_SIGNING_PRIVATE_KEY` (leave password secret empty unless rotated).
  3. Trigger Actions → **Release Windows Browser (Tauri v2)** with `v0.1.0` (`publish_release: false` first to confirm compilation & `cargo test`, then `true` to publish `latest.json` + `.sig` + `.exe` + `.msi`).
  4. Smoke-test on Windows: multi-tab WebView2 positioning during maximize/DPI changes, downloads, bookmarks/history persistence, `Ctrl+Tab`, single-instance focus, and live updater check.
  5. **Recommended v0.2 Upgrade:** Add true sub-resource ad/tracker blocking on Windows via `webview2-com` (`AddWebResourceRequestedFilter` + `add_WebResourceRequested` returning empty 403/204 `ICoreWebView2WebResourceResponse`).

## 4. Known Bugs, Gotchas & CI/Build Lessons Learned
- **Windows `add_child` Sync Deadlock:** Calling `Window::add_child` inside a synchronous `#[tauri::command]` or blocking `.setup()` hook can deadlock WebView2's COM STA thread. Keep tab creation/navigation commands `async fn` and spawn initial window setup on a worker thread.
- **WebView2 HWND Airspace:** Native child WebView2 HWNDs always paint above HTML/CSS overlays. Always hide them (`set_overlay_open(true)`) whenever React drawers/modals open.
- **Resizing / DPI Drift:** Use `.auto_resize()` on `shell` AND recompute logical coordinates from `PhysicalSize / scale_factor` on `WindowEvent::Resized` + `ResizeObserver`.
- **Installer Type Consistency:** `tauri-action` sets `updaterJsonPreferNsis: true` so `latest.json` anchors on NSIS `-setup.exe`. Users cannot auto-update across NSIS ↔ MSI.
- **Silent Missing `.sig` Files:** If `TAURI_SIGNING_PRIVATE_KEY` is missing during `tauri build`, builds succeed without `.sig` files when `createUpdaterArtifacts: true` is bypassed. Always ensure the secret is mapped for release runs. (Use v2 name `TAURI_SIGNING_PRIVATE_KEY`, **not** legacy v1 `TAURI_PRIVATE_KEY`.)
- **Windows UTF-8 BOM Trap:** PowerShell 5.1 `Set-Content -Encoding UTF8` inserts a BOM that breaks `serde_json`/`Cargo.toml`. Keep version stamping in `node -e`.
- **`workflow_dispatch` Tagging:** Always validate `^v\d+\.\d+\.\d+(-...)?$` and pass explicit `tagName` to `tauri-action`.

## 5. Secrets & Deployment Checklist (Names Only)
- `GITHUB_TOKEN` — Built-in Actions token (`permissions: contents: write`) for publishing GitHub Releases.
- `TAURI_SIGNING_PRIVATE_KEY` — Required GitHub Secret containing the Ed25519 minisign private key matching `plugins.updater.pubkey` in `src-tauri/tauri.conf.json`.
- `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` — Optional password secret (empty for the initially generated key).
- `.gitignore` blocks `*.key` (allows `*.key.pub`), `.env*` (except `.env.example`), `src-tauri/target`, and `node_modules`.

## 6. Hard Product Constraints & Preferences
- **Aesthetic:** Minimal obsidian-dark (`#0B0C0F`) / pure-black (`#000000`) Arc/Zen-inspired UI; zero clutter, zero neon slop, customizable accent colors.
- **Privacy:** Local-only persistence on disk (no accounts/cloud telemetry required); built-in ad/tracker blocker configurable on/off.
- **Security:** `http`/`https`-only tab navigation; zero Tauri IPC capabilities exposed to external website tab webviews; never commit private signing keys.
- **DX:** Must compile cleanly via GitHub Actions on `windows-latest` with no local Rust/Node prerequisite.
- **Lightweight:** Keep RAM/CPU overhead minimal; prefer native WebView2 over bundled CEF/Electron.
