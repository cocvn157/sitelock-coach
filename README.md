# SiteLock Coach

Deterministic **VALORANT** round economy, utility-trade, and 45-second post-plant retake coaching workbench built for **Cloud9 × JetBrains: Sky's The Limit Hackathon 2026** (**Category 1 — VALORANT (Entry #2 alongside `SkyScout Tactics`)** + **JetBrains `$1,000` AI Bonus**).

- **Live App:** https://cocvn157.github.io/sitelock-coach/
- **Repository:** https://github.com/cocvn157/sitelock-coach
- **Demo Video (HD):** https://cdn.jsdelivr.net/gh/cocvn157/sitelock-coach@media/sitelock-coach-demo.mp4

## Core Capabilities

1. **Deterministic Tactical Round & Economy Engine (`shared/tacticalEngine.ts`):**
   - **3 Map-State Scenarios:** `Ascent A-Main Split`, `Haven C-Long Crunch`, and `Bind Hookah + Bath Pinch` simulated across 46 deterministic post-plant ticks (`0..45s`) using `fnv1a32` + `mulberry32`.
   - **Buy-Round Economy Optimizer:** Models team/enemy credit banks, standard `[1900, 2400, 2900]` loss-bonus streaks, carryover rifles, and Ult-orb break-points, ranking `Full Buy`, `Half-Buy + Rifle Drop`, `Bonus Hold`, and `Eco Save` with exact next-round Full-Buy probability (`%`) and round-win delta (`bps`).
   - **Utility-Trade & Post-Plant Retake Solver:** Interactive `45s` post-plant timeline scrubber + counterfactual utility toggle (`Double-Smoke + Delay Mollies` vs `Dry-Peek 3v3 Retake`), computing Site Hold Win-Rate `%`, Choke Control Coverage `%`, 5-factor basis-point attribution (`sum(attribution) === rawDeltaBps`), and spike defuse margin against `7.0s` full / `3.5s` half-tick checkpoints.
   - **Exportable Coach Scouting Card (`sitelock.scouting.v1`):** Double-pass replay verification (`0 bps` drift) with `.json` and `.md` export.

2. **JetBrains AI & IDE Integration (`.junie/` & `.idea/`):**
   - `.junie/guidelines.md` codifies typed tactical FPS economy invariants, `45s` / `7.0s` / `3.5s` spike timer rules, and deterministic verification contracts.
   - `.idea/` provides ready-to-run JetBrains configurations (`Dev Server`, `Vitest Suite`, `Typecheck`).

## Quick Start

```bash
npm.cmd install
npx.cmd vitest run
npx.cmd tsc --noEmit
npm.cmd run build
```

## Keyboard Shortcuts

- `1` / `2` / `3` — Switch VALORANT map scenario
- `Space` — Play / Pause 45-second post-plant timeline
- `C` — Toggle counterfactual (`Double-Smoke + Delay Mollies` vs `Dry-Peek 3v3 Retake`)
- `R` — Reset post-plant clock to `+0s`

## License

MIT — see [LICENSE](LICENSE).
