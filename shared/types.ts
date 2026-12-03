export type ScenarioId = "ascent-a" | "haven-c" | "bind-b";

export type CounterfactualMode = "double_smoke_molly" | "dry_peek_retake";

export type BuyTierId =
  | "full_buy"
  | "half_buy_rifle_drop"
  | "bonus_hold"
  | "eco_save";

export type LossStreakCount = 0 | 1 | 2 | 3;

export type AttributionKey =
  | "utilityLock"
  | "chokeDenial"
  | "tradeSpacing"
  | "spikeClock"
  | "economyLeverage";

export interface EconomyInput {
  ourTeamCredits: number;
  enemyTeamCredits: number;
  lossStreak: LossStreakCount;
  aliveCarryoverRifles: number;
  ultOrbsControlled: number;
  ultPointsToThreshold: number;
}

export interface BuyTierEvaluation {
  tier: BuyTierId;
  label: string;
  teamSpendCredits: number;
  reserveCredits: number;
  nextRoundGuaranteedMinCredits: number;
  nextRoundFullBuyPct: number;
  roundWinDeltaBps: number;
  expectedRoundWinPct: number;
  ultOrbBreakPoints: number;
  viable: boolean;
  rationale: string;
}

export interface EconomyAnalysis {
  currentLossBonusCredits: 0 | 1900 | 2400 | 2900;
  nextLossBonusCredits: 1900 | 2400 | 2900;
  ourAvgCredits: number;
  enemyAvgCredits: number;
  creditDelta: number;
  ultOrbValueCredits: number;
  recommendedTier: BuyTierId;
  recommendedLabel: string;
  tiers: BuyTierEvaluation[];
}

export interface MapWall {
  x: number;
  y: number;
  w: number;
  h: number;
  label?: string;
}

export interface MapZone {
  id: string;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  role: "site" | "choke" | "spawn" | "cover";
}

export interface ChokeCone {
  id: string;
  label: string;
  originX: number;
  originY: number;
  angleDeg: number;
  spreadDeg: number;
  range: number;
  controlledUnderSmoke: boolean;
}

export interface TacticalSmoke {
  id: string;
  label: string;
  x: number;
  y: number;
  radius: number;
  startTick: number;
  endTick: number;
}

export interface TacticalMolly {
  id: string;
  label: string;
  x: number;
  y: number;
  radius: number;
  startTick: number;
  endTick: number;
}

export interface AttackerAnchor {
  id: string;
  role: string;
  agentTag: string;
  startX: number;
  startY: number;
  holdX: number;
  holdY: number;
  dryPeekX: number;
  dryPeekY: number;
}

export interface RetakePath {
  id: string;
  laneLabel: string;
  waypoints: Array<{ x: number; y: number }>;
}

export interface MapSchematic {
  width: number;
  height: number;
  walls: MapWall[];
  zones: MapZone[];
  plantSpot: { x: number; y: number; label: string };
  chokeCones: ChokeCone[];
  smokes: TacticalSmoke[];
  mollies: TacticalMolly[];
  attackerAnchors: AttackerAnchor[];
  defenderRetakePaths: RetakePath[];
}

export interface TacticalScenario {
  id: ScenarioId;
  name: string;
  mapName: string;
  siteLabel: string;
  situationTag: string;
  attackerCount: number;
  defenderCount: number;
  defaultSeed: number;
  baselineHoldBps: number;
  economy: EconomyInput;
  summaryNote: string;
  schematic: MapSchematic;
}

export interface AttributionFactor {
  key: AttributionKey;
  label: string;
  deltaBps: number;
  detail: string;
}

export interface UnitPosition {
  id: string;
  side: "attack" | "defense";
  role: string;
  label: string;
  x: number;
  y: number;
  status: "holding" | "trading" | "retaking" | "stalled";
}

export interface PostPlantTickSnapshot {
  tick: number;
  spikeRemainingSec: number;
  phaseLabel: string;
  siteHoldWinRateBps: number;
  siteHoldWinRatePct: number;
  dryPeekWinRateBps: number;
  smokeMollyWinRateBps: number;
  counterfactualUpliftBps: number;
  chokeControlPct: number;
  activeSmokesCount: number;
  activeMolliesCount: number;
  defuseMarginSec: number;
  halfTickSecured: boolean;
  halfTickRiskLabel: string;
  baselineHoldBps: number;
  rawDeltaBps: number;
  attribution: AttributionFactor[];
  unitPositions: UnitPosition[];
  coachCallout: string;
}

export interface ReplayVerificationResult {
  valid: boolean;
  ticksChecked: number;
  digestHex: string;
  maxInvariantDriftBps: number;
}

export interface PostPlantSimulationResult {
  scenario: TacticalScenario;
  seed: number;
  counterfactualMode: CounterfactualMode;
  economy: EconomyAnalysis;
  timeline: PostPlantTickSnapshot[];
  turningPointTick: number;
  peakChokeControlPct: number;
  defuseHalfTickSafeUntilSec: number;
  replayVerification: ReplayVerificationResult;
}

export interface CoachScoutingCardExport {
  schemaVersion: "sitelock.scouting.v1";
  scenarioId: ScenarioId;
  scenarioName: string;
  mapName: string;
  seed: number;
  counterfactualMode: CounterfactualMode;
  economyDecision: {
    recommendedTier: BuyTierId;
    recommendedLabel: string;
    nextRoundFullBuyPct: number;
    roundWinDeltaBps: number;
    lossBonusCredits: 1900 | 2400 | 2900;
    ultOrbBreakPoints: number;
  };
  replayVerification: ReplayVerificationResult;
  summary: {
    startHoldPct: number;
    endHoldPct: number;
    counterfactualUpliftPct: number;
    peakChokeControlPct: number;
    defuseHalfTickSafeUntilSec: number;
    turningPointTick: number;
  };
  keyTicks: Array<{
    tick: number;
    spikeRemainingSec: number;
    siteHoldWinRatePct: number;
    chokeControlPct: number;
    defuseMarginSec: number;
    coachCallout: string;
  }>;
}
