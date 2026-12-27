# Diynosk Browser — Living Handoff

> **Maintenance Rule:** Automatically update this file at the end of every session or meaningful feature, fix, or release so any account can resume instantly without losing context. **NEVER write secret values, private keys, tokens, or cookies here.**

## 1. Project Overview
- **Product:** **Diynosk** — fast, lightweight, obsidian-dark desktop web browser inspired by Arc and Zen Browser.
- **Current Version:** `0.1.0` (`package.json`, `src-tauri/Cargo.toml`, `src-tauri/tauri.conf.json`).
- **Repository URL:** `TBD — replace YOUR_GITHUB_USER/diynosk-browser in src-tauri/tauri.conf.json -> plugins.updater.endpoints`.
- **Target Platforms:**
  - **Primary:** Windows 10/11 desktop (`Tauri v2.12` / `wry 0.57` + `Rust` + `WebView2`, signed NSIS `.exe` + WiX `.msi`).
  - **Preview:** Web browser (`Vite` + `React 19` + `TypeScript` + `Tailwind v4`) with interactive mock navigation, `localStorage` persistence, and live shell/UI testing.
- **Strategic Engine Decision:**
  - **Now (MVP / Production):** **Tauri v2 + Wry (WebView2)** — small installers, OS-patched Chromium security, full web compatibility, capability-scoped Rust IPC.
  - **Not CEF/Electron:** Heavy bundle bloat and manual Chromium zero-day patching overhead.
  - **Future R&D Path:** Evaluate **Servo / Verso** (`versotile-org/verso`) only after MVP stability if dropping WebView2 becomes a priority.

## 2. Architecture & Important Files

### Rust / Tauri v2 Backend (`src-tauri/`)
| File | Responsibility |
| --- | --- |
| `Cargo.toml` | Pinned versions: `tauri ~2.12` (`unstable`), `tauri-build ~2.8`, `tauri-plugin-single-instance 2.5`, `tauri-plugin-updater 2.14`, `tauri-plugin-process 2.4`, `adblock 0.13`, `webview2-com 0.39`, `windows 0.62` (Windows target only), lean release profile (`lto = true`, `opt-level = "s"`, `strip = true`). |
| `tauri.conf.json` | App ID `com.diynosk.browser`, `windows: []` (created in `lib.rs`), `createUpdaterArtifacts: true`, NSIS + MSI targets, `icon.ico`, updater `pubkey` & `endpoints`, strict CSP. |
| `capabilities/default.json` | Grants IPC privileges **exclusively** to `webviews: ["shell"]`. External tab webviews (`tab-*`) receive **zero** Tauri permissions. |
| `src/lib.rs` | Registers `single-instance` first, `updater`, `process`. Spawns frameless `main` `Window` (`.shadow(true)`, `.min_inner_size(480.0, 480.0)` for Win11 rounded corners + Snap Layouts) + `shell` child webview (`.auto_resize()`) off a worker thread. Registers `sync_maximize_button_rect`. |
| `src/commands.rs` | All `#[tauri::command]` handlers. Tab lifecycle commands are `async fn` to avoid Windows STA deadlocks. `update_settings` live-updates `AdblockRuntime` without restarting. |
| `src/tabs.rs` | Multi-webview manager (`Window::add_child`, shared `tabs_profile` `data_directory` + identical `TAB_BROWSER_ARGS`, `on_navigation`, `on_new_window` routing `target="_blank"` safely into new tabs, `on_document_title_changed`, `on_page_load`, `on_download`). Calls `attach_tab_webview2_hooks` and toggles `set_webview_memory_low` on visibility changes. Exports `record_blocked_event`. |
| `src/win_webview2.rs` | `#[cfg(windows)]` WebView2 COM hooks (with clean non-Windows stubs): (1) `ICoreWebView2Controller::add_AcceleratorKeyPressed` forwards `Ctrl+T/W/L/R/B/H/D` and `Ctrl(+Shift)+Tab` to `shell` (`diynosk://shortcut`); (2) `AddWebResourceRequestedFilter` + `add_WebResourceRequested` intercepts sub-resource ads/trackers via `adblock-rust` and returns HTTP `403 Blocked`; (3) `ICoreWebView2_19::SetMemoryUsageTargetLevel` sets `LOW` for background tabs / `NORMAL` for active (never mixes `TrySuspend`). |
| `src/win_chrome.rs` | `#[cfg(windows)]` transparent native `WS_CHILD` `WS_EX_LAYERED` overlay (`alpha = 1/255`) positioned over the custom maximize button. Returns `HTMAXBUTTON` on `WM_NCHITTEST` for native Windows 11 Snap Layouts, tracks hover via `TrackMouseEvent` (`diynosk://max-btn-hover`), and toggles maximize on `WM_NCLBUTTONUP`. Zero script injection into external tabs. |
| `src/adblock.rs` | Thread-safe `AdblockRuntime` wrapping Brave's FlatBuffers-backed `adblock-rust` `Engine` (`FilterSet`, `ParseOptions`), recompiling only when custom rules change. Keeps pure `blocked_domain_for_url` fast check + unit tests. |
| `src/state.rs` | `AppState` holds `Mutex<RuntimeState>` (including cached `max_button_rect`) and `AdblockRuntime` (`Arc<RwLock<...>>`). All `MutexGuard` locks are dropped before WebView2/IO calls. |
| `src/url_utils.rs` | Omnibox resolver (`http`/`https` allowlist, blocks `javascript:`, `file:`, `data:`, `vbscript:`) + unit tests. |
| `src/storage.rs` | Atomic local-only JSON store (`<app_data_dir>/diynosk_store.json`) via temp write + rename. |
| `src/models.rs` | Serde models (`camelCase`) synced 1:1 with `src/types/browser.ts`, including `ButtonRect` and `ShortcutEvent`. |
| `icons/` | Multi-size Windows `icon.ico`, `32x32.png`, `128x128.png`, `128x128@2x.png`, `icon.png`, `icon.icns`, Appx logos. |

### React Frontend (`src/`)
| File | Responsibility |
| --- | --- |
| `src/components/browser/BrowserShell.tsx` | State orchestration, shared `runShortcut` handler for both shell `keydown` and forwarded `diynosk://shortcut` events, `diynosk://max-btn-hover` state, dual-mode Tauri vs `localStorage` preview. |
| `src/components/browser/WindowChrome.tsx` | Custom frameless titlebar (`data-tauri-drag-region`), reports maximize button rect via `ResizeObserver` to `sync_maximize_button_rect`, reflects native Snap Layout hover state, optional horizontal top tab bar. |
| `src/components/browser/TabSidebar.tsx` | Arc/Zen-inspired collapsible vertical tab rail + utility dock (`Bookmarks`, `History`, `Downloads`, `Settings`). |
| `src/components/browser/OmniboxBar.tsx` | Back/Forward/Reload/Home, smart URL/search input, TLS lock, Bookmark star, Ad-Shield toggle, topbar drawer shortcuts, loading hairline. |
| `src/components/browser/NewTabPage.tsx` | Minimal obsidian New Tab page: clock, search bar, pinned sites CRUD, accent color swatches, blocked tracker counter. |
| `src/components/browser/WebContentView.tsx` | Measures viewport via `ResizeObserver` and calls `sync_content_bounds` on desktop; renders interactive preview pages on web. |
| `src/components/browser/BrowserDrawer.tsx` | Slide-over panel: Bookmarks, History (filter/clear), Downloads, Settings (theme, accent, layout, search engine, homepage, adblock rules, **Check for Updates** showing `v0.1.0`). |
| `src/lib/browserBridge.ts` | Runtime bridge (`window.__TAURI_INTERNALS__`), IPC wrappers (`syncMaximizeButtonRect`), event listeners (`subscribeShortcut`, `subscribeMaxButtonHover`), `@tauri-apps/plugin-updater` + `@tauri-apps/plugin-process`. |
| `src/types/browser.ts` | Frontend types including `ButtonRect` and `ShortcutAction`. |
| `src/utils/url.ts`, `adblock.ts`, `browserState.ts` | Pure logic modules covered by `node:test` suites (`*.test.ts`). |

### CI/CD
- `.github/workflows/release.yml`: Manual `workflow_dispatch` on `windows-latest` with `version` (SemVer like `v0.1.0`) and `publish_release` toggle. Uses `oven-sh/setup-bun@v2` (with `npm install --include=optional` fallback), BOM-free Node version stamping, `cargo test`, **`tauri-apps/tauri-action@v1`** (`updaterJsonPreferNsis: true`), unsigned artifact fallback when `TAURI_SIGNING_PRIVATE_KEY` is blank, and `upload-artifact@v4`.

## 3. Current Status & Next Steps

### Completed & Verified (This Container)
- Implemented all 6 research-backed architecture upgrades:
  1. Windows `AcceleratorKeyPressed` shortcut forwarding from focused child tabs to `shell`.
  2. `on_new_window` popup/`target="_blank"` handling routed safely into new Diynosk tabs.
  3. Brave `adblock-rust` (`0.13`) engine + WebView2 `WebResourceRequested` sub-resource blocking.
  4. Shared `tabs_profile` `data_directory` + consistent `TAB_BROWSER_ARGS` + `ICoreWebView2_19::SetMemoryUsageTargetLevel` (`LOW` for background tabs, never mixed with `TrySuspend`).
  5. Windows 11 `.shadow(true)` + `.min_inner_size(480.0, 480.0)` + native `HTMAXBUTTON` transparent overlay (`win_chrome.rs`) synced from `WindowChrome.tsx`.
  6. Pinned `Cargo.toml` versions (`tauri ~2.12`, `wry 0.57`, `webview2-com 0.39`, `windows 0.62`), upgraded `tauri-apps/tauri-action@v0` → `@v1`, and removed unused Turn-1 landing page files/assets.
- Genuine Tauri v2 (`tauri-cli 2.13.1`) Ed25519 minisign updater keypair generated (`pubkey` in `tauri.conf.json`, zero private `.key` files on disk/repo).
- Multi-size Windows `icon.ico` + PNG icons generated from bespoke Diynosk `D` icon (`diynosk_app_icon_1798334063600.jpg`).

### Pending (Requires Windows CI / GitHub Repo)
- `rustc`/`cargo` and WebView2 are **not** available in this Linux container, so `cargo test`, `win_webview2.rs` / `win_chrome.rs` COM bindings, and `adblock 0.13` compilation have **not** executed locally yet.
- **Exact Next Steps:**
  1. Push repo to GitHub and replace `YOUR_GITHUB_USER/diynosk-browser` in `src-tauri/tauri.conf.json`.
  2. Add repository secret `TAURI_SIGNING_PRIVATE_KEY` (leave password secret empty unless rotated).
  3. Trigger Actions → **Release Windows Browser (Tauri v2)** with `v0.1.0` (`publish_release: false` first to verify Rust/COM compilation & `cargo test`, then `true` to publish `latest.json` + `.sig` + `.exe` + `.msi`).
  4. Smoke-test on Windows: `Ctrl+T/W/L/R/Tab` while focused inside an external site tab, `target="_blank"` opening new tabs, sub-resource ad blocking counter, Snap Layouts flyout on maximize hover, multi-tab resize/DPI sync, downloads, and live updater check.
  5. **Windows Code Signing (Optional):** Consider SignPath Foundation (free for OSI OSS, strict CI runner isolation) or Azure Artifact Signing (~$9.99/mo via GitHub OIDC + `bundle.windows.signCommand`) to clear Windows SmartScreen warnings.

## 4. Known Bugs, Gotchas & CI/Build Lessons Learned
- **Crate Version Alignment:** `tauri ~2.12` locks `wry 0.57`, which matches `webview2-com 0.39` and `windows 0.62`. Do not bump `windows`/`webview2-com` independently without matching `wry`.
- **Do NOT Mix `TrySuspend` and `MemoryUsageTargetLevel`:** Microsoft warns against combining them on the same WebView2 instance. Diynosk uses `MemoryUsageTargetLevel` (`LOW`/`NORMAL`) exclusively.
- **Shared `data_directory` + `additional_browser_args` Rule:** Every tab sharing `tabs_profile` MUST pass the exact same `TAB_BROWSER_ARGS` string to avoid WebView2 `HRESULT(0x8007134f)`.
- **Windows `add_child` Sync Deadlock:** Keep tab lifecycle commands `async fn`, spawn initial window setup on a worker thread, and spawn `create_tab_impl` on a worker thread inside `on_new_window`.
- **WebView2 HWND Airspace:** Native child HWNDs paint above HTML/CSS overlays; keep `set_overlay_open(true)` when drawers open.
- **Installer Type Consistency:** Keep `updaterJsonPreferNsis: true` so `latest.json` anchors on NSIS `-setup.exe`. NSIS and MSI cannot cross-update.
- **Updater Key vs Authenticode:** `TAURI_SIGNING_PRIVATE_KEY` (v2 name, NOT v1 `TAURI_PRIVATE_KEY`) secures in-app updates only—it does NOT remove SmartScreen warnings.
- **Windows UTF-8 BOM Trap:** Keep version stamping in `node -e` (never PowerShell 5.1 `Set-Content -Encoding UTF8`).

## 5. Secrets & Deployment Checklist (Names Only)
- `GITHUB_TOKEN` — Built-in Actions token (`permissions: contents: write`) for publishing GitHub Releases.
- `TAURI_SIGNING_PRIVATE_KEY` — Required GitHub Secret containing the Ed25519 minisign private key matching `plugins.updater.pubkey` in `src-tauri/tauri.conf.json`.
- `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` — Optional password secret (empty for the initially generated key).
- `.gitignore` blocks `*.key` (allows `*.key.pub`), `.env*` (except `.env.example`), `src-tauri/target`, and `node_modules`.

## 6. Hard Product Constraints & Preferences
- **Aesthetic:** Minimal obsidian-dark (`#0B0C0F`) / pure-black (`#000000`) Arc/Zen-inspired UI; zero clutter, zero neon slop, customizable accent colors.
- **Privacy:** Local-only persistence on disk (no accounts/cloud telemetry required); built-in `adblock-rust` tracker blocker configurable on/off.
- **Security:** `http`/`https`-only tab navigation; zero Tauri IPC capabilities exposed to external website tab webviews; never commit private signing keys.
- **DX:** Must compile cleanly via GitHub Actions on `windows-latest` with no local Rust/Node prerequisite.
- **Lightweight:** Keep RAM/CPU overhead minimal; prefer native WebView2 + FlatBuffers adblocking + `MemoryUsageTargetLevel::LOW` over bundled CEF/Electron.
