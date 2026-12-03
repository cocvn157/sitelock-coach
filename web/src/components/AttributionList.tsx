import type { PostPlantTickSnapshot } from "@shared/types";

interface AttributionListProps {
  snapshot: PostPlantTickSnapshot;
}

export function AttributionList({ snapshot }: AttributionListProps) {
  const maxAbs = Math.max(
    400,
    ...snapshot.attribution.map((a) => Math.abs(a.deltaBps)),
  );

  return (
    <div className="surface-card p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-medium text-[#EEF2F8]">
            5-Factor Hold Attribution
          </h3>
          <p className="text-xs text-[#9FAAC0]">
            Exact basis-point decomposition from {(snapshot.baselineHoldBps / 100).toFixed(1)}% baseline
          </p>
        </div>
        <span
          className={`font-mono-tabular text-xs font-medium ${
            snapshot.rawDeltaBps >= 0 ? "text-[#10B981]" : "text-[#EF4444]"
          }`}
        >
          {snapshot.rawDeltaBps >= 0 ? "+" : ""}
          {snapshot.rawDeltaBps} bps
        </span>
      </div>

      <div className="space-y-2.5">
        {snapshot.attribution.map((factor) => {
          const widthPct = Math.min(
            100,
            Math.round((Math.abs(factor.deltaBps) / maxAbs) * 100),
          );
          const positive = factor.deltaBps >= 0;
          return (
            <div
              key={factor.key}
              className="surface-raised px-3 py-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#EEF2F8]">
                  {factor.label}
                </span>
                <span
                  className={`font-mono-tabular text-xs font-medium ${
                    positive ? "text-[#10B981]" : "text-[#EF4444]"
                  }`}
                >
                  {positive ? "+" : ""}
                  {factor.deltaBps} bps
                </span>
              </div>
              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#0B0F17]">
                <div
                  className={`h-full rounded-full ${
                    positive ? "bg-[#10B981]" : "bg-[#EF4444]"
                  }`}
                  style={{ width: `${widthPct}%` }}
                />
              </div>
              <p className="mt-1 text-[11px] text-[#9FAAC0]">{factor.detail}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
