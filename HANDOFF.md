# Diynosk Browser — Engineering Handoff

## Overview
**Diynosk** is a lightweight, obsidian-dark Windows desktop web browser built with **Tauri v2 + Rust (WebView2)** and a **React 19 + TypeScript + Tailwind v4** frontend inspired by Arc and Zen Browser.

This repository also includes an interactive **Web preview** mode so the browser shell, tabs, New Tab page, bookmarks, history, settings, domain blocker, and updater UI can be tested in any browser when WebView2 is unavailable.

## Architecture

### Rust / Tauri v2 Backend (`src-tauri/`)
- **Multi-Webview Shell (`lib.rs`, `tabs.rs`)**: Uses `tauri = { version = "2", features = ["unstable"] }` to create a frameless `main` `Window` (`decorations: false`).
  - Child webview `"shell"` fills the full window and renders the React UI. It is the **only** webview granted IPC permissions in `src-tauri/capabilities/default.json`.
  - Each external tab spawns an unprivileged child WebView2 instance (`tab-<id>`) positioned inside the logical viewport rectangle reported by `WebContentView.tsx` via `ResizeObserver`.
  - Opening any React slide-over drawer (`Bookmarks`, `History`, `Downloads`, `Settings`) calls `set_overlay_open(true)` to hide the native WebView2 child HWND cleanly so overlays are never obscured.
- **Borrow & Lock Safety (`state.rs`, `tabs.rs`, `commands.rs`)**: Every `Mutex<RuntimeState>` guard is scoped inside a short block and dropped before calling any Tauri WebView, event emission, or disk I/O API.
- **Protocol Safety & Omnibox (`url_utils.rs`)**: Strictly allows only `http` and `https` inside tab webviews (rejecting `javascript:`, `file:`, `data:`, `vbscript:`). Routes bare domains to `https://`, localhost to `http://`, and search phrases to the user's configured search engine (`DuckDuckGo`, `Google`, `Brave Search`, `Kagi`).
- **Lightweight Ad/Tracker Blocker (`adblock.rs`)**: Subdomain-safe domain matcher checked inside `WebviewBuilder::on_navigation` against a compact built-in list plus user-defined custom blocked domains.
- **Local-Only Persistence (`storage.rs`)**: Atomically persists bookmarks, history (capped at 500 entries), pinned sites, settings, and block count to `<app_data_dir>/diynosk_store.json` via temporary write + rename.
- **Plugins Wired**: `tauri-plugin-single-instance` (registered first), `tauri-plugin-updater`, and `tauri-plugin-process`.
- **Icons (`src-tauri/icons/`)**: Generated via `tauri icon` including multi-size `icon.ico`, `32x32.png`, `128x128.png`, `128x128@2x.png`, and `icon.png`.

### Frontend Shell (`src/`)
- `src/components/browser/BrowserShell.tsx`: Core state, keyboard shortcuts (`Ctrl+T`, `Ctrl+W`, `Ctrl+L`, `Ctrl+Tab`, `Ctrl+Shift+Tab`, `Ctrl+R`, `Ctrl+B`, `Ctrl+H`, `Ctrl+D`, `Escape`), dual-mode runtime detection (`window.__TAURI_INTERNALS__`).
- `src/components/browser/WindowChrome.tsx`: Custom frameless drag-region titlebar with minimize/maximize/close controls and optional horizontal top tab bar.
- `src/components/browser/TabSidebar.tsx`: Arc/Zen-inspired collapsible vertical tab rail + quick drawer dock.
- `src/components/browser/OmniboxBar.tsx`: Back, Forward, Reload, Home, smart URL/search omnibox, TLS indicator, Bookmark star, Ad-Shield counter toggle, and loading hairline bar.
- `src/components/browser/NewTabPage.tsx`: Minimal obsidian New Tab page with clock, search bar, customizable Pinned Sites grid, accent swatches, and privacy counter.
- `src/components/browser/BrowserDrawer.tsx`: Slide-over panel for Bookmarks, History (searchable), Downloads, and Settings (theme, accent, layout, search engine, homepage, adblock rules, and **Check for Updates** showing current app version).
- `src/lib/browserBridge.ts`: Runtime bridge for Tauri commands/events, `check()` from `@tauri-apps/plugin-updater`, and `relaunch()` from `@tauri-apps/plugin-process`.

## Updater Signing & GitHub Actions Release
- Workflow: `.github/workflows/release.yml` (`workflow_dispatch` on `windows-latest`).
  - Inputs: `version` (Semantic Version tag like `v0.1.0`) and `publish_release` (boolean).
  - Tooling: Uses `oven-sh/setup-bun@v2` (`bun.lock` present, with `npm install --include=optional` fallback), `dtolnay/rust-toolchain@stable`, and BOM-free Node version stamping into `package.json`, `Cargo.toml`, and `src-tauri/tauri.conf.json`.
  - Outputs: Signed NSIS `.exe`, WiX `.msi`, `.sig` signatures, and `latest.json` updater manifest (via `tauri-apps/tauri-action@v0` when `publish_release` is enabled).
- **Public Key**: Already committed inside `src-tauri/tauri.conf.json` under `plugins.updater.pubkey`.
- **Private Key**: Never committed to git (`.gitignore` excludes `*.key`). Save the generated key provided during setup into GitHub Repository Secret **`TAURI_SIGNING_PRIVATE_KEY`**. Leave `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` empty (key generated with no password) or rotate to a password-protected key later.
- **Update Endpoint**: Before publishing a live release, replace `YOUR_GITHUB_USER/diynosk-browser` inside `src-tauri/tauri.conf.json` -> `plugins.updater.endpoints` with your actual GitHub owner/repo slug.

## Current Status & Next Verification Steps
- **Verified in this container**:
  - Frontend TypeScript type-check (`tsc --noEmit`), Vite production build, unit tests (`src/utils/url.test.ts`, `src/utils/adblock.test.ts`), and interactive web preview checked in headless Chromium.
  - Multi-size Windows `icon.ico` and real Tauri v2 Ed25519 minisign updater keypair generated via `tauri-cli 2.13.1`.
- **Pending Windows CI verification** (`rustc`/`cargo` and WebView2 are not present in this Linux container):
  1. Push to GitHub and update `plugins.updater.endpoints` in `src-tauri/tauri.conf.json`.
  2. Add `TAURI_SIGNING_PRIVATE_KEY` in GitHub Settings → Secrets and variables → Actions.
  3. Run Actions → **Release Windows Browser (Tauri v2)** with `v0.1.0` (`publish_release: true` once ready).
  4. Confirm `cargo test`, signed `.exe`/`.msi`, `.sig`, and `latest.json` succeed, then test live WebView2 tab rendering, `Ctrl+Tab`, downloads, and updater check on Windows.
