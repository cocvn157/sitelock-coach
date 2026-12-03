import { Coins } from "lucide-react";
import type {
  EconomyAnalysis,
  EconomyInput,
  LossStreakCount,
} from "@shared/types";

interface EconomyOptimizerPanelProps {
  economyInput: EconomyInput;
  analysis: EconomyAnalysis;
  onEconomyChange: (patch: Partial<EconomyInput>) => void;
}

const LOSS_STREAK_OPTIONS: Array<{ streak: LossStreakCount; label: string }> = [
  { streak: 0, label: "Won (0)" },
  { streak: 1, label: "1,900" },
  { streak: 2, label: "2,400" },
  { streak: 3, label: "2,900+" },
];

export function EconomyOptimizerPanel({
  economyInput,
  analysis,
  onEconomyChange,
}: EconomyOptimizerPanelProps) {
  return (
    <div className="surface-card p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Coins className="h-4 w-4 text-[#38BDF8]" strokeWidth={1.5} />
          <div>
            <h3 className="text-sm font-medium text-[#EEF2F8]">
              Buy-Round Economy Optimizer
            </h3>
            <p className="text-xs text-[#9FAAC0]">
              Loss-bonus streak, Ult-orb breakpoints &amp; next-round Full-Buy %
            </p>
          </div>
        </div>
        <span className="font-mono-tabular rounded-md border border-[#10B981]/30 bg-[#10B981]/10 px-2 py-0.5 text-xs font-medium text-[#10B981]">
          {analysis.recommendedLabel}
        </span>
      </div>

      {/* Interactive IGL Economy Controls */}
      <div className="surface-raised mb-3 space-y-2.5 p-3">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <div className="mb-1 flex items-center justify-between text-[11px] text-[#9FAAC0]">
              <span>Our Bank</span>
              <span className="font-mono-tabular text-[#EEF2F8]">
                {economyInput.ourTeamCredits.toLocaleString()}
              </span>
            </div>
            <input
              type="range"
              min={4000}
              max={28000}
              step={500}
              value={economyInput.ourTeamCredits}
              onChange={(e) =>
                onEconomyChange({ ourTeamCredits: Number(e.target.value) })
              }
              aria-label="Our team bank credits"
              className="tactical-slider w-full"
            />
          </div>
          <div>
            <div className="mb-1 flex items-center justify-between text-[11px] text-[#9FAAC0]">
              <span>Enemy Bank</span>
              <span className="font-mono-tabular text-[#EEF2F8]">
                {economyInput.enemyTeamCredits.toLocaleString()}
              </span>
            </div>
            <input
              type="range"
              min={4000}
              max={28000}
              step={500}
              value={economyInput.enemyTeamCredits}
              onChange={(e) =>
                onEconomyChange({ enemyTeamCredits: Number(e.target.value) })
              }
              aria-label="Enemy team bank credits"
              className="tactical-slider w-full"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] text-[#9FAAC0]">Loss Streak:</span>
            {LOSS_STREAK_OPTIONS.map((opt) => (
              <button
                key={opt.streak}
                type="button"
                onClick={() => onEconomyChange({ lossStreak: opt.streak })}
                className={`font-mono-tabular rounded px-1.5 py-0.5 text-[11px] transition-colors ${
                  economyInput.lossStreak === opt.streak
                    ? "border border-[#38BDF8]/50 bg-[#38BDF8]/15 text-[#EEF2F8]"
                    : "border border-white/[0.08] bg-[#0B0F17] text-[#9FAAC0] hover:text-[#EEF2F8]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 text-[11px] text-[#9FAAC0]">
            <span>Rifles:</span>
            <select
              aria-label="Carryover rifles"
              value={economyInput.aliveCarryoverRifles}
              onChange={(e) =>
                onEconomyChange({
                  aliveCarryoverRifles: Number(e.target.value),
                })
              }
              className="font-mono-tabular rounded border border-white/[0.12] bg-[#0B0F17] px-1.5 py-0.5 text-[11px] text-[#EEF2F8]"
            >
              {[0, 1, 2, 3, 4, 5].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
            <span>Orbs:</span>
            <select
              aria-label="Ult orbs controlled"
              value={economyInput.ultOrbsControlled}
              onChange={(e) =>
                onEconomyChange({ ultOrbsControlled: Number(e.target.value) })
              }
              className="font-mono-tabular rounded border border-white/[0.12] bg-[#0B0F17] px-1.5 py-0.5 text-[11px] text-[#EEF2F8]"
            >
              {[0, 1, 2].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* 4 Buy-Tier Matrix */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-white/[0.08] text-[11px] text-[#6E7B94]">
              <th className="py-1.5 pr-2 font-medium">Buy Tier</th>
              <th className="px-2 py-1.5 text-right font-medium">Spend</th>
              <th className="px-2 py-1.5 text-right font-medium">Next Full</th>
              <th className="pl-2 py-1.5 text-right font-medium">Win Delta</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.06]">
            {analysis.tiers.map((tier) => {
              const isRec = tier.tier === analysis.recommendedTier;
              return (
                <tr
                  key={tier.tier}
                  className={isRec ? "bg-[#38BDF8]/[0.07]" : undefined}
                >
                  <td className="py-2 pr-2">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`h-2 w-2 rounded-full ${
                          isRec
                            ? "bg-[#10B981]"
                            : tier.viable
                              ? "bg-[#38BDF8]"
                              : "bg-[#6E7B94]"
                        }`}
                      />
                      <span
                        className={`font-medium ${
                          isRec ? "text-[#EEF2F8]" : "text-[#9FAAC0]"
                        }`}
                      >
                        {tier.label}
                      </span>
                    </div>
                  </td>
                  <td className="font-mono-tabular px-2 py-2 text-right text-[#9FAAC0]">
                    {tier.teamSpendCredits.toLocaleString()}
                  </td>
                  <td className="font-mono-tabular px-2 py-2 text-right text-[#EEF2F8]">
                    {tier.nextRoundFullBuyPct}%
                  </td>
                  <td
                    className={`font-mono-tabular pl-2 py-2 text-right font-medium ${
                      tier.roundWinDeltaBps >= 0
                        ? "text-[#10B981]"
                        : "text-[#EF4444]"
                    }`}
                  >
                    {tier.roundWinDeltaBps >= 0 ? "+" : ""}
                    {tier.roundWinDeltaBps} bps
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
