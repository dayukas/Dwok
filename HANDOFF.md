# HANDOFF.md — Diynosk (`dayukas/Dwok`)

> **Living document.** Update this file at the end of every session or meaningful feature, fix, or release so any AI Studio account can resume immediately with full context. Never write secret values, API keys, tokens, cookies, emails, or private keys here.

---

## 1. Project Overview

- **Product:** Diynosk — marketing & interactive architecture preview site for a planned Rust-engine web browser (speed, parallel CSS layout, memory-safe sandboxing).
- **Repo URL:** `https://github.com/dayukas/Dwok`
- **Current Version:** `0.0.0` (`package.json` name is still placeholder `"react-example"`).
- **Stack:** React 19, TypeScript 7, Vite 8, Tailwind CSS v4 (`@tailwindcss/vite`), `lucide-react`.
- **Target Platform (current repo):** Web SPA (static client-side Vite build served on port `3000`, host `0.0.0.0`).
- **Planned Browser Targets (copy/roadmap only):** Linux (`x86_64` & `ARM64`), macOS (Apple Silicon & Intel), Windows 11/10.
- **Not in this repo yet:** No Rust/Cargo workspace, no `src-tauri/` (Tauri v2), no backend server (`server.ts`), no database, and no `.github/workflows/`.

---

## 2. Key Architecture & Important Files

| Path | Responsibility |
| --- | --- |
| `index.html` | HTML entry point, SEO/OpenGraph metadata, Google Fonts (`Bricolage Grotesque`, `DM Sans`, `JetBrains Mono`). |
| `metadata.json` | AI Studio app metadata (`name: "Diynosk"`, `majorCapabilities: ["MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API"]`). |
| `vite.config.ts` | React + Tailwind plugins, `@` path alias, `DISABLE_HMR` toggle, and custom `copy-unbundled-src-assets` build plugin. |
| `tsconfig.json` | TypeScript config (`ES2022`, `react-jsx`, `noEmit: true`, `types: ["vite/client"]`). |
| `src/index.css` | Tailwind v4 `@import "tailwindcss"`, `@theme` font tokens, reduced-motion rules, custom `.diynosk-slider` styling. |
| `src/main.tsx` | Mounts `<App />` to `#root`. |
| `src/App.tsx` | Single-page layout shell composing Header → Hero → Engine → Benchmark → Security → Roadmap/Waitlist → Footer. |
| `src/data/diynosk.ts` | All static copy, `ASSETS` image paths, `HERO_METRICS`, `PIPELINE_STAGES` (illustrative Rust snippets & thread lanes), `EXPLOIT_COMPARISONS`, `ROADMAP_MILESTONES`. |
| `src/components/Header.tsx` | Sticky header with desktop nav, Waitlist CTA, and mobile drawer menu. |
| `src/components/HeroSection.tsx` | Hero headline, CTAs, hardware image preview, 4-column metric strip. |
| `src/components/EngineSection.tsx` | 4-tab interactive pipeline inspector (`parser`, `layout`, `sandbox`, `compositor`) with illustrative Rust code panel and execution profile bars. |
| `src/components/BenchmarkSection.tsx` | Interactive benchmark modeler (`speedometer`, `startup`, `memory`, `css`) with 10–200 tab workload slider, bar chart, and comparison table. |
| `src/components/SecuritySection.tsx` | Dark-theme vulnerability class tabs (`uaf`, `overflow`, `datarace`, `extension`) comparing legacy C++ vs Diynosk Rust + 2 isolation cards. |
| `src/components/RoadmapWaitlistSection.tsx` | 4-phase 2027 roadmap timeline + early-access waitlist form persisted to `localStorage`. |
| `src/components/Footer.tsx` | Minimal footer with section links. |
| `src/components/ResilientImage.tsx` | `<img>` wrapper with `referrerPolicy="no-referrer"` and graceful fallback card on load error. |
| `src/utils/benchmarks.ts` | Pure functions for clamping tab count (`10–200`), computing modeled engine rows, advantage summaries, and unit formatting (`MB`/`GB`, `ms`, `pts`). |
| `src/utils/benchmarks.test.ts` | Unit tests (`node:test` + `node:assert/strict`) for benchmark helpers. |
| `src/utils/waitlist.ts` | Validation, deterministic email-hash queue position (`1120 + hash`), OS labels, and safe `localStorage` payload parsing (`diynosk_waitlist_entry_v1`). |
| `src/utils/waitlist.test.ts` | Unit tests (`node:test` + `node:assert/strict`) for waitlist helpers. |
| `src/assets/images/` | 4 JPEG assets referenced via root-relative paths in `src/data/diynosk.ts`. |

---

## 3. Current Status

### Completed & Working
- Imported from `dayukas/Dwok` and migrated to AI Studio npm workflow (`bun.lock` removed).
- Dependencies installed via npm; zero native addons, DB clients, or platform SDKs present.
- `vite build` passes cleanly; all 4 JPEG images are copied to `dist/src/assets/images/`.
- `tsc --noEmit` (`npm run lint`) passes with zero errors.
- All 10 unit tests pass (`npx tsx --test src/utils/benchmarks.test.ts src/utils/waitlist.test.ts`).
- Full responsive landing page implemented with accessible tabs, slider, mobile menu, reduced-motion handling, and local waitlist confirmation/edit flow.

### In Progress
- None (repo is in a clean, deployable baseline state).

### Exact Next Steps
1. **Waitlist persistence (if real signups are needed):** Currently saves to browser `localStorage` only. Provision a backend/database (e.g., Firestore or Cloud SQL) and replace the local hash stub if real cohort collection is desired.
2. **Housekeeping (optional):** Rename `"name": "react-example"` in `package.json`, add a `"test": "tsx --test src/utils/*.test.ts"` script, and remove unused deps (`@google/genai`, `express`, `dotenv`, `@types/express`) if no server/AI routes will be added.
3. **Verify copy before public launch:** Benchmark figures and `crates/diynosk-*/src/lib.rs` snippets are modeled targets / illustrative examples — clearly marked as such in the UI. Keep that honesty intact until real benchmarks publish.

---

## 4. Known Bugs, Gotchas & Build/CI Lessons

- **Do NOT remove `copy-unbundled-src-assets` from `vite.config.ts`:** `src/data/diynosk.ts` references images via string paths (`/src/assets/images/*.jpg`), not ES imports. Removing that plugin will cause 404s on every image in `dist/` production builds.
- **No `npm test` script:** Tests live in `src/utils/*.test.ts` and use `node:test`. Run them explicitly with `npx tsx --test src/utils/benchmarks.test.ts src/utils/waitlist.test.ts`.
- **Package manager:** Repo originally had `bun.lock`. AI Studio requires **npm only** — do not re-introduce `bun.lock`, `pnpm-lock.yaml`, or `yarn.lock`.
- **Unused template dependencies:** `package.json` includes `@google/genai`, `express`, `dotenv`, and `@types/express`, and `metadata.json` lists `MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API`, though zero server or Gemini calls exist yet.
- **`tsconfig.json` types:** Only `"vite/client"` is included in `"types"`. If you add Node-only code or expand `*.test.ts` with globals not covered by `node:*` imports, verify `npm run lint` (`tsc --noEmit`) stays green.
- **HMR disabled:** AI Studio sets `DISABLE_HMR=true`, which disables both HMR and Vite file watching in `vite.config.ts`. Do not override this.
- **No real CI workflows:** There is no `.github/` directory yet; CI/CD checks must be run locally (`npm run build`, `npm run lint`, `npx tsx --test src/utils/*.test.ts`).

---

## 5. Secrets & Deployment Checklist

### Environment Variables (Names Only)
- `DISABLE_HMR` — set by AI Studio runtime to disable HMR/file watching in `vite.config.ts`.
- *No API keys, database URLs, or OAuth credentials are currently used by the app.* (`.gitignore` already ignores `.env*` while keeping `!.env.example`.)

### Verification Commands Before Shipping / Switching Accounts
1. `npm run lint` (`tsc --noEmit`)
2. `npm run build` (`vite build` — confirm `dist/src/assets/images/` contains all 4 `.jpg` files)
3. `npx tsx --test src/utils/benchmarks.test.ts src/utils/waitlist.test.ts`
4. Dev server entry: `npm run dev` (`vite --port=3000 --host=0.0.0.0`)

---

## 6. Hard Product Constraints & Preferences

- **Design system:** Light slate canvas (`#F6F7F9`), crisp white cards (`#FFFFFF`), deep charcoal ink (`#111317`), burnt rust/copper accent (`#C84B11`, hover `#A93D0B`), dark security band (`#111317` / `#171A21`). Fonts: `Bricolage Grotesque` (display), `DM Sans` (body), `JetBrains Mono` (tabular metrics & code).
- **Accessibility:** Maintain semantic `tablist`/`tab`/`tabpanel` ARIA wiring, `focus-visible` outlines, `min-h-[44px]` touch targets where applicable, `prefers-reduced-motion` support, and `ResilientImage` fallbacks.
- **Honest labeling:** Clearly label benchmark figures as modeled engineering targets and keep waitlist disclosure accurate ("Saved locally in this preview") unless real persistence is wired.
- **Minimal-change discipline:** Preserve the existing visual design and Tailwind v4 setup; keep edits scoped to requested features/fixes.
- **Security & privacy:** Never commit secrets, tokens, cookies, emails, or private keys to `HANDOFF.md` or source code. Keep any future API keys server-side only.
- **Living doc rule:** Update this `HANDOFF.md` at the end of every meaningful session, feature, bug fix, or release.
