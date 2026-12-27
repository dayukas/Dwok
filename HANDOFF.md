# HANDOFF.md — Diynosk

> Living handoff doc for seamless AI Studio account switching. **Update at the end of every session or meaningful feature/fix/release.** Never store secrets, tokens, cookies, emails, or private keys here.

Last updated: 2026-12-26

---

## 1. Project Overview
- **App name:** Diynosk (`metadata.json` name: `Diynosk`, `package.json` name: `react-example`)
- **Description:** Landing and interactive architecture preview site for **Diynosk**, a planned Rust-engine web browser focused on speed, parallel CSS layout, and memory-safe sandboxing.
- **Current version:** `0.0.0` (private pre-alpha marketing/modeling web app)
- **GitHub repo:** `https://github.com/dayukas/Dwok` (imported as `dayukas/Dwok`; no `.git` remote present inside container)
- **Target platforms:**
  - **Implemented today:** Web SPA only (React 19 + Vite 8 + Tailwind CSS v4 + TypeScript 7).
  - **Planned / referenced in UI copy only (NOT in this repo):** Desktop Rust browser engine / Tauri / native crates (`crates/diynosk-*` snippets in `src/data/diynosk.ts` are illustrative copy only; no `Cargo.toml`, `src-tauri/`, or `.github/workflows/` exist here).
- **AI Studio Preview URLs:** Managed per AI Studio session/account; do not hardcode personal session URLs.

---

## 2. Key Architecture & Important Files

Pure client-side SPA. No backend server (`server.ts` does not exist), no database, no auth, no runtime AI API calls.

### Root Config & Entry
- `package.json` — Scripts: `dev` (`vite --port=3000 --host=0.0.0.0`), `build` (`vite build`), `preview`, `clean`, `lint` (`tsc --noEmit`). Note: `express`, `dotenv`, `@google/genai` are installed from template defaults but unused in `src/`.
- `vite.config.ts` — React + Tailwind v4 plugins, `copy-unbundled-src-assets` build plugin (copies `src/assets` → `dist/src/assets` so `/src/assets/images/...` root-relative URLs work in production), `optimizeDeps.include` for React/Lucide, `@` alias → repo root, `server: { host: '0.0.0.0', port: 3000, allowedHosts: true as const }`, conditional `DISABLE_HMR` handling.
- `tsconfig.json` — `ES2022`, `moduleResolution: "bundler"`, `allowImportingTsExtensions: true`, `noEmit: true`, `types: ["vite/client"]`.
- `index.html` — Google Fonts (`Bricolage Grotesque`, `DM Sans`, `JetBrains Mono`), SEO/OpenGraph metadata synced to `metadata.json`, light `#F6F7F9` body theme.
- `metadata.json` — Name `Diynosk`, description, `majorCapabilities: ["MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API"]`.
- `.env.example` — Placeholder only (`GEMINI_API_KEY=`).

### Frontend Structure (`src/`)
- `src/main.tsx` — Mounts `<App />` into `#root`.
- `src/index.css` — `@import "tailwindcss";`, font theme tokens, `font-mono-tabular`, `prefers-reduced-motion`, custom `.diynosk-slider` range styles.
- `src/App.tsx` — Single-page vertical layout: `Header` → `HeroSection` → `EngineSection` → `BenchmarkSection` → `SecuritySection` → `RoadmapWaitlistSection` → `Footer`.
- `src/components/Header.tsx` — Sticky nav (`#engine`, `#benchmarks`, `#security`, `#roadmap`, `#waitlist`) with responsive mobile drawer.
- `src/components/HeroSection.tsx` — Headline, CTAs, hero hardware visual, 4-column `HERO_METRICS` strip.
- `src/components/EngineSection.tsx` — 4-stage interactive tablist (`parser`, `layout`, `sandbox`, `compositor`) displaying legacy vs Rust comparison, illustrative Rust snippet (`Rust 2024`), schematic image, and execution lane bars.
- `src/components/BenchmarkSection.tsx` — Interactive modeling widget with 4 suites (`speedometer`, `startup`, `memory`, `css`) and 10–200 tab workload slider (`step={10}`, default `40`). Renders scaled bars, advantage delta, and comparison table.
- `src/components/SecuritySection.tsx` — Dark (`#111317`) section comparing 4 exploit classes (`uaf`, `overflow`, `datarace`, `extension`) plus 2 architecture cards.
- `src/components/RoadmapWaitlistSection.tsx` — 4-phase roadmap (`Q1 2027`–`Q4 2027`) + waitlist form persisted **locally** in `localStorage` under `diynosk_waitlist_entry_v1` (with validation, deterministic queue position, edit/reset flow).
- `src/components/ResilientImage.tsx` — `<img>` wrapper with `referrerPolicy="no-referrer"` and styled fallback UI on load error.
- `src/components/Footer.tsx` — Brand tagline, section anchor links, copyright.

### Data, Logic & Tests
- `src/data/diynosk.ts` — Static copy, asset path map (`ASSETS`), `HERO_METRICS`, `PIPELINE_STAGES`, `EXPLOIT_COMPARISONS`, `ROADMAP_MILESTONES`.
- `src/utils/benchmarks.ts` — Pure benchmark modeling (`clampTabCount`, `computeBenchmarkRows`, `formatAdvantageSummary`, `formatMetricValue`, `BENCHMARK_SUITES`).
- `src/utils/waitlist.ts` — Waitlist validation, deterministic queue hash (`1120 + hash`), entry builder, OS label formatter, safe `localStorage` JSON parser.
- `src/utils/benchmarks.test.ts` & `src/utils/waitlist.test.ts` — `node:test` + `node:assert/strict` unit tests (10 total).
- `src/assets/images/` — 4 bundled JPEGs referenced via `/src/assets/images/...`:
  - `diynosk_hero_hardware_1798333818507.jpg`
  - `diynosk_rust_core_1798333818293.jpg`
  - `diynosk_sandbox_isolation_1798333818888.jpg`
  - `diynosk_compositor_layers_1798333818899.jpg`

---

## 3. Current Status

### Completed & Working
- GitHub import migration completed (2026-12-26).
- `vite.config.ts` configured for AI Studio proxy (`host: '0.0.0.0'`, `port: 3000`, `allowedHosts: true as const`).
- `.env.example` created with `GEMINI_API_KEY=` placeholder.
- Production build passes (`npm run build` / `compile_applet`).
- TypeScript typecheck passes cleanly (`npm run lint` → `tsc --noEmit`).
- Unit tests pass: `npx tsx --test src/utils/benchmarks.test.ts src/utils/waitlist.test.ts` (**10/10 passing**).
- Full landing page UI, interactive engine pipeline tabs, benchmark workload slider, security exploit tabs, and localStorage waitlist form all implemented.

### In Progress
- None (repo is in a clean, deployable baseline state).

### Exact Next Steps
Pick based on product priority:
1. **Real waitlist persistence (optional):** Currently waitlist submissions are saved only to browser `localStorage` with a deterministic hash queue position. If real signups are needed across users, add Express backend route(s) or Firebase Firestore / Cloud SQL.
2. **Real repo/CI setup (if syncing back to GitHub):** Add a `test` script in `package.json` (`"test": "tsx --test src/utils/*.test.ts"`) and optionally GitHub Actions CI running `npm run lint`, `npm test`, and `npm run build`.
3. **Unused dependency cleanup (optional):** `@google/genai`, `express`, and `dotenv` are unused right now; only remove if intentionally stripping AI Studio server template capabilities.
4. **Native/Rust repo work (not yet started here):** Any real Diynosk Rust engine crates or Tauri desktop shell belong in a separate or expanded workspace when ready.

---

## 4. Known Bugs, Gotchas & Build Lessons Learned
- **`vite.config.ts` `allowedHosts` TypeScript error:** Inside `defineConfig(() => ({ ... }))`, `allowedHosts: true` widens to `boolean` and fails `tsc --noEmit` (Vite expects `true | string[] | undefined`). **Always keep `allowedHosts: true as const`.**
- **`bun.lock` auto-regeneration:** Deleting `bun.lock` during migration succeeded, but running AI Studio's `install_applet_dependencies` regenerates `bun.lock` automatically (package manager backend uses Bun under the hood). Do not fight it in loops.
- **Image asset paths in production:** `src/data/diynosk.ts` uses root-relative `/src/assets/images/...` strings rather than ES imports. Do **not** remove the `copy-unbundled-src-assets` plugin in `vite.config.ts`, or images will 404 in `dist/`.
- **Test runner:** `package.json` has no `"test"` script and tests use `node:test` on `.ts` files. Run them with `npx tsx --test src/utils/benchmarks.test.ts src/utils/waitlist.test.ts`.
- **HMR disabled:** AI Studio sets `DISABLE_HMR=true`. Ignore WebSocket errors; use `restart_dev_server` after config changes.
- **Illustrative data only:** Benchmark numbers (`src/utils/benchmarks.ts`), hero metrics (`src/data/diynosk.ts`), and waitlist queue numbers (`src/utils/waitlist.ts`) are modeled/projected client-side targets — keep UI disclaimers transparent.
- **`.gitignore`:** Ignores `node_modules/`, `build/`, `dist/`, `coverage/`, `.DS_Store`, `*.log`, `.env*` (except `!.env.example`).

---

## 5. Secrets & Deployment Checklist

### Environment Variables (names only — never commit values)
- `GEMINI_API_KEY` — Defined empty in `.env.example` (only needed if server-side `@google/genai` routes are later added; currently unused).
- `DISABLE_HMR` — Set automatically by AI Studio runtime (`'true'` disables HMR and Vite watch).

### Pre-Release / Deployment Verification
- [ ] Run `npm run lint` (`tsc --noEmit`) — exit 0
- [ ] Run `npx tsx --test src/utils/benchmarks.test.ts src/utils/waitlist.test.ts` — 10/10 pass
- [ ] Run `npm run build` — verify `dist/` and `dist/src/assets/images/` exist
- [ ] Confirm dev server binds `0.0.0.0:3000` with `allowedHosts: true as const`
- [ ] Confirm no secrets or `.env` files are committed (`.env*` ignored except `.env.example`)
- [ ] Update `HANDOFF.md` with latest changes, version, and next steps

---

## 6. Hard Product Constraints & Preferences
- **Do not restyle unnecessarily:** Preserve the existing light architectural aesthetic (`#F6F7F9` ground, `#111317` dark ink/security section, `#C84B11` copper accent, `Bricolage Grotesque` / `DM Sans` / `JetBrains Mono`).
- **Keep copy honest:** Clearly frame benchmark figures as engineering targets/projections and waitlist persistence as local-only unless a real backend is added.
- **No `window.alert` / `window.open`:** AI Studio runs inside an iframe.
- **No API keys in client UI:** Keep any future secrets server-side only (Express `/api/*` routes) and list only variable names in `.env.example` and `HANDOFF.md`.
- **Keep `metadata.json` name (`Diynosk`) and `majorCapabilities` intact.** Do not rename the app.
- **Accessibility & motion:** Maintain `aria-selected`/`role="tab"`/`role="tabpanel"` semantics, `aria-invalid`/`aria-describedby` form errors, focus-visible rings, and `prefers-reduced-motion` support.
- **Living docs rule:** Every AI Studio session must update `HANDOFF.md` after meaningful features, fixes, config changes, or releases.
