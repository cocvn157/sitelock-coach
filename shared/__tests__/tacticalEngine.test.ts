import { describe, expect, it } from "vitest";
import { SCENARIO_LIST, TACTICAL_SCENARIOS } from "../scenarios";
import {
  buildScoutingCardExport,
  clamp,
  computeLossBonus,
  evaluateEconomy,
  fnv1a32,
  formatScoutingCardMarkdown,
  FULL_DEFUSE_SEC,
  HALF_DEFUSE_SEC,
  LOSS_BONUS_TABLE,
  mulberry32,
  simulatePostPlant,
  SPIKE_DURATION_SEC,
} from "../tacticalEngine";
import type { ScenarioId } from "../types";

const SCENARIO_IDS: ScenarioId[] = ["ascent-a", "haven-c", "bind-b"];

describe("PRNG & Hashing Determinism", () => {
  it("fnv1a32 produces identical unsigned 32-bit hashes for identical inputs", () => {
    const a = fnv1a32("ascent-a:22:double_smoke_molly:90421");
    const b = fnv1a32("ascent-a:22:double_smoke_molly:90421");
    expect(a).toBe(b);
    expect(a).toBeGreaterThanOrEqual(0);
    expect(a).toBeLessThanOrEqual(0xffffffff);
  });

  it("fnv1a32 distinguishes scenario, tick, and counterfactual mode", () => {
    const h1 = fnv1a32("ascent-a:22:double_smoke_molly:90421");
    const h2 = fnv1a32("ascent-a:22:dry_peek_retake:90421");
    const h3 = fnv1a32("haven-c:22:double_smoke_molly:90421");
    expect(h1).not.toBe(h2);
    expect(h1).not.toBe(h3);
  });

  it("mulberry32 emits deterministic floats in [0, 1)", () => {
    const r1 = mulberry32(90421);
    const r2 = mulberry32(90421);
    for (let i = 0; i < 20; i++) {
      const v1 = r1();
      const v2 = r2();
      expect(v1).toBe(v2);
      expect(v1).toBeGreaterThanOrEqual(0);
      expect(v1).toBeLessThan(1);
    }
  });

  it("clamp enforces lower and upper bounds cleanly", () => {
    expect(clamp(-10, 0, 100)).toBe(0);
    expect(clamp(150, 0, 100)).toBe(100);
    expect(clamp(42, 0, 100)).toBe(42);
  });
});

describe("Scenario Blueprints & Geometry Integrity", () => {
  it("exposes exactly 3 canonical VALORANT scenarios", () => {
    expect(SCENARIO_LIST).toHaveLength(3);
    expect(SCENARIO_LIST.map((s) => s.id)).toEqual([
      "ascent-a",
      "haven-c",
      "bind-b",
    ]);
  });

  it.each(SCENARIO_IDS)(
    "%s defines valid vector schematic bounds, smokes, mollies, and 3v3 anchors",
    (id) => {
      const s = TACTICAL_SCENARIOS[id];
      expect(s.schematic.width).toBe(1000);
      expect(s.schematic.height).toBe(640);
      expect(s.schematic.walls.length).toBeGreaterThanOrEqual(6);
      expect(s.schematic.zones.length).toBeGreaterThanOrEqual(5);
      expect(s.schematic.smokes).toHaveLength(2);
      expect(s.schematic.mollies).toHaveLength(2);
      expect(s.schematic.attackerAnchors).toHaveLength(3);
      expect(s.schematic.defenderRetakePaths).toHaveLength(3);
      expect(s.schematic.chokeCones.length).toBeGreaterThanOrEqual(3);
    },
  );
});

describe("Buy-Round Economy Optimizer & Loss-Bonus Streak", () => {
  it("enforces standard VALORANT loss-bonus table [1900, 2400, 2900]", () => {
    expect(LOSS_BONUS_TABLE).toEqual({ 1: 1900, 2: 2400, 3: 2900 });
    expect(computeLossBonus(0)).toEqual({
      currentLossBonusCredits: 0,
      nextLossBonusCredits: 1900,
    });
    expect(computeLossBonus(1)).toEqual({
      currentLossBonusCredits: 1900,
      nextLossBonusCredits: 2400,
    });
    expect(computeLossBonus(2)).toEqual({
      currentLossBonusCredits: 2400,
      nextLossBonusCredits: 2900,
    });
    expect(computeLossBonus(3)).toEqual({
      currentLossBonusCredits: 2900,
      nextLossBonusCredits: 2900,
    });
  });

  it("evaluates all 4 required buy tiers on every economy pass", () => {
    const analysis = evaluateEconomy(TACTICAL_SCENARIOS["ascent-a"].economy);
    expect(analysis.tiers.map((t) => t.label)).toEqual([
      "Full Buy",
      "Half-Buy + Rifle Drop",
      "Bonus Hold",
      "Eco Save",
    ]);
  });

  it("recommends Full Buy when team bank + carryover rifles exceed 19,500 credits", () => {
    const analysis = evaluateEconomy(TACTICAL_SCENARIOS["haven-c"].economy);
    expect(analysis.recommendedTier).toBe("full_buy");
    expect(analysis.recommendedLabel).toBe("Full Buy");
  });

  it("recommends Half-Buy + Rifle Drop on Ascent A-Main mid-bank loss streak 2", () => {
    const analysis = evaluateEconomy(TACTICAL_SCENARIOS["ascent-a"].economy);
    expect(analysis.recommendedTier).toBe("half_buy_rifle_drop");
    const halfTier = analysis.tiers.find(
      (t) => t.tier === "half_buy_rifle_drop",
    );
    expect(halfTier?.nextRoundFullBuyPct).toBeGreaterThanOrEqual(80);
  });

  it("recommends Bonus Hold when 3 rifles survive on a tight bank", () => {
    const analysis = evaluateEconomy({
      ourTeamCredits: 7200,
      enemyTeamCredits: 21000,
      lossStreak: 1,
      aliveCarryoverRifles: 3,
      ultOrbsControlled: 2,
      ultPointsToThreshold: 2,
    });
    expect(analysis.recommendedTier).toBe("bonus_hold");
  });

  it("recommends Eco Save when bank is starved and 0 rifles carry over", () => {
    const analysis = evaluateEconomy({
      ourTeamCredits: 6200,
      enemyTeamCredits: 23500,
      lossStreak: 1,
      aliveCarryoverRifles: 0,
      ultOrbsControlled: 1,
      ultPointsToThreshold: 2,
    });
    expect(analysis.recommendedTier).toBe("eco_save");
    const ecoTier = analysis.tiers.find((t) => t.tier === "eco_save");
    expect(ecoTier?.nextRoundFullBuyPct).toBeGreaterThanOrEqual(82);
  });

  it("computes positive ult-orb value and ult breakpoints within bounds", () => {
    const analysis = evaluateEconomy({
      ourTeamCredits: 15000,
      enemyTeamCredits: 18000,
      lossStreak: 2,
      aliveCarryoverRifles: 1,
      ultOrbsControlled: 2,
      ultPointsToThreshold: 1,
    });
    expect(analysis.ultOrbValueCredits).toBe(1400);
    expect(analysis.tiers[0].ultOrbBreakPoints).toBe(3);
  });

  it("maintains credit delta and average credit arithmetic accurately", () => {
    const analysis = evaluateEconomy({
      ourTeamCredits: 15000,
      enemyTeamCredits: 20000,
      lossStreak: 1,
      aliveCarryoverRifles: 0,
      ultOrbsControlled: 0,
      ultPointsToThreshold: 3,
    });
    expect(analysis.ourAvgCredits).toBe(3000);
    expect(analysis.enemyAvgCredits).toBe(4000);
    expect(analysis.creditDelta).toBe(-5000);
  });
});

describe("45s Post-Plant Simulation & Attribution Conservation", () => {
  it("uses exact VALORANT spike constants 45s / 7.0s full / 3.5s half", () => {
    expect(SPIKE_DURATION_SEC).toBe(45);
    expect(FULL_DEFUSE_SEC).toBe(7.0);
    expect(HALF_DEFUSE_SEC).toBe(3.5);
  });

  it.each(SCENARIO_IDS)(
    "%s simulates 46 ticks (0..45) with 0 bps replay drift",
    (id) => {
      const sim = simulatePostPlant(id, "double_smoke_molly");
      expect(sim.timeline).toHaveLength(46);
      expect(sim.timeline[0].spikeRemainingSec).toBe(45);
      expect(sim.timeline[45].spikeRemainingSec).toBe(0);
      expect(sim.replayVerification.valid).toBe(true);
      expect(sim.replayVerification.ticksChecked).toBe(46);
      expect(sim.replayVerification.maxInvariantDriftBps).toBe(0);
      expect(sim.replayVerification.digestHex).toMatch(/^[0-9a-f]{8}$/);
    },
  );

  it.each(SCENARIO_IDS)(
    "%s conserves 5-factor attribution sum === rawDeltaBps on every tick",
    (id) => {
      for (const mode of ["double_smoke_molly", "dry_peek_retake"] as const) {
        const sim = simulatePostPlant(id, mode);
        for (const snap of sim.timeline) {
          expect(snap.attribution).toHaveLength(5);
          const sum = snap.attribution.reduce((a, b) => a + b.deltaBps, 0);
          expect(sum).toBe(snap.rawDeltaBps);
          expect(snap.siteHoldWinRateBps).toBe(
            clamp(snap.baselineHoldBps + snap.rawDeltaBps, 500, 9500),
          );
          expect(snap.siteHoldWinRatePct).toBe(
            Number((snap.siteHoldWinRateBps / 100).toFixed(1)),
          );
        }
      }
    },
  );

  it.each(SCENARIO_IDS)(
    "%s produces bit-identical replay digests across independent runs",
    (id) => {
      const r1 = simulatePostPlant(id, "double_smoke_molly");
      const r2 = simulatePostPlant(id, "double_smoke_molly");
      expect(r1.replayVerification.digestHex).toBe(
        r2.replayVerification.digestHex,
      );
      expect(r1.timeline).toEqual(r2.timeline);
    },
  );

  it.each(SCENARIO_IDS)(
    "%s shows strictly higher choke control and win-rate under Double-Smoke + Delay Mollies during utility window",
    (id) => {
      const smokeSim = simulatePostPlant(id, "double_smoke_molly");
      const drySim = simulatePostPlant(id, "dry_peek_retake");
      expect(smokeSim.replayVerification.digestHex).not.toBe(
        drySim.replayVerification.digestHex,
      );

      for (let tick = 6; tick <= 34; tick++) {
        expect(smokeSim.timeline[tick].chokeControlPct).toBeGreaterThan(
          drySim.timeline[tick].chokeControlPct,
        );
        expect(smokeSim.timeline[tick].counterfactualUpliftBps).toBeGreaterThan(
          0,
        );
        expect(smokeSim.timeline[tick].siteHoldWinRateBps).toBeGreaterThan(
          drySim.timeline[tick].siteHoldWinRateBps,
        );
      }
    },
  );

  it.each(SCENARIO_IDS)(
    "%s maintains valid 3v3 unit coordinates inside schematic viewport",
    (id) => {
      const sim = simulatePostPlant(id, "double_smoke_molly");
      for (const snap of sim.timeline) {
        expect(snap.unitPositions).toHaveLength(6);
        for (const u of snap.unitPositions) {
          expect(u.x).toBeGreaterThanOrEqual(0);
          expect(u.x).toBeLessThanOrEqual(1000);
          expect(u.y).toBeGreaterThanOrEqual(0);
          expect(u.y).toBeLessThanOrEqual(640);
        }
      }
    },
  );

  it("flags Detonation Guaranteed when spike remaining < 3.5s", () => {
    const sim = simulatePostPlant("ascent-a", "double_smoke_molly");
    expect(sim.timeline[42].spikeRemainingSec).toBe(3);
    expect(sim.timeline[42].halfTickRiskLabel).toBe("Detonation Guaranteed");
    expect(sim.timeline[45].defuseMarginSec).toBeLessThan(0);
  });

  it("tracks active smoke and molly windows accurately across ticks", () => {
    const sim = simulatePostPlant("ascent-a", "double_smoke_molly");
    expect(sim.timeline[10].activeSmokesCount).toBe(2);
    expect(sim.timeline[10].activeMolliesCount).toBe(0);
    expect(sim.timeline[26].activeMolliesCount).toBe(1);
    expect(sim.timeline[31].activeMolliesCount).toBe(2);

    const dry = simulatePostPlant("ascent-a", "dry_peek_retake");
    expect(dry.timeline[10].activeSmokesCount).toBe(0);
    expect(dry.timeline[31].activeMolliesCount).toBe(0);
  });

  it("honors economy overrides deterministically", () => {
    const lowEco = simulatePostPlant("ascent-a", "double_smoke_molly", undefined, {
      ourTeamCredits: 5500,
      aliveCarryoverRifles: 0,
    });
    const highEco = simulatePostPlant("ascent-a", "double_smoke_molly", undefined, {
      ourTeamCredits: 24500,
      aliveCarryoverRifles: 3,
    });
    expect(lowEco.economy.recommendedTier).toBe("eco_save");
    expect(highEco.economy.recommendedTier).toBe("full_buy");
    expect(highEco.timeline[20].siteHoldWinRateBps).toBeGreaterThan(
      lowEco.timeline[20].siteHoldWinRateBps,
    );
  });
});

describe("Coach Scouting Card Export (JSON & Markdown)", () => {
  it.each(SCENARIO_IDS)(
    "%s exports schema sitelock.scouting.v1 with 6 key checkpoints",
    (id) => {
      const sim = simulatePostPlant(id, "double_smoke_molly");
      const card = buildScoutingCardExport(sim);
      expect(card.schemaVersion).toBe("sitelock.scouting.v1");
      expect(card.scenarioId).toBe(id);
      expect(card.replayVerification.valid).toBe(true);
      expect(card.replayVerification.maxInvariantDriftBps).toBe(0);
      expect(card.keyTicks).toHaveLength(6);
      expect(card.summary.counterfactualUpliftPct).toBeGreaterThan(0);

      const md = formatScoutingCardMarkdown(card);
      expect(md).toContain("SiteLock Coach");
      expect(md).toContain(card.scenarioName);
      expect(md).toContain(card.replayVerification.digestHex);
    },
  );

  it("produces distinct replay digests when seed changes while maintaining 0 bps drift", () => {
    const a = simulatePostPlant("ascent-a", "double_smoke_molly", 11111);
    const b = simulatePostPlant("ascent-a", "double_smoke_molly", 22222);
    expect(a.replayVerification.digestHex).not.toBe(
      b.replayVerification.digestHex,
    );
    expect(a.replayVerification.maxInvariantDriftBps).toBe(0);
    expect(b.replayVerification.maxInvariantDriftBps).toBe(0);
  });

  it.each(SCENARIO_IDS)(
    "%s reaches peak choke control >= 80% and turning point inside [15..38]",
    (id) => {
      const sim = simulatePostPlant(id, "double_smoke_molly");
      expect(sim.peakChokeControlPct).toBeGreaterThanOrEqual(80);
      expect(sim.turningPointTick).toBeGreaterThanOrEqual(15);
      expect(sim.turningPointTick).toBeLessThanOrEqual(38);
    },
  );

  it.each(SCENARIO_IDS)(
    "%s exposes half-tick pressure earlier under Dry-Peek 3v3 Retake than Double-Smoke + Delay Mollies",
    (id) => {
      const smokeSim = simulatePostPlant(id, "double_smoke_molly");
      const drySim = simulatePostPlant(id, "dry_peek_retake");
      expect(drySim.timeline[24].halfTickSecured).toBe(true);
      expect(smokeSim.timeline[24].halfTickSecured).toBe(false);
    },
  );

  it("evaluates spike half-tick boundaries at 7.0s (tick 38), 4.0s (tick 41), and 3.5s (tick 42)", () => {
    const sim = simulatePostPlant("haven-c", "double_smoke_molly");
    expect(sim.timeline[38].spikeRemainingSec).toBe(7);
    expect(sim.timeline[39].spikeRemainingSec).toBe(6);
    expect(sim.timeline[39].halfTickRiskLabel).toBe("Safe vs 7.0s Full");
    expect(sim.timeline[41].spikeRemainingSec).toBe(4);
    expect(sim.timeline[41].halfTickRiskLabel).toBe("Half-Tick Race (3.5s)");
    expect(sim.timeline[42].spikeRemainingSec).toBe(3);
    expect(sim.timeline[42].halfTickRiskLabel).toBe("Detonation Guaranteed");
  });

  it("round-trips JSON scouting export cleanly and formats 6 markdown table rows", () => {
    const sim = simulatePostPlant("bind-b", "double_smoke_molly");
    const card = buildScoutingCardExport(sim);
    const parsed = JSON.parse(JSON.stringify(card));
    expect(parsed).toEqual(card);

    const md = formatScoutingCardMarkdown(card);
    const tableRows = md
      .split("\n")
      .filter((line) => line.startsWith("| +"));
    expect(tableRows).toHaveLength(6);
  });

  it("verifies Bind B default preset triggers loss-streak 3 (2900 credits) floor", () => {
    const sim = simulatePostPlant("bind-b", "double_smoke_molly");
    expect(sim.economy.currentLossBonusCredits).toBe(2900);
    expect(sim.economy.nextLossBonusCredits).toBe(2900);
    expect(sim.economy.recommendedTier).toBe("half_buy_rifle_drop");
  });

  it("caps siteHoldWinRateBps inside [500, 9500] even under extreme credit inputs", () => {
    const sim = simulatePostPlant("haven-c", "double_smoke_molly", undefined, {
      ourTeamCredits: 45000,
      enemyTeamCredits: 0,
      aliveCarryoverRifles: 5,
      ultOrbsControlled: 2,
      ultPointsToThreshold: 1,
    });
    for (const snap of sim.timeline) {
      expect(snap.siteHoldWinRateBps).toBeGreaterThanOrEqual(500);
      expect(snap.siteHoldWinRateBps).toBeLessThanOrEqual(9500);
    }
  });

  it("assigns distinct phase labels across the 45-second timeline", () => {
    const sim = simulatePostPlant("ascent-a", "double_smoke_molly");
    const phases = new Set(sim.timeline.map((t) => t.phaseLabel));
    expect(phases.has("Initial Lock")).toBe(true);
    expect(phases.has("Smoke Isolation")).toBe(true);
    expect(phases.has("Molly Delay")).toBe(true);
    expect(phases.has("Half-Tick Race")).toBe(true);
    expect(phases.has("Detonation Lock")).toBe(true);
  });
});
