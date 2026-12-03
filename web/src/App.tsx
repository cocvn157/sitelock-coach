import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  Crosshair,
  Flame,
  Layers,
  ShieldCheck,
  Timer,
} from "lucide-react";
import { SCENARIO_LIST, TACTICAL_SCENARIOS } from "@shared/scenarios";
import { simulatePostPlant } from "@shared/tacticalEngine";
import type {
  CounterfactualMode,
  EconomyInput,
  ScenarioId,
} from "@shared/types";
import { AttributionList } from "./components/AttributionList";
import { EconomyOptimizerPanel } from "./components/EconomyOptimizerPanel";
import { PostPlantTimeline } from "./components/PostPlantTimeline";
import { ScoutingCardSection } from "./components/ScoutingCardSection";
import { SiteSchematicCanvas } from "./components/SiteSchematicCanvas";

export default function App() {
  const [scenarioId, setScenarioId] = useState<ScenarioId>("ascent-a");
  const [counterfactualMode, setCounterfactualMode] =
    useState<CounterfactualMode>("double_smoke_molly");
  const [currentTick, setCurrentTick] = useState<number>(22);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [economyOverrides, setEconomyOverrides] = useState<
    Record<ScenarioId, EconomyInput>
  >({
    "ascent-a": { ...TACTICAL_SCENARIOS["ascent-a"].economy },
    "haven-c": { ...TACTICAL_SCENARIOS["haven-c"].economy },
    "bind-b": { ...TACTICAL_SCENARIOS["bind-b"].economy },
  });

  const activeEconomyInput = economyOverrides[scenarioId];

  const simulation = useMemo(
    () =>
      simulatePostPlant(
        scenarioId,
        counterfactualMode,
        undefined,
        activeEconomyInput,
      ),
    [scenarioId, counterfactualMode, activeEconomyInput],
  );

  const snapshot = simulation.timeline[currentTick] ?? simulation.timeline[0];
  const recommendedTier =
    simulation.economy.tiers.find(
      (t) => t.tier === simulation.economy.recommendedTier,
    ) ?? simulation.economy.tiers[0];

  const handleSelectScenario = useCallback((id: ScenarioId) => {
    setScenarioId(id);
    setCurrentTick(22);
    setIsPlaying(false);
  }, []);

  const handleToggleCounterfactual = useCallback(() => {
    setCounterfactualMode((prev) =>
      prev === "double_smoke_molly"
        ? "dry_peek_retake"
        : "double_smoke_molly",
    );
  }, []);

  const handleReset = useCallback(() => {
    setIsPlaying(false);
    setCurrentTick(0);
  }, []);

  const handleEconomyChange = useCallback(
    (patch: Partial<EconomyInput>) => {
      setEconomyOverrides((prev) => ({
        ...prev,
        [scenarioId]: {
          ...prev[scenarioId],
          ...patch,
        },
      }));
    },
    [scenarioId],
  );

  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      setCurrentTick((prev) => {
        if (prev >= 45) {
          setIsPlaying(false);
          return 45;
        }
        return prev + 1;
      });
    }, 320);
    return () => window.clearInterval(timer);
  }, [isPlaying]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "SELECT" ||
          target.tagName === "TEXTAREA")
      ) {
        return;
      }

      if (e.key === "1") {
        handleSelectScenario("ascent-a");
      } else if (e.key === "2") {
        handleSelectScenario("haven-c");
      } else if (e.key === "3") {
        handleSelectScenario("bind-b");
      } else if (e.key === " " || e.code === "Space") {
        e.preventDefault();
        setIsPlaying((prev) => !prev);
      } else if (e.key.toLowerCase() === "c") {
        handleToggleCounterfactual();
      } else if (e.key.toLowerCase() === "r") {
        handleReset();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleReset, handleSelectScenario, handleToggleCounterfactual]);

  const isSmokeMolly = counterfactualMode === "double_smoke_molly";

  return (
    <div className="min-h-screen bg-[#0B0F17] text-[#EEF2F8]">
      {/* Top Broadcast Command Bar */}
      <header className="border-b border-white/[0.08] bg-[#131A26]">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2 px-4 py-2.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.12] bg-[#0B0F17]">
              <Crosshair className="h-4 w-4 text-[#38BDF8]" strokeWidth={1.5} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-sm font-semibold tracking-tight text-[#EEF2F8]">
                  SiteLock Coach
                </h1>
                <span className="font-mono-tabular rounded border border-white/[0.1] bg-[#0B0F17] px-1.5 py-0.5 text-[10px] text-[#9FAAC0]">
                  VALORANT
                </span>
              </div>
              <p className="text-[11px] text-[#9FAAC0]">
                Economy, Utility-Trade &amp; 45s Post-Plant Solver
              </p>
            </div>
          </div>

          {/* Scenario Switcher (1 / 2 / 3) */}
          <nav
            aria-label="Map scenarios"
            className="flex flex-wrap items-center gap-1.5"
          >
            {SCENARIO_LIST.map((sc, idx) => {
              const active = sc.id === scenarioId;
              return (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => handleSelectScenario(sc.id)}
                  className={`inline-flex h-7 items-center gap-1.5 rounded-lg border px-2 text-[11px] font-medium transition-colors ${
                    active
                      ? "border-[#38BDF8]/60 bg-[#1A2233] text-[#EEF2F8]"
                      : "border-white/[0.08] bg-[#0B0F17] text-[#9FAAC0] hover:text-[#EEF2F8]"
                  }`}
                >
                  <span className="keycap">{idx + 1}</span>
                  <span>{sc.name}</span>
                </button>
              );
            })}
          </nav>

          {/* Counterfactual Toggle + Deterministic Replay Indicator */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleToggleCounterfactual}
              className={`inline-flex h-7 items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-medium transition-colors ${
                isSmokeMolly
                  ? "border-[#10B981]/50 bg-[#10B981]/10 text-[#10B981]"
                  : "border-[#EF4444]/50 bg-[#EF4444]/10 text-[#EF4444]"
              }`}
            >
              <Flame className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>
                {isSmokeMolly
                  ? "Double-Smoke + Mollies"
                  : "Dry-Peek 3v3 Retake"}
              </span>
              <span className="keycap">C</span>
            </button>

            <div className="hidden items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#0B0F17] px-2 py-1 text-[11px] text-[#9FAAC0] xl:inline-flex">
              <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" />
              <span className="font-mono-tabular">
                {simulation.replayVerification.maxInvariantDriftBps} bps drift
              </span>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1440px] space-y-4 px-4 py-4 sm:px-6">
        {/* KPI Summary Strip */}
        <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="surface-card px-4 py-3">
            <div className="flex items-center justify-between text-xs text-[#9FAAC0]">
              <span>Site Hold Win-Rate</span>
              <Activity className="h-4 w-4 text-[#10B981]" strokeWidth={1.5} />
            </div>
            <div className="mt-1 flex items-baseline justify-between gap-2">
              <span
                className={`font-mono-tabular text-2xl font-semibold ${
                  snapshot.siteHoldWinRatePct >= 50
                    ? "text-[#10B981]"
                    : "text-[#EF4444]"
                }`}
              >
                {snapshot.siteHoldWinRatePct.toFixed(1)}%
              </span>
              <span className="font-mono-tabular text-xs text-[#38BDF8]">
                +{(snapshot.counterfactualUpliftBps / 100).toFixed(1)}% vs dry-peek
              </span>
            </div>
          </div>

          <div className="surface-card px-4 py-3">
            <div className="flex items-center justify-between text-xs text-[#9FAAC0]">
              <span>Choke Control Coverage</span>
              <Layers className="h-4 w-4 text-[#38BDF8]" strokeWidth={1.5} />
            </div>
            <div className="mt-1 flex items-baseline justify-between gap-2">
              <span className="font-mono-tabular text-2xl font-semibold text-[#EEF2F8]">
                {snapshot.chokeControlPct}%
              </span>
              <span className="font-mono-tabular text-xs text-[#9FAAC0]">
                {snapshot.activeSmokesCount} smoke · {snapshot.activeMolliesCount} molly
              </span>
            </div>
          </div>

          <div className="surface-card px-4 py-3">
            <div className="flex items-center justify-between text-xs text-[#9FAAC0]">
              <span>Spike &amp; Defuse Margin</span>
              <Timer className="h-4 w-4 text-[#F59E0B]" strokeWidth={1.5} />
            </div>
            <div className="mt-1 flex items-baseline justify-between gap-2">
              <span className="font-mono-tabular text-2xl font-semibold text-[#EEF2F8]">
                {snapshot.spikeRemainingSec.toFixed(1)}s
              </span>
              <span
                className={`font-mono-tabular text-xs ${
                  snapshot.defuseMarginSec >= 0
                    ? "text-[#F59E0B]"
                    : "text-[#10B981]"
                }`}
              >
                {snapshot.halfTickRiskLabel}
              </span>
            </div>
          </div>

          <div className="surface-card px-4 py-3">
            <div className="flex items-center justify-between text-xs text-[#9FAAC0]">
              <span>Recommended Buy Tier</span>
              <ShieldCheck className="h-4 w-4 text-[#38BDF8]" strokeWidth={1.5} />
            </div>
            <div className="mt-1 flex items-baseline justify-between gap-2">
              <span className="text-[15px] font-semibold text-[#EEF2F8]">
                {simulation.economy.recommendedLabel}
              </span>
              <span className="font-mono-tabular shrink-0 text-xs text-[#10B981]">
                {recommendedTier.nextRoundFullBuyPct}% next Full
              </span>
            </div>
          </div>
        </section>

        {/* Primary Asymmetric Split Workbench */}
        <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            <SiteSchematicCanvas
              scenario={simulation.scenario}
              snapshot={snapshot}
              counterfactualMode={counterfactualMode}
            />
            <PostPlantTimeline
              timeline={simulation.timeline}
              currentTick={currentTick}
              isPlaying={isPlaying}
              counterfactualMode={counterfactualMode}
              onTickChange={(tick) => {
                setIsPlaying(false);
                setCurrentTick(tick);
              }}
              onTogglePlay={() => setIsPlaying((prev) => !prev)}
              onReset={handleReset}
            />
          </div>

          <div className="space-y-4 lg:col-span-5">
            <AttributionList snapshot={snapshot} />
            <EconomyOptimizerPanel
              economyInput={activeEconomyInput}
              analysis={simulation.economy}
              onEconomyChange={handleEconomyChange}
            />
          </div>
        </section>

        {/* Coach Scouting Digest & Replay Verification */}
        <ScoutingCardSection simulation={simulation} />

        {/* Quiet Shortcut Legend Footer */}
        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] pt-3 pb-4 text-xs text-[#6E7B94]">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <span className="keycap">1</span>
              <span className="keycap">2</span>
              <span className="keycap">3</span>
              Map scenario
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="keycap">Space</span>
              Play / Pause 45s
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="keycap">C</span>
              Toggle Counterfactual
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="keycap">R</span>
              Reset Clock
            </span>
          </div>
          <span>
            Pure client deterministic tactical simulation · Zero external API keys · MIT License
          </span>
        </footer>
      </main>
    </div>
  );
}
