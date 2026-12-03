# Devpost Submission — SiteLock Coach

## Project Name
**SiteLock Coach**

## Tagline
Deterministic VALORANT round economy, utility-trade, and 45-second post-plant retake coaching workbench with counterfactual choke control and half-tick defuse margin telemetry.

## Track / Category
- **Primary Track:** Category 1 — VALORANT (Entry #2 alongside `SkyScout Tactics`, completing a balanced `2/2/2` Cloud9 sweep)
- **Bonus Track:** JetBrains `$1,000` AI Bonus (`.junie/guidelines.md` + `.idea/runConfigurations/`)

## Links
- **Live App:** https://cocvn157.github.io/sitelock-coach/
- **GitHub Repository:** https://github.com/cocvn157/sitelock-coach
- **HD Demo Video:** https://cdn.jsdelivr.net/gh/cocvn157/sitelock-coach@media/sitelock-coach-demo.mp4

## Inspiration
In competitive VALORANT, rounds are routinely won or lost in two narrow windows: the 20-second buy phase (deciding whether a half-buy rifle drop preserves next-round Full-Buy continuity) and the 45-second post-plant retake clock (deciding whether to layer double smokes + delay mollies or dry-peek retake lanes before the `7.0s` / `3.5s` half-tick defuse threshold). **SiteLock Coach** gives IGLs and coaches a zero-key, deterministic studio workbench that quantifies both decisions in exact basis points (`bps`) and next-round Full-Buy `%`.

## What It Does
- **3 Vector Tactical Map Scenarios:** `Ascent A-Main Split`, `Haven C-Long Crunch`, and `Bind Hookah + Bath Pinch` rendered on a HiDPI HTML5 `<canvas>` with original geometric wall footprints, choke sightline cones, active smoke spheres, delay mollies, defender retake paths, and a radial `45s / 7.0s / 3.5s` time-to-defuse arc.
- **Buy-Round Economy Optimizer:** Evaluates `Full Buy`, `Half-Buy + Rifle Drop`, `Bonus Hold`, and `Eco Save` using team/enemy banks, `[1900, 2400, 2900]` loss-bonus streaks, carryover rifles, and Ult-orb break-points.
- **Counterfactual Utility Toggle (`C`):** Compare `Double-Smoke + Delay Mollies` vs `Dry-Peek 3v3 Retake` across all 46 post-plant ticks (`0..45s`) with 5-factor basis-point attribution (`Smoke & Molly Delay`, `Choke Control %`, `Crossfire & Trade`, `45s Spike & Half-Tick`, `Buy-Tier & Ult Orbs`).
- **Deterministic Replay Audit & Scouting Card Export:** Double-pass `fnv1a32` + `mulberry32` verification (`0 bps` drift) with `.json` (`sitelock.scouting.v1`) and `.md` export.

## How We Built It
- **Engine (`shared/`):** Pure TypeScript deterministic simulation verified by **50 Vitest unit & invariant tests** and strict `tsc --noEmit` (`0` errors).
- **Workbench UI (`web/`):** React 19, Vite, Tailwind CSS v4, HiDPI HTML5 `<canvas>`, SVG trajectory curves, Lucide icons, and bundled `IBM Plex Sans` + `IBM Plex Mono` (`tabular-nums`) on `#0B0F17` / `#131A26` broadcast surfaces.
- **JetBrains AI Readiness:** `.junie/guidelines.md` + `.idea/runConfigurations/` (`Dev Server`, `Vitest Suite`, `Typecheck`).

## Built With
TypeScript, React 19, Vite, Tailwind CSS v4, HTML5 Canvas, Vitest, JetBrains WebStorm / Junie Guidelines, GitHub Pages.
