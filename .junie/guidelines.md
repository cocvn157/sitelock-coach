# SiteLock Coach — JetBrains AI (Junie) Engineering Guidelines

This document defines the typed tactical FPS economy invariants, 45-second post-plant timer contracts, replay verification guarantees, and UI craft rules for **SiteLock Coach** (Category 1 — VALORANT).

## 1. Architecture Boundaries
- `shared/` — Pure, runtime-agnostic TypeScript simulation engine (`tacticalEngine.ts`, `scenarios.ts`, `types.ts`). Zero DOM, zero `window`, zero network I/O, zero non-deterministic `Math.random()` or `Date.now()` in simulation paths.
- `web/` — React 19 + Vite + Tailwind v4 + HiDPI HTML5 `<canvas>` tactical coaching workbench. Consumes `@shared/*` directly. All numeric telemetry renders with `font-variant-numeric: tabular-nums` (`IBM Plex Mono`).
- `.idea/` — Shared JetBrains WebStorm / IntelliJ IDEA module and runnable configurations (`Dev Server`, `Vitest Suite`, `Typecheck`).

## 2. Typed Tactical FPS Invariants (Must Never Break)
1. **Deterministic PRNG & Replay Contract:**
   Every tick evaluation derives entropy solely from `fnv1a32` seeded with `(scenarioId, tick, counterfactualMode, roundSeed)` piped into `mulberry32`. Re-running `simulatePostPlant(scenarioId, counterfactualMode, seed)` with identical inputs must yield bit-identical `digestHex` and `0 bps` drift (`maxInvariantDriftBps === 0`).
2. **Post-Plant Spike Timer & Defuse Half-Tick Rules:**
   - Spike detonation window is strictly `45.0` seconds (`tick` `0..45`, `spikeRemainingSec = 45 - tick`).
   - Full spike defuse requires `7.0s`; the half-defuse checkpoint requires `3.5s` (`HALF_DEFUSE_SEC = 3.5`, `FULL_DEFUSE_SEC = 7.0`).
   - `defuseMarginSec = spikeRemainingSec - (halfTickSecured ? 3.5 : 7.0)` when retake pressure reaches the spike; negative margin denotes an unwinnable defuse race unless a smoke/molly stalls earlier.
3. **Buy-Round Economy & Loss-Bonus Streak Rules:**
   - Loss-bonus progression is strictly `[1900, 2400, 2900]` (loss streak 1, 2, 3+ credits per player; capped at `2900`).
   - Every scenario evaluates all 4 buy tiers (`Full Buy`, `Half-Buy + Rifle Drop`, `Bonus Hold`, `Eco Save`) against team credit bank, enemy credit bank, and Ult-orb break-points (`orbDelta`, `ultReadyNextRound`).
   - Recommended buy tier maximizes a deterministic utility objective combining next-round Full-Buy probability (`%`) and current round-win delta (`bps`).
4. **Exact 5-Factor Basis-Point Conservation:**
   For every `PostPlantTickSnapshot`:
   ```ts
   sum(attribution.map(f => f.deltaBps)) === rawDeltaBps
   siteHoldWinRateBps === clamp(baselineHoldBps + rawDeltaBps, 500, 9500)
   ```
   The 5 attribution dimensions are fixed and exhaustive:
   - `utilityLock` (Smoke & Molly Delay)
   - `chokeDenial` (Choke Control Coverage %)
   - `tradeSpacing` (Crossfire & Trade Spacing)
   - `spikeClock` (45s Spike & 3.5s Half-Tick Margin)
   - `economyLeverage` (Buy-Tier & Ult-Orb Leverage)
5. **Counterfactual Utility Invariant:**
   `counterfactualMode` toggles strictly between `"double_smoke_molly"` (`Double-Smoke + Delay Mollies`) and `"dry_peek_retake"` (`Dry-Peek 3v3 Retake`). On every scenario's utility-window ticks, `double_smoke_molly` yields higher `chokeControlPct` and strictly positive `counterfactualUpliftBps` over `dry_peek_retake`.
6. **Defensive-Only & Zero-Secret Policy:**
   No external API keys, no live game-client memory hooks, no scraped copyrighted assets. All schematics are original geometric vector footprints.

## 3. Deterministic Export Schema (`sitelock.scouting.v1`)
Exported JSON scouting cards conform strictly to `CoachScoutingCardExport`:
- `schemaVersion`: `"sitelock.scouting.v1"`
- `scenarioId`: `"ascent-a" | "haven-c" | "bind-b"`
- `seed`: unsigned 32-bit integer
- `counterfactualMode`: `"double_smoke_molly" | "dry_peek_retake"`
- `economyDecision`: `{ recommendedTier, nextRoundFullBuyPct, roundWinDeltaBps, lossBonusCredits, ultOrbBreakPoints }`
- `replayVerification`: `{ valid: boolean; ticksChecked: number; digestHex: string; maxInvariantDriftBps: number }`
- `summary`: `{ startHoldPct, endHoldPct, counterfactualUpliftPct, peakChokeControlPct, defuseHalfTickSafeUntilSec }`

## 4. Mandatory Verification Commands
Run all three before any commit or push:
1. `npx.cmd vitest run` — Must pass all 48+ unit and invariant tests.
2. `npx.cmd tsc --noEmit` — Must exit `0` with zero TypeScript errors.
3. `npm.cmd run build` — Must emit a clean production bundle in `dist/`.
