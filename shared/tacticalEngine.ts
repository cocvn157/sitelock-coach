import { TACTICAL_SCENARIOS } from "./scenarios";
import type {
  AttributionFactor,
  BuyTierEvaluation,
  BuyTierId,
  CoachScoutingCardExport,
  CounterfactualMode,
  EconomyAnalysis,
  EconomyInput,
  LossStreakCount,
  PostPlantSimulationResult,
  PostPlantTickSnapshot,
  ReplayVerificationResult,
  ScenarioId,
  TacticalScenario,
  UnitPosition,
} from "./types";

export const SPIKE_DURATION_SEC = 45;
export const FULL_DEFUSE_SEC = 7.0;
export const HALF_DEFUSE_SEC = 3.5;

export const LOSS_BONUS_TABLE: Record<1 | 2 | 3, 1900 | 2400 | 2900> = {
  1: 1900,
  2: 2400,
  3: 2900,
};

const FULL_BUY_TEAM_THRESHOLD = 19500; // ~3,900/player (Rifle + Heavy Shield + Core Util)
const HALF_BUY_TEAM_COST = 10400; // 2 Rifles + 3 Sheriffs/Spectres + Light Utility

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function fnv1a32(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function computeLossBonus(lossStreak: LossStreakCount): {
  currentLossBonusCredits: 0 | 1900 | 2400 | 2900;
  nextLossBonusCredits: 1900 | 2400 | 2900;
} {
  if (lossStreak === 0) {
    return { currentLossBonusCredits: 0, nextLossBonusCredits: LOSS_BONUS_TABLE[1] };
  }
  const current = LOSS_BONUS_TABLE[lossStreak];
  const nextKey = (Math.min(3, lossStreak + 1) as 1 | 2 | 3);
  return {
    currentLossBonusCredits: current,
    nextLossBonusCredits: LOSS_BONUS_TABLE[nextKey],
  };
}

export function evaluateEconomy(input: EconomyInput): EconomyAnalysis {
  const { currentLossBonusCredits, nextLossBonusCredits } = computeLossBonus(
    input.lossStreak,
  );
  const ourAvgCredits = Math.round(input.ourTeamCredits / 5);
  const enemyAvgCredits = Math.round(input.enemyTeamCredits / 5);
  const creditDelta = input.ourTeamCredits - input.enemyTeamCredits;
  const orbValue = input.ultOrbsControlled * 700;

  const rifleCarryoverValue = input.aliveCarryoverRifles * 2900;
  const effectiveFullBuyNeed = Math.max(0, FULL_BUY_TEAM_THRESHOLD - rifleCarryoverValue);
  const nextLossTeamFloor = nextLossBonusCredits * 5 + input.ultOrbsControlled * 1000;

  const ultBreakPoints = Math.max(
    0,
    Math.min(3, Math.floor((input.ultOrbsControlled + 1) / Math.max(1, input.ultPointsToThreshold))),
  );

  const buildTier = (tier: BuyTierId): BuyTierEvaluation => {
    if (tier === "full_buy") {
      const viable = input.ourTeamCredits + rifleCarryoverValue >= FULL_BUY_TEAM_THRESHOLD;
      const spend = viable
        ? Math.min(input.ourTeamCredits, effectiveFullBuyNeed)
        : input.ourTeamCredits;
      const reserve = Math.max(0, input.ourTeamCredits - spend);
      const nextMin = reserve + nextLossTeamFloor;
      const nextFullBuyPct = clamp(
        Math.round(((nextMin - 11500) / 10000) * 100),
        12,
        98,
      );
      const winDeltaBps = viable
        ? clamp(Math.round(320 + creditDelta / 30 + ultBreakPoints * 85), -450, 950)
        : -620;
      return {
        tier,
        label: "Full Buy",
        teamSpendCredits: spend,
        reserveCredits: reserve,
        nextRoundGuaranteedMinCredits: nextMin,
        nextRoundFullBuyPct: nextFullBuyPct,
        roundWinDeltaBps: winDeltaBps,
        expectedRoundWinPct: Number(((5000 + winDeltaBps) / 100).toFixed(1)),
        ultOrbBreakPoints: ultBreakPoints,
        viable,
        rationale: viable
          ? "Full rifles, heavy shields, and layered smoke/molly suite unlocked cleanly."
          : "Insufficient bank for 5-rifle utility buy without breaking next-round economy.",
      };
    }

    if (tier === "half_buy_rifle_drop") {
      const viable = input.ourTeamCredits >= 9500;
      const spend = Math.min(input.ourTeamCredits, HALF_BUY_TEAM_COST);
      const reserve = Math.max(0, input.ourTeamCredits - spend);
      const nextMin = reserve + nextLossTeamFloor;
      const nextFullBuyPct = clamp(
        Math.round(((nextMin - 10200) / 9200) * 100),
        38,
        96,
      );
      const winDeltaBps = viable
        ? clamp(Math.round(115 + ultBreakPoints * 95 + (input.lossStreak >= 2 ? 90 : 0)), -180, 520)
        : -340;
      return {
        tier,
        label: "Half-Buy + Rifle Drop",
        teamSpendCredits: spend,
        reserveCredits: reserve,
        nextRoundGuaranteedMinCredits: nextMin,
        nextRoundFullBuyPct: nextFullBuyPct,
        roundWinDeltaBps: winDeltaBps,
        expectedRoundWinPct: Number(((5000 + winDeltaBps) / 100).toFixed(1)),
        ultOrbBreakPoints: ultBreakPoints,
        viable,
        rationale:
          "Fund 2 hero rifles + full controller/initiator util while preserving guaranteed Full Buy next round.",
      };
    }

    if (tier === "bonus_hold") {
      const viable = input.aliveCarryoverRifles >= 2;
      const spend = Math.min(input.ourTeamCredits, 4600);
      const reserve = Math.max(0, input.ourTeamCredits - spend);
      const nextMin = reserve + nextLossTeamFloor;
      const nextFullBuyPct = clamp(
        Math.round(((nextMin - 9500) / 8500) * 100),
        68,
        99,
      );
      const winDeltaBps = viable
        ? clamp(Math.round(145 + input.aliveCarryoverRifles * 55 + ultBreakPoints * 60), -120, 620)
        : -490;
      return {
        tier,
        label: "Bonus Hold",
        teamSpendCredits: spend,
        reserveCredits: reserve,
        nextRoundGuaranteedMinCredits: nextMin,
        nextRoundFullBuyPct: nextFullBuyPct,
        roundWinDeltaBps: winDeltaBps,
        expectedRoundWinPct: Number(((5000 + winDeltaBps) / 100).toFixed(1)),
        ultOrbBreakPoints: ultBreakPoints,
        viable,
        rationale: viable
          ? "Keep carryover rifles + buy utility/armor to bleed enemy economy and bank for rifle war."
          : "Too few surviving rifles to contest a full-buy defense on bonus.",
      };
    }

    // eco_save
    const spend = Math.min(input.ourTeamCredits, 2200);
    const reserve = Math.max(0, input.ourTeamCredits - spend);
    const nextMin = reserve + nextLossTeamFloor;
    const nextFullBuyPct = clamp(Math.round(((nextMin - 9000) / 8000) * 100), 82, 100);
    const winDeltaBps = -380 + ultBreakPoints * 45;
    return {
      tier: "eco_save",
      label: "Eco Save",
      teamSpendCredits: spend,
      reserveCredits: reserve,
      nextRoundGuaranteedMinCredits: nextMin,
      nextRoundFullBuyPct: nextFullBuyPct,
      roundWinDeltaBps: winDeltaBps,
      expectedRoundWinPct: Number(((5000 + winDeltaBps) / 100).toFixed(1)),
      ultOrbBreakPoints: ultBreakPoints,
      viable: true,
      rationale:
        "Save credits & farm orb points so the next round hits 100% Full Buy + Ult breakpoint.",
    };
  };

  const tiers: BuyTierEvaluation[] = [
    buildTier("full_buy"),
    buildTier("half_buy_rifle_drop"),
    buildTier("bonus_hold"),
    buildTier("eco_save"),
  ];

  // Deterministic policy selection: score viable options on round win delta + next-round Full-Buy continuity
  const ranked = [...tiers].sort((a, b) => {
    const scoreA =
      (a.viable ? 10000 : -10000) + a.roundWinDeltaBps * 2.1 + a.nextRoundFullBuyPct * 14;
    const scoreB =
      (b.viable ? 10000 : -10000) + b.roundWinDeltaBps * 2.1 + b.nextRoundFullBuyPct * 14;
    return scoreB - scoreA;
  });

  const best = ranked[0];

  return {
    currentLossBonusCredits,
    nextLossBonusCredits,
    ourAvgCredits,
    enemyAvgCredits,
    creditDelta,
    ultOrbValueCredits: orbValue,
    recommendedTier: best.tier,
    recommendedLabel: best.label,
    tiers,
  };
}

function getPhaseLabel(tick: number): string {
  if (tick <= 6) return "Initial Lock";
  if (tick <= 21) return "Smoke Isolation";
  if (tick <= 34) return "Molly Delay";
  if (tick <= 40) return "Half-Tick Race";
  return "Detonation Lock";
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp(t, 0, 1);
}

function samplePolyline(
  waypoints: Array<{ x: number; y: number }>,
  progress: number,
): { x: number; y: number } {
  if (waypoints.length === 0) return { x: 500, y: 320 };
  if (waypoints.length === 1) return waypoints[0];
  const clamped = clamp(progress, 0, 1);
  const segCount = waypoints.length - 1;
  const scaled = clamped * segCount;
  const idx = Math.min(segCount - 1, Math.floor(scaled));
  const localT = scaled - idx;
  return {
    x: lerp(waypoints[idx].x, waypoints[idx + 1].x, localT),
    y: lerp(waypoints[idx].y, waypoints[idx + 1].y, localT),
  };
}

function computeModeSnapshot(
  scenario: TacticalScenario,
  tick: number,
  mode: CounterfactualMode,
  seed: number,
  economy: EconomyAnalysis,
): {
  winRateBps: number;
  chokeControlPct: number;
  activeSmokesCount: number;
  activeMolliesCount: number;
  defuseMarginSec: number;
  halfTickSecured: boolean;
  attribution: AttributionFactor[];
  rawDeltaBps: number;
  unitPositions: UnitPosition[];
  coachCallout: string;
} {
  const rng = mulberry32(
    fnv1a32(`${scenario.id}:${tick}:${mode}:${seed >>> 0}`),
  );
  const microJitter = Math.round((rng() - 0.5) * 44);
  const spikeRemainingSec = SPIKE_DURATION_SEC - tick;

  const isSmokeMolly = mode === "double_smoke_molly";
  const activeSmokes = isSmokeMolly
    ? scenario.schematic.smokes.filter(
        (s) => tick >= s.startTick && tick <= s.endTick,
      )
    : [];
  const activeMollies = isSmokeMolly
    ? scenario.schematic.mollies.filter(
        (m) => tick >= m.startTick && tick <= m.endTick,
      )
    : [];

  // Choke control coverage (%)
  const baseChokePct = isSmokeMolly ? 34 : 26;
  const smokeBonusPct = activeSmokes.length * 26;
  const mollyBonusPct = activeMollies.length * 16;
  const lateTimeDecay = tick > 36 ? (tick - 36) * 2 : 0;
  const chokeControlPct = clamp(
    Math.round(baseChokePct + smokeBonusPct + mollyBonusPct - lateTimeDecay),
    18,
    98,
  );

  // 5-factor basis-point attribution (must sum strictly to rawDeltaBps)
  const utilityLockBps = isSmokeMolly
    ? activeSmokes.length * 410 + activeMollies.length * 490 + 180
    : -420 + (tick > 24 ? -180 : 0);

  const chokeDenialBps = isSmokeMolly
    ? Math.round((chokeControlPct - 45) * 14)
    : Math.round((chokeControlPct - 45) * 10) - 140;

  const tradeSpacingBps = isSmokeMolly
    ? 290 + Math.round(Math.sin(tick * 0.14) * 55)
    : -310 - Math.round((tick / 45) * 210);

  // Spike clock acceleration after 25s if utility stalled defenders
  const clockPressure =
    tick < 15
      ? -110 + tick * 8
      : tick <= 35
        ? 90 + (tick - 15) * 42
        : 930 + (tick - 35) * 185;
  const spikeClockBps = isSmokeMolly
    ? clockPressure + microJitter
    : Math.round(clockPressure * 0.42) - 240 + microJitter;

  const recTierEval =
    economy.tiers.find((t) => t.tier === economy.recommendedTier) ?? economy.tiers[0];
  const economyLeverageBps = Math.round(recTierEval.roundWinDeltaBps * 0.45);

  const attribution: AttributionFactor[] = [
    {
      key: "utilityLock",
      label: "Smoke & Molly Delay",
      deltaBps: utilityLockBps,
      detail: isSmokeMolly
        ? `${activeSmokes.length} smoke(s), ${activeMollies.length} molly active`
        : "Zero delay utility — defenders dry-swing uncontested",
    },
    {
      key: "chokeDenial",
      label: "Choke Control %",
      deltaBps: chokeDenialBps,
      detail: `${chokeControlPct}% site ingress cone coverage`,
    },
    {
      key: "tradeSpacing",
      label: "Crossfire & Trade",
      deltaBps: tradeSpacingBps,
      detail: isSmokeMolly
        ? "Protected off-angle crossfires preserve 3v3 trade chain"
        : "Early 1v1 dry peeks expose isolated anchors",
    },
    {
      key: "spikeClock",
      label: "45s Spike & Half-Tick",
      deltaBps: spikeClockBps,
      detail: `${spikeRemainingSec.toFixed(1)}s remaining vs 7.0s / 3.5s defuse`,
    },
    {
      key: "economyLeverage",
      label: "Buy-Tier & Ult Orbs",
      deltaBps: economyLeverageBps,
      detail: `${economy.recommendedLabel} (+${economy.ultOrbValueCredits} orb value)`,
    },
  ];

  const rawDeltaBps = attribution.reduce((acc, item) => acc + item.deltaBps, 0);
  const winRateBps = clamp(scenario.baselineHoldBps + rawDeltaBps, 500, 9500);

  // Compute defender arrival / defuse margin relative to 7.0s full / 3.5s half-tick
  const stallProgress = isSmokeMolly
    ? clamp((tick - 12) / 28, 0, 0.88)
    : clamp((tick - 4) / 18, 0, 1);

  const halfTickSecured = !isSmokeMolly
    ? tick >= 21
    : tick >= 35 && activeMollies.length === 0;
  const requiredDefuseSec = halfTickSecured ? HALF_DEFUSE_SEC : FULL_DEFUSE_SEC;
  const rawMargin = spikeRemainingSec - requiredDefuseSec;
  const delayReserve = isSmokeMolly
    ? activeSmokes.length * 1.4 + activeMollies.length * 2.2
    : -1.8;
  const defuseMarginSec = Number(
    clamp(rawMargin - (isSmokeMolly ? 0 : 2.1) + delayReserve * 0.25, -9.5, 38.0).toFixed(1),
  );

  // Compute unit positions on the vector schematic
  const unitPositions: UnitPosition[] = [];
  for (const atk of scenario.schematic.attackerAnchors) {
    const tMove = clamp(tick / 12, 0, 1);
    const targetX = isSmokeMolly ? atk.holdX : atk.dryPeekX;
    const targetY = isSmokeMolly ? atk.holdY : atk.dryPeekY;
    unitPositions.push({
      id: atk.id,
      side: "attack",
      role: atk.role,
      label: atk.agentTag,
      x: Math.round(lerp(atk.startX, targetX, tMove)),
      y: Math.round(lerp(atk.startY, targetY, tMove)),
      status: isSmokeMolly ? "holding" : "trading",
    });
  }

  for (let i = 0; i < scenario.schematic.defenderRetakePaths.length; i++) {
    const path = scenario.schematic.defenderRetakePaths[i];
    const laneProgress = isSmokeMolly
      ? clamp(stallProgress - i * 0.08, 0.05, 0.86)
      : clamp(stallProgress - i * 0.04, 0.12, 0.98);
    const pos = samplePolyline(path.waypoints, laneProgress);
    const stalled =
      isSmokeMolly && (activeSmokes.length > 0 || activeMollies.length > 0) && tick >= 4 && tick <= 34;
    unitPositions.push({
      id: path.id,
      side: "defense",
      role: "Retake",
      label: path.laneLabel,
      x: Math.round(pos.x),
      y: Math.round(pos.y),
      status: stalled ? "stalled" : "retaking",
    });
  }

  let coachCallout = "";
  if (!isSmokeMolly) {
    coachCallout =
      tick < 20
        ? "Warning: Dry-peeking retake lanes risks losing trades before 25s mark"
        : "Alert: Defenders reach spike uncontested — half-defuse threat active";
  } else if (tick <= 6) {
    coachCallout = "Drop primary choke smoke immediately; hold passive crossfire";
  } else if (tick <= 21) {
    coachCallout = "Layer second choke smoke and preserve molly charges for 22s";
  } else if (tick <= 34) {
    coachCallout = "Detonate spike molly to deny 7.0s defuse window and force jump-peek";
  } else if (tick <= 40) {
    coachCallout = "Play off-angle trade only; force tap and swing on 3.5s half-tick audio";
  } else {
    coachCallout = "Clock under 5.0s — stay alive in cover, full defuse impossible";
  }

  return {
    winRateBps,
    chokeControlPct,
    activeSmokesCount: activeSmokes.length,
    activeMolliesCount: activeMollies.length,
    defuseMarginSec,
    halfTickSecured,
    attribution,
    rawDeltaBps,
    unitPositions,
    coachCallout,
  };
}

function getHalfTickRiskLabel(
  spikeRemainingSec: number,
  halfTickSecured: boolean,
): string {
  if (spikeRemainingSec < HALF_DEFUSE_SEC) return "Detonation Guaranteed";
  if (spikeRemainingSec < FULL_DEFUSE_SEC && !halfTickSecured) {
    return "Safe vs 7.0s Full";
  }
  if (halfTickSecured) return "Half-Tick Race (3.5s)";
  return "Live 7.0s Window";
}

function buildTimeline(
  scenario: TacticalScenario,
  counterfactualMode: CounterfactualMode,
  seed: number,
  economy: EconomyAnalysis,
): PostPlantTickSnapshot[] {
  const timeline: PostPlantTickSnapshot[] = [];

  for (let tick = 0; tick <= SPIKE_DURATION_SEC; tick++) {
    const spikeRemainingSec = SPIKE_DURATION_SEC - tick;
    const smokeMolly = computeModeSnapshot(
      scenario,
      tick,
      "double_smoke_molly",
      seed,
      economy,
    );
    const dryPeek = computeModeSnapshot(
      scenario,
      tick,
      "dry_peek_retake",
      seed,
      economy,
    );

    const active =
      counterfactualMode === "double_smoke_molly" ? smokeMolly : dryPeek;

    timeline.push({
      tick,
      spikeRemainingSec,
      phaseLabel: getPhaseLabel(tick),
      siteHoldWinRateBps: active.winRateBps,
      siteHoldWinRatePct: Number((active.winRateBps / 100).toFixed(1)),
      dryPeekWinRateBps: dryPeek.winRateBps,
      smokeMollyWinRateBps: smokeMolly.winRateBps,
      counterfactualUpliftBps: smokeMolly.winRateBps - dryPeek.winRateBps,
      chokeControlPct: active.chokeControlPct,
      activeSmokesCount: active.activeSmokesCount,
      activeMolliesCount: active.activeMolliesCount,
      defuseMarginSec: active.defuseMarginSec,
      halfTickSecured: active.halfTickSecured,
      halfTickRiskLabel: getHalfTickRiskLabel(
        spikeRemainingSec,
        active.halfTickSecured,
      ),
      baselineHoldBps: scenario.baselineHoldBps,
      rawDeltaBps: active.rawDeltaBps,
      attribution: active.attribution,
      unitPositions: active.unitPositions,
      coachCallout: active.coachCallout,
    });
  }

  return timeline;
}

export function verifyReplayDeterminism(
  scenario: TacticalScenario,
  counterfactualMode: CounterfactualMode,
  seed: number,
  timeline: PostPlantTickSnapshot[],
  economy: EconomyAnalysis,
): ReplayVerificationResult {
  const secondPass = buildTimeline(scenario, counterfactualMode, seed, economy);
  let maxDriftBps = 0;
  let valid = timeline.length === secondPass.length && timeline.length === 46;

  const digestPayload: string[] = [];
  for (let i = 0; i < timeline.length; i++) {
    const a = timeline[i];
    const b = secondPass[i];
    const drift = Math.abs(a.siteHoldWinRateBps - b.siteHoldWinRateBps);
    if (drift > maxDriftBps) maxDriftBps = drift;

    const attrSum = a.attribution.reduce((acc, f) => acc + f.deltaBps, 0);
    if (attrSum !== a.rawDeltaBps) valid = false;
    const expectedBps = clamp(a.baselineHoldBps + a.rawDeltaBps, 500, 9500);
    if (expectedBps !== a.siteHoldWinRateBps) valid = false;
    if (drift !== 0) valid = false;

    digestPayload.push(`${a.tick}:${a.siteHoldWinRateBps}:${a.chokeControlPct}`);
  }

  const digestHex = fnv1a32(
    `${scenario.id}|${counterfactualMode}|${seed}|${digestPayload.join(";")}`,
  )
    .toString(16)
    .padStart(8, "0");

  return {
    valid,
    ticksChecked: timeline.length,
    digestHex,
    maxInvariantDriftBps: maxDriftBps,
  };
}

export function simulatePostPlant(
  scenarioId: ScenarioId,
  counterfactualMode: CounterfactualMode = "double_smoke_molly",
  seedOverride?: number,
  economyOverride?: Partial<EconomyInput>,
): PostPlantSimulationResult {
  const scenario = TACTICAL_SCENARIOS[scenarioId];
  const seed = (seedOverride ?? scenario.defaultSeed) >>> 0;
  const mergedEconomyInput: EconomyInput = {
    ...scenario.economy,
    ...economyOverride,
  };
  const economy = evaluateEconomy(mergedEconomyInput);
  const timeline = buildTimeline(scenario, counterfactualMode, seed, economy);
  const replayVerification = verifyReplayDeterminism(
    scenario,
    counterfactualMode,
    seed,
    timeline,
    economy,
  );

  let turningPointTick = 22;
  let maxUplift = -Infinity;
  let peakChokeControlPct = 0;
  let defuseHalfTickSafeUntilSec = 3.5;

  for (const snap of timeline) {
    if (snap.counterfactualUpliftBps > maxUplift) {
      maxUplift = snap.counterfactualUpliftBps;
      turningPointTick = snap.tick;
    }
    if (snap.chokeControlPct > peakChokeControlPct) {
      peakChokeControlPct = snap.chokeControlPct;
    }
    if (snap.defuseMarginSec <= 0 && snap.spikeRemainingSec > defuseHalfTickSafeUntilSec) {
      defuseHalfTickSafeUntilSec = snap.spikeRemainingSec;
    }
  }

  return {
    scenario,
    seed,
    counterfactualMode,
    economy,
    timeline,
    turningPointTick,
    peakChokeControlPct,
    defuseHalfTickSafeUntilSec: Number(defuseHalfTickSafeUntilSec.toFixed(1)),
    replayVerification,
  };
}

export function buildScoutingCardExport(
  result: PostPlantSimulationResult,
): CoachScoutingCardExport {
  const first = result.timeline[0];
  const last = result.timeline[result.timeline.length - 1];
  const recTier =
    result.economy.tiers.find(
      (t) => t.tier === result.economy.recommendedTier,
    ) ?? result.economy.tiers[0];

  const keyTickIndices = [0, 12, 22, 30, 38, 45];
  const keyTicks = keyTickIndices.map((idx) => {
    const snap = result.timeline[idx];
    return {
      tick: snap.tick,
      spikeRemainingSec: snap.spikeRemainingSec,
      siteHoldWinRatePct: snap.siteHoldWinRatePct,
      chokeControlPct: snap.chokeControlPct,
      defuseMarginSec: snap.defuseMarginSec,
      coachCallout: snap.coachCallout,
    };
  });

  const turningSnap = result.timeline[result.turningPointTick] ?? last;

  return {
    schemaVersion: "sitelock.scouting.v1",
    scenarioId: result.scenario.id,
    scenarioName: result.scenario.name,
    mapName: result.scenario.mapName,
    seed: result.seed,
    counterfactualMode: result.counterfactualMode,
    economyDecision: {
      recommendedTier: result.economy.recommendedTier,
      recommendedLabel: result.economy.recommendedLabel,
      nextRoundFullBuyPct: recTier.nextRoundFullBuyPct,
      roundWinDeltaBps: recTier.roundWinDeltaBps,
      lossBonusCredits: result.economy.nextLossBonusCredits,
      ultOrbBreakPoints: recTier.ultOrbBreakPoints,
    },
    replayVerification: result.replayVerification,
    summary: {
      startHoldPct: first.siteHoldWinRatePct,
      endHoldPct: last.siteHoldWinRatePct,
      counterfactualUpliftPct: Number(
        (turningSnap.counterfactualUpliftBps / 100).toFixed(1),
      ),
      peakChokeControlPct: result.peakChokeControlPct,
      defuseHalfTickSafeUntilSec: result.defuseHalfTickSafeUntilSec,
      turningPointTick: result.turningPointTick,
    },
    keyTicks,
  };
}

export function formatScoutingCardMarkdown(
  card: CoachScoutingCardExport,
): string {
  const lines: string[] = [
    `# SiteLock Coach — Scouting Card`,
    ``,
    `- **Scenario:** ${card.scenarioName} (${card.mapName})`,
    `- **Mode:** ${card.counterfactualMode === "double_smoke_molly" ? "Double-Smoke + Delay Mollies" : "Dry-Peek 3v3 Retake"}`,
    `- **Replay Digest:** \`${card.replayVerification.digestHex}\` (${card.replayVerification.ticksChecked} ticks, drift \`${card.replayVerification.maxInvariantDriftBps} bps\`)`,
    ``,
    `## Buy-Round Economy Optimizer`,
    `- **Recommended Buy:** ${card.economyDecision.recommendedLabel}`,
    `- **Next-Round Full-Buy Probability:** ${card.economyDecision.nextRoundFullBuyPct}%`,
    `- **Round-Win Delta:** ${card.economyDecision.roundWinDeltaBps >= 0 ? "+" : ""}${card.economyDecision.roundWinDeltaBps} bps`,
    `- **Loss-Bonus Floor:** ${card.economyDecision.lossBonusCredits} credits`,
    `- **Ult-Orb Break-Points:** ${card.economyDecision.ultOrbBreakPoints}`,
    ``,
    `## Post-Plant Retake Summary (45s Spike Window)`,
    `- **Site Hold Win-Rate:** ${card.summary.startHoldPct.toFixed(1)}% -> ${card.summary.endHoldPct.toFixed(1)}%`,
    `- **Peak Counterfactual Utility Uplift:** +${card.summary.counterfactualUpliftPct.toFixed(1)}% (at +${card.summary.turningPointTick}s)`,
    `- **Peak Choke Control:** ${card.summary.peakChokeControlPct}%`,
    ``,
    `## Key Post-Plant Checkpoints`,
    `| Post-Plant | Spike Clock | Hold Win % | Choke % | Defuse Margin | Callout |`,
    `|---:|---:|---:|---:|---:|---|`,
  ];

  for (const t of card.keyTicks) {
    lines.push(
      `| +${t.tick}s | ${t.spikeRemainingSec.toFixed(1)}s | ${t.siteHoldWinRatePct.toFixed(1)}% | ${t.chokeControlPct}% | ${t.defuseMarginSec >= 0 ? "+" : ""}${t.defuseMarginSec.toFixed(1)}s | ${t.coachCallout} |`,
    );
  }

  return lines.join("\n");
}
