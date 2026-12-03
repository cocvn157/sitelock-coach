import { Pause, Play, RotateCcw, ShieldAlert, ShieldCheck } from "lucide-react";
import { SPIKE_DURATION_SEC } from "@shared/tacticalEngine";
import type {
  CounterfactualMode,
  PostPlantTickSnapshot,
} from "@shared/types";

interface PostPlantTimelineProps {
  timeline: PostPlantTickSnapshot[];
  currentTick: number;
  isPlaying: boolean;
  counterfactualMode: CounterfactualMode;
  onTickChange: (tick: number) => void;
  onTogglePlay: () => void;
  onReset: () => void;
}

export function PostPlantTimeline({
  timeline,
  currentTick,
  isPlaying,
  counterfactualMode,
  onTickChange,
  onTogglePlay,
  onReset,
}: PostPlantTimelineProps) {
  const active = timeline[currentTick] ?? timeline[0];
  const width = 680;
  const height = 148;
  const padX = 28;
  const padY = 18;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;

  const toX = (tick: number) => padX + (tick / SPIKE_DURATION_SEC) * innerW;
  const toY = (bps: number) =>
    padY + (1 - (bps - 500) / 9000) * innerH;

  const smokePath = timeline
    .map(
      (s, i) =>
        `${i === 0 ? "M" : "L"}${toX(s.tick).toFixed(1)},${toY(s.smokeMollyWinRateBps).toFixed(1)}`,
    )
    .join(" ");

  const dryPath = timeline
    .map(
      (s, i) =>
        `${i === 0 ? "M" : "L"}${toX(s.tick).toFixed(1)},${toY(s.dryPeekWinRateBps).toFixed(1)}`,
    )
    .join(" ");

  const halfTickZoneX = toX(38); // 7.0s full defuse threshold
  const halfTickEndX = toX(41.5); // 3.5s half-tick threshold

  return (
    <div className="surface-card p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onTogglePlay}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/[0.14] bg-[#EEF2F8] px-3 text-xs font-medium text-[#0B0F17] transition-colors hover:bg-white focus-visible:outline-2 focus-visible:outline-[#38BDF8]"
          >
            {isPlaying ? (
              <Pause className="h-3.5 w-3.5" strokeWidth={1.75} />
            ) : (
              <Play className="h-3.5 w-3.5" strokeWidth={1.75} />
            )}
            {isPlaying ? "Pause" : "Play 45s"}
            <span className="keycap ml-1">Space</span>
          </button>
          <button
            type="button"
            onClick={onReset}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/[0.12] bg-[#1A2233] px-2.5 text-xs font-medium text-[#EEF2F8] transition-colors hover:bg-[#232D42] focus-visible:outline-2 focus-visible:outline-[#38BDF8]"
          >
            <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} />
            Reset
            <span className="keycap">R</span>
          </button>
        </div>

        <div className="flex items-center gap-4 text-xs text-[#9FAAC0]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-4 rounded-sm bg-[#10B981]" />
            Double-Smoke + Mollies
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-4 rounded-sm border border-dashed border-[#EF4444]" />
            Dry-Peek 3v3
          </span>
        </div>
      </div>

      <div className="mb-2">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-auto w-full rounded-lg border border-white/[0.06] bg-[#0B0F17]"
          role="img"
          aria-label="45-second post-plant site hold win-rate comparison"
        >
          {/* 50% baseline and gridlines */}
          {[2500, 5000, 7500].map((bps) => (
            <g key={bps}>
              <line
                x1={padX}
                y1={toY(bps)}
                x2={width - padX}
                y2={toY(bps)}
                stroke={
                  bps === 5000
                    ? "rgba(238, 242, 248, 0.14)"
                    : "rgba(238, 242, 248, 0.06)"
                }
                strokeDasharray={bps === 5000 ? "4 4" : undefined}
              />
              <text
                x={6}
                y={toY(bps) + 3}
                fill="#6E7B94"
                fontSize="9"
                fontFamily="IBM Plex Mono, monospace"
              >
                {(bps / 100).toFixed(0)}%
              </text>
            </g>
          ))}

          {/* 7.0s -> 3.5s half-tick race band */}
          <rect
            x={halfTickZoneX}
            y={padY}
            width={Math.max(4, halfTickEndX - halfTickZoneX)}
            height={innerH}
            fill="rgba(245, 158, 11, 0.09)"
          />
          <text
            x={halfTickZoneX - 2}
            y={padY + 11}
            fill="#F59E0B"
            fontSize="9"
            fontFamily="IBM Plex Mono, monospace"
            textAnchor="end"
          >
            7.0s / 3.5s half
          </text>

          {/* Counterfactual curves */}
          <path
            d={dryPath}
            fill="none"
            stroke="#EF4444"
            strokeWidth={counterfactualMode === "dry_peek_retake" ? 2.4 : 1.5}
            strokeDasharray="5 4"
            opacity={counterfactualMode === "dry_peek_retake" ? 1 : 0.72}
          />
          <path
            d={smokePath}
            fill="none"
            stroke="#10B981"
            strokeWidth={counterfactualMode === "double_smoke_molly" ? 2.6 : 1.7}
            opacity={counterfactualMode === "double_smoke_molly" ? 1 : 0.72}
          />

          {/* Scrubber cursor */}
          <line
            x1={toX(currentTick)}
            y1={padY}
            x2={toX(currentTick)}
            y2={height - padY}
            stroke="#38BDF8"
            strokeWidth={1.5}
          />
          <circle
            cx={toX(currentTick)}
            cy={toY(active.siteHoldWinRateBps)}
            r={4.5}
            fill={
              counterfactualMode === "double_smoke_molly"
                ? "#10B981"
                : "#EF4444"
            }
            stroke="#EEF2F8"
            strokeWidth={1.5}
          />
        </svg>
      </div>

      <div className="mb-3 flex items-center gap-3">
        <span className="font-mono-tabular w-14 text-xs text-[#9FAAC0]">
          +{active.tick}s
        </span>
        <input
          type="range"
          min={0}
          max={SPIKE_DURATION_SEC}
          step={1}
          value={currentTick}
          onChange={(e) => onTickChange(Number(e.target.value))}
          aria-label="45-second post-plant scrubber"
          className="tactical-slider flex-1"
        />
        <span className="font-mono-tabular w-24 text-right text-xs text-[#EEF2F8]">
          {active.spikeRemainingSec.toFixed(1)}s spike
        </span>
      </div>

      <div className="surface-raised flex items-start gap-2.5 px-3 py-2.5">
        {counterfactualMode === "double_smoke_molly" ? (
          <ShieldCheck
            className="mt-0.5 h-4 w-4 shrink-0 text-[#10B981]"
            strokeWidth={1.5}
          />
        ) : (
          <ShieldAlert
            className="mt-0.5 h-4 w-4 shrink-0 text-[#EF4444]"
            strokeWidth={1.5}
          />
        )}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#EEF2F8]">
              {active.phaseLabel}
            </span>
            <span className="font-mono-tabular text-xs text-[#38BDF8]">
              Counterfactual Uplift: +{(active.counterfactualUpliftBps / 100).toFixed(1)}%
            </span>
          </div>
          <p className="mt-0.5 text-xs text-[#9FAAC0]">{active.coachCallout}</p>
        </div>
      </div>
    </div>
  );
}
