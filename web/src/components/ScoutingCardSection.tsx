import { Check, Copy, Download, ShieldCheck } from "lucide-react";
import { useState } from "react";
import {
  buildScoutingCardExport,
  formatScoutingCardMarkdown,
} from "@shared/tacticalEngine";
import type { PostPlantSimulationResult } from "@shared/types";

interface ScoutingCardSectionProps {
  simulation: PostPlantSimulationResult;
}

export function ScoutingCardSection({ simulation }: ScoutingCardSectionProps) {
  const [copiedType, setCopiedType] = useState<"json" | "md" | null>(null);
  const card = buildScoutingCardExport(simulation);
  const jsonText = JSON.stringify(card, null, 2);
  const mdText = formatScoutingCardMarkdown(card);

  const handleCopy = async (kind: "json" | "md") => {
    try {
      await navigator.clipboard.writeText(kind === "json" ? jsonText : mdText);
      setCopiedType(kind);
      window.setTimeout(() => setCopiedType(null), 1800);
    } catch {
      // Fallback ignored in restricted clipboard contexts
    }
  };

  const handleDownload = (kind: "json" | "md") => {
    const content = kind === "json" ? jsonText : mdText;
    const mime = kind === "json" ? "application/json" : "text/markdown";
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `sitelock-${simulation.scenario.id}-${simulation.replayVerification.digestHex}.${kind}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="surface-card p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="h-4 w-4 text-[#10B981]" strokeWidth={1.5} />
          <div>
            <h3 className="text-sm font-medium text-[#EEF2F8]">
              Coach Scouting Card &amp; Deterministic Replay Audit
            </h3>
            <p className="text-xs text-[#9FAAC0]">
              Double-pass FNV-1a + Mulberry32 verification across{" "}
              <span className="font-mono-tabular text-[#EEF2F8]">
                {simulation.replayVerification.ticksChecked}
              </span>{" "}
              ticks · Digest{" "}
              <span className="font-mono-tabular text-[#38BDF8]">
                {simulation.replayVerification.digestHex}
              </span>{" "}
              · Drift{" "}
              <span className="font-mono-tabular text-[#10B981]">
                {simulation.replayVerification.maxInvariantDriftBps} bps
              </span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleCopy("md")}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/[0.12] bg-[#1A2233] px-2.5 text-xs font-medium text-[#EEF2F8] transition-colors hover:bg-[#232D42]"
          >
            {copiedType === "md" ? (
              <Check className="h-3.5 w-3.5 text-[#10B981]" strokeWidth={1.5} />
            ) : (
              <Copy className="h-3.5 w-3.5" strokeWidth={1.5} />
            )}
            Copy MD
          </button>
          <button
            type="button"
            onClick={() => handleDownload("json")}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/[0.12] bg-[#1A2233] px-2.5 text-xs font-medium text-[#EEF2F8] transition-colors hover:bg-[#232D42]"
          >
            <Download className="h-3.5 w-3.5" strokeWidth={1.5} />
            Export JSON
          </button>
          <button
            type="button"
            onClick={() => handleDownload("md")}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/[0.12] bg-[#EEF2F8] px-3 text-xs font-medium text-[#0B0F17] transition-colors hover:bg-white"
          >
            <Download className="h-3.5 w-3.5" strokeWidth={1.5} />
            Scouting Card (.md)
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-white/[0.08] text-[11px] text-[#6E7B94]">
              <th className="py-2 pr-3 font-medium">Post-Plant</th>
              <th className="px-3 py-2 font-medium">Spike Clock</th>
              <th className="px-3 py-2 text-right font-medium">Hold Win %</th>
              <th className="px-3 py-2 text-right font-medium">Choke %</th>
              <th className="px-3 py-2 text-right font-medium">Defuse Margin</th>
              <th className="pl-3 py-2 font-medium">Tactical Directive</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.06]">
            {card.keyTicks.map((row) => (
              <tr key={row.tick} className="hover:bg-white/[0.02]">
                <td className="font-mono-tabular py-2 pr-3 text-[#EEF2F8]">
                  +{row.tick}s
                </td>
                <td className="font-mono-tabular px-3 py-2 text-[#9FAAC0]">
                  {row.spikeRemainingSec.toFixed(1)}s
                </td>
                <td className="font-mono-tabular px-3 py-2 text-right font-medium text-[#10B981]">
                  {row.siteHoldWinRatePct.toFixed(1)}%
                </td>
                <td className="font-mono-tabular px-3 py-2 text-right text-[#38BDF8]">
                  {row.chokeControlPct}%
                </td>
                <td
                  className={`font-mono-tabular px-3 py-2 text-right ${
                    row.defuseMarginSec >= 0
                      ? "text-[#F59E0B]"
                      : "text-[#10B981]"
                  }`}
                >
                  {row.defuseMarginSec >= 0 ? "+" : ""}
                  {row.defuseMarginSec.toFixed(1)}s
                </td>
                <td className="pl-3 py-2 text-[#9FAAC0]">
                  {row.coachCallout}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
