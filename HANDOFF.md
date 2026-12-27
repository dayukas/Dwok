# HANDOFF.md — Diynosk (`dayukas/Dwok`)

> **Living Documentation Rule**: Update this file at the end of every session or meaningful feature, fix, or release so any AI Studio account has immediate, accurate context. Never store actual secret values, tokens, cookies, or private keys here.

---

## 1. Project Overview & Target Platforms

- **Product**: **Diynosk** — product showcase, interactive benchmark explorer, security architecture comparison, engineering roadmap, and early-access waitlist for a Rust-engine web browser concept.
- **Repository**: `https://github.com/dayukas/Dwok`
- **Current Version**: `0.0.0` (`package.json` name currently `"react-example"`; app brand `"Diynosk"` in `metadata.json` and `index.html`)
- **Runtime / Stack (Implemented)**:
  - **Web SPA**: React `^19.0.1`, Vite `^8.3.0`, `@tailwindcss/vite` `^4.3.3`, `lucide-react` `^0.546.0`, TypeScript `^7.0.2`
  - **Node Runtime**: Node.js 22 (`npm` package manager; dev server on `0.0.0.0:3000`)
- **Target Platforms (Product Scope)**:
  - **Live in this repo**: Web (browser SPA, desktop + mobile responsive)
  - **Product waitlist / roadmap targets**: macOS (Apple Silicon & Intel), Linux (x86_64 & ARM64), Windows 11/10
  - **Important reality check**: There are **no** Rust crates, `Cargo.toml`, Tauri v2 (`src-tauri/`), or GitHub Actions workflows in this repository yet. Code snippets shown in `src/data/diynosk.ts` (`crates/diynosk-*/src/lib.rs`) are illustrative marketing content only.

---

## 2. Key Architecture & Important Files

| Path | Purpose |
|---|---|
| `index.html` | HTML entry point, SEO/OG meta tags, Google Fonts (`Bricolage Grotesque`, `DM Sans`, `JetBrains Mono`) |
| `metadata.json` | AI Studio app metadata (`name: "Diynosk"`, `MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API`) |
| `package.json` | npm scripts (`dev`, `build`, `preview`, `clean`, `lint`) and dependencies |
| `vite.config.ts` | Vite + React + Tailwind plugin config, `0.0.0.0:3000` + `allowedHosts: true as const`, `DISABLE_HMR` guard, and `copy-unbundled-src-assets` build hook |
| `tsconfig.json` | TypeScript config (`ES2022`, `bundler` resolution, `@/*` path alias, `noEmit: true`) |
| `.env.example` | Environment variable template (`GEMINI_API_KEY=`) |
| `src/main.tsx` | React root mount (`createRoot`) |
| `src/App.tsx` | Single-page layout assembling `Header`, `HeroSection`, `EngineSection`, `BenchmarkSection`, `SecuritySection`, `RoadmapWaitlistSection`, `Footer` |
| `src/index.css` | Tailwind v4 `@import "tailwindcss";`, `@theme` font tokens, reduced-motion rules, custom `.diynosk-slider` styling |
| `src/data/diynosk.ts` | Static domain data: `ASSETS`, `HERO_METRICS`, `PIPELINE_STAGES` (4 Rust pipeline stages), `EXPLOIT_COMPARISONS` (4 CVE classes), `ROADMAP_MILESTONES` (Q1–Q4 2027) |
| `src/utils/benchmarks.ts` | Pure benchmark projection logic (`BENCHMARK_SUITES`, `clampTabCount`, `computeBenchmarkRows`, `formatAdvantageSummary`, `formatMetricValue`) |
| `src/utils/waitlist.ts` | Pure waitlist validation, deterministic queue-position hash (`dyn-<pos>`), OS label formatting, and `localStorage` payload parser (`WAITLIST_STORAGE_KEY = 'diynosk_waitlist_entry_v1'`) |
| `src/utils/*.test.ts` | 10 unit tests using `node:test` + `node:assert/strict` (run via `npx tsx --test src/utils/*.test.ts`) |
| `src/components/ResilientImage.tsx` | `<img>` wrapper with graceful gradient + icon fallback on load error |
| `src/components/EngineSection.tsx` | 4-tab interactive pipeline inspector with illustrative Rust snippets and lane bars |
| `src/components/BenchmarkSection.tsx` | Interactive 4-metric switcher (`Speedometer 3.0`, `Cold Startup`, `Memory Footprint`, `CSS Recalc`) + 10–200 tab workload slider |
| `src/components/SecuritySection.tsx` | Dark-surface interactive exploit-class comparison (`Use-After-Free`, `Buffer Overflow`, `Data Race`, `Extension Escalation`) |
| `src/components/RoadmapWaitlistSection.tsx` | Q1–Q4 2027 roadmap + client-side waitlist form persisted to `window.localStorage` |
| `src/assets/images/*` | 4 local `.jpg` visual assets referenced by root-relative `/src/assets/images/...` paths |

---

## 3. Current Status & Exact Next Steps

### Completed & Working
- Imported from `dayukas/Dwok` and migrated to AI Studio Web (Node.js 22 + npm).
- Removed `bun.lock`; standardized dependencies via `package.json` + `npm install`.
- Configured `vite.config.ts` to bind `0.0.0.0:3000` with `allowedHosts: true as const` for AI Studio preview proxy compatibility.
- Added `.env.example` with `GEMINI_API_KEY=`.
- Verified:
  - `npm run build` (`vite build`) succeeds and copies `src/assets/images/*` into `dist/src/assets/images/*`.
  - `npm run lint` (`tsc --noEmit`) passes with 0 errors.
  - `npx --no-install tsx --test src/utils/*.test.ts` passes all 10/10 unit tests.

### Currently In Progress / Not Yet Built
- Waitlist submissions are **client-side only** (`window.localStorage` under `diynosk_waitlist_entry_v1`); there is no backend persistence or email delivery yet.
- `express`, `dotenv`, and `@google/genai` are installed in `package.json` (and `MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API` is declared in `metadata.json`), but no `server.ts` or `/api/*` backend routes exist yet.
- No desktop shell (e.g., Tauri v2) or Rust workspace exists in this repo yet.

### Exact Next Steps (Depending on Direction)
1. **If keeping as a marketing/waitlist site with real persistence**: Add Firebase Firestore (via AI Studio Firebase integration) or an Express `server.ts` + Cloud SQL / API endpoint for `POST /api/waitlist` instead of `localStorage`-only storage.
2. **If adding AI-powered features** (using existing `@google/genai`): Create `server.ts` running Express + `vite.middlewares` on port `3000`, expose `/api/*` routes, update `"dev"`/`"start"` scripts to `tsx server.ts`, and keep `GEMINI_API_KEY` server-side only.
3. **If shipping a real desktop browser/wrapper**: Develop Tauri v2 / Rust crates in an external/local Rust toolchain environment (AI Studio Web container lacks native desktop/Rust build tooling).

---

## 4. Known Bugs, Gotchas & Build Lessons Learned

1. **TypeScript `allowedHosts` literal inference (`vite.config.ts`)**:
   - In `defineConfig(() => ({ server: { allowedHosts: true } }))`, TypeScript 7 (`tsc --noEmit`) widens `true` to `boolean`, failing `UserConfig` type checking (`true | string[] | undefined`).
   - **Fix**: Keep `allowedHosts: true as const`.
2. **Static asset paths in `src/data/diynosk.ts`**:
   - Images use root-relative string paths (`/src/assets/images/...`) rather than ES module imports.
   - **Gotcha**: Do **not** remove the `copy-unbundled-src-assets` plugin in `vite.config.ts`; without it, `/src/assets/images/*` 404s in production `dist/` builds.
3. **HMR disabled in AI Studio**:
   - `DISABLE_HMR=true` disables Vite HMR and file watching (`watch: null`). Ignore WebSocket errors in browser console; use dev server restarts when server/config changes are made.
4. **Package manager & lockfile**:
   - Original repo had `bun.lock`. AI Studio uses `npm` on Node.js 22 only—do not reintroduce `bun.lock`, `yarn.lock`, or `pnpm-lock.yaml`.
5. **Test runner command**:
   - `package.json` has no `"test"` script yet. Run the unit tests with `npx --no-install tsx --test src/utils/*.test.ts` (note: `tsx` is in `devDependencies`).
6. **Unused template dependencies**:
   - `express`, `dotenv`, `@google/genai`, `@types/express`, and `tsx` are currently installed even though `src/` is a pure frontend SPA. Do not assume an Express backend is running unless `server.ts` is added and `package.json` `"dev"` is updated.

---

## 5. Secrets & Deployment Checklist (Names Only)

### Environment Variables & Secrets
- `GEMINI_API_KEY` — Required only if/when server-side `@google/genai` routes are added (keep server-side only; never expose via `VITE_*`).
- `DISABLE_HMR` — Set automatically by AI Studio runtime (`"true"` in preview).

### Pre-Deploy / Handoff Verification Checklist
- [ ] `npm run lint` (`tsc --noEmit`) exits `0`
- [ ] `npm run build` (`vite build`) exits `0` and `dist/src/assets/images/` contains all 4 `.jpg` files
- [ ] `npx --no-install tsx --test src/utils/*.test.ts` passes all tests
- [ ] Dev server binds `0.0.0.0:3000` (`package.json` `"dev"` + `vite.config.ts`)
- [ ] No secrets, tokens, cookies, or `.env` files committed (`.gitignore` excludes `.env*` except `!.env.example`)
- [ ] `HANDOFF.md` updated with latest session changes before switching accounts

---

## 6. Hard Product Constraints & Preferences

- **Visual & Brand System**:
  - Light canvas `#F6F7F9`, ink `#111317`, accent burnt copper `#C84B11` (hover `#A93D0B`), dark security band `#111317` with `#F09A6E` highlights.
  - Typography: `Bricolage Grotesque` (headings), `DM Sans` (body), `JetBrains Mono` with `tabular-nums` (`.font-mono-tabular`) for metrics/benchmarks/code.
  - Clean, engineering-focused aesthetic; respect `prefers-reduced-motion`.
- **Styling**: Tailwind CSS v4 (`@import "tailwindcss";` in `src/index.css`). Avoid inline styles or separate CSS files except where CSS rules already live in `src/index.css`.
- **Truthfulness / Copy**: Keep benchmark numbers clearly labeled as engineering target projections until reproducible public suites ship.
- **No `window.alert` / `window.open`**: Forbidden inside AI Studio iframe runtime.
- **Metadata Stability**: Keep `metadata.json` app name `"Diynosk"` unchanged (do not rename).
- **Living Documentation**: Always update `HANDOFF.md` at the end of every session or meaningful change.
