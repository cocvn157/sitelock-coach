import { useEffect, useRef } from "react";
import {
  FULL_DEFUSE_SEC,
  HALF_DEFUSE_SEC,
  SPIKE_DURATION_SEC,
} from "@shared/tacticalEngine";
import type {
  CounterfactualMode,
  PostPlantTickSnapshot,
  TacticalScenario,
} from "@shared/types";

interface SiteSchematicCanvasProps {
  scenario: TacticalScenario;
  snapshot: PostPlantTickSnapshot;
  counterfactualMode: CounterfactualMode;
}

export function SiteSchematicCanvas({
  scenario,
  snapshot,
  counterfactualMode,
}: SiteSchematicCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cssWidth = canvas.clientWidth || 720;
    const cssHeight = Math.round(cssWidth * 0.56);
    if (canvas.width !== Math.round(cssWidth * dpr) || canvas.height !== Math.round(cssHeight * dpr)) {
      canvas.width = Math.round(cssWidth * dpr);
      canvas.height = Math.round(cssHeight * dpr);
    }

    ctx.save();
    ctx.scale(dpr, dpr);

    const w = cssWidth;
    const h = cssHeight;
    const sx = w / scenario.schematic.width;
    const sy = h / scenario.schematic.height;

    // 1. Tactical blueprint background
    ctx.fillStyle = "#0B0F17";
    ctx.fillRect(0, 0, w, h);

    // Subtle 40-unit blueprint grid
    ctx.strokeStyle = "rgba(238, 242, 248, 0.04)";
    ctx.lineWidth = 1;
    for (let gx = 40; gx < scenario.schematic.width; gx += 40) {
      ctx.beginPath();
      ctx.moveTo(gx * sx, 0);
      ctx.lineTo(gx * sx, h);
      ctx.stroke();
    }
    for (let gy = 40; gy < scenario.schematic.height; gy += 40) {
      ctx.beginPath();
      ctx.moveTo(0, gy * sy);
      ctx.lineTo(w, gy * sy);
      ctx.stroke();
    }

    // 2. Tactical zones
    for (const z of scenario.schematic.zones) {
      if (z.role === "site") {
        ctx.fillStyle = "rgba(56, 189, 248, 0.06)";
        ctx.strokeStyle = "rgba(56, 189, 248, 0.24)";
      } else if (z.role === "choke") {
        ctx.fillStyle = "rgba(239, 68, 68, 0.05)";
        ctx.strokeStyle = "rgba(239, 68, 68, 0.2)";
      } else if (z.role === "cover") {
        ctx.fillStyle = "#1A2233";
        ctx.strokeStyle = "rgba(238, 242, 248, 0.22)";
      } else {
        ctx.fillStyle = "rgba(16, 185, 129, 0.05)";
        ctx.strokeStyle = "rgba(16, 185, 129, 0.2)";
      }

      ctx.lineWidth = 1;
      ctx.fillRect(z.x * sx, z.y * sy, z.w * sx, z.h * sy);
      ctx.strokeRect(z.x * sx, z.y * sy, z.w * sx, z.h * sy);

      ctx.fillStyle = z.role === "cover" ? "#9FAAC0" : "rgba(238, 242, 248, 0.56)";
      ctx.font = '500 10px "IBM Plex Sans", sans-serif';
      ctx.fillText(z.label, (z.x + 8) * sx, (z.y + 16) * sy);
    }

    // 3. Architectural walls
    for (const wall of scenario.schematic.walls) {
      ctx.fillStyle = "#1E2738";
      ctx.strokeStyle = "rgba(238, 242, 248, 0.16)";
      ctx.lineWidth = 1;
      ctx.fillRect(wall.x * sx, wall.y * sy, wall.w * sx, wall.h * sy);
      ctx.strokeRect(wall.x * sx, wall.y * sy, wall.w * sx, wall.h * sy);
    }

    const isSmokeMolly = counterfactualMode === "double_smoke_molly";

    // 4. Choke sightline cones
    for (const cone of scenario.schematic.chokeCones) {
      const smokeCovered =
        isSmokeMolly && cone.controlledUnderSmoke && snapshot.activeSmokesCount > 0;
      const radCenter = (cone.angleDeg * Math.PI) / 180;
      const halfSpread = ((cone.spreadDeg / 2) * Math.PI) / 180;

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(cone.originX * sx, cone.originY * sy);
      ctx.arc(
        cone.originX * sx,
        cone.originY * sy,
        cone.range * Math.min(sx, sy),
        radCenter - halfSpread,
        radCenter + halfSpread,
      );
      ctx.closePath();

      if (smokeCovered) {
        ctx.fillStyle = "rgba(56, 189, 248, 0.05)";
        ctx.strokeStyle = "rgba(56, 189, 248, 0.16)";
      } else {
        ctx.fillStyle = "rgba(239, 68, 68, 0.12)";
        ctx.strokeStyle = "rgba(239, 68, 68, 0.34)";
      }
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    }

    // 5. Defender retake paths
    for (const path of scenario.schematic.defenderRetakePaths) {
      if (path.waypoints.length < 2) continue;
      ctx.save();
      ctx.beginPath();
      ctx.setLineDash([5, 4]);
      ctx.strokeStyle = isSmokeMolly
        ? "rgba(56, 189, 248, 0.42)"
        : "rgba(239, 68, 68, 0.65)";
      ctx.lineWidth = 1.6;
      ctx.moveTo(path.waypoints[0].x * sx, path.waypoints[0].y * sy);
      for (let i = 1; i < path.waypoints.length; i++) {
        ctx.lineTo(path.waypoints[i].x * sx, path.waypoints[i].y * sy);
      }
      ctx.stroke();
      ctx.restore();
    }

    // 6. Active Smokes (only in Double-Smoke + Delay Mollies mode)
    if (isSmokeMolly) {
      for (const smoke of scenario.schematic.smokes) {
        const active =
          snapshot.tick >= smoke.startTick && snapshot.tick <= smoke.endTick;
        if (!active) continue;

        const r = smoke.radius * Math.min(sx, sy);
        const cx = smoke.x * sx;
        const cy = smoke.y * sy;
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(56, 189, 248, 0.22)";
        ctx.fill();
        ctx.setLineDash([4, 3]);
        ctx.strokeStyle = "#38BDF8";
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.fillStyle = "#EEF2F8";
        ctx.font = '500 10px "IBM Plex Mono", monospace';
        ctx.textAlign = "center";
        ctx.fillText(smoke.label, cx, cy + r + 13);
        ctx.restore();
      }

      // 7. Active Delay Mollies
      for (const molly of scenario.schematic.mollies) {
        const active =
          snapshot.tick >= molly.startTick && snapshot.tick <= molly.endTick;
        if (!active) continue;

        const r = molly.radius * Math.min(sx, sy);
        const cx = molly.x * sx;
        const cy = molly.y * sy;
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(245, 158, 11, 0.22)";
        ctx.fill();
        ctx.strokeStyle = "#F59E0B";
        ctx.lineWidth = 1.6;
        ctx.stroke();

        ctx.fillStyle = "#F59E0B";
        ctx.font = '500 10px "IBM Plex Mono", monospace';
        ctx.textAlign = "center";
        ctx.fillText(molly.label, cx, cy + r + 12);
        ctx.restore();
      }
    }

    // 8. Spike Plant Anchor + Time-to-Defuse Radial Arc
    const px = scenario.schematic.plantSpot.x * sx;
    const py = scenario.schematic.plantSpot.y * sy;
    const ringRadius = 22;
    const remainingFrac = snapshot.spikeRemainingSec / SPIKE_DURATION_SEC;
    const defuseThresholdFrac =
      (snapshot.halfTickSecured ? HALF_DEFUSE_SEC : FULL_DEFUSE_SEC) /
      SPIKE_DURATION_SEC;

    ctx.save();
    // Base ring track
    ctx.beginPath();
    ctx.arc(px, py, ringRadius, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(238, 242, 248, 0.14)";
    ctx.lineWidth = 3;
    ctx.stroke();

    // Threshold arc (7.0s or 3.5s)
    ctx.beginPath();
    ctx.arc(
      px,
      py,
      ringRadius,
      -Math.PI / 2,
      -Math.PI / 2 + Math.PI * 2 * defuseThresholdFrac,
    );
    ctx.strokeStyle = "#F59E0B";
    ctx.lineWidth = 3;
    ctx.stroke();

    // Remaining spike arc
    ctx.beginPath();
    ctx.arc(
      px,
      py,
      ringRadius + 5,
      -Math.PI / 2,
      -Math.PI / 2 + Math.PI * 2 * remainingFrac,
    );
    ctx.strokeStyle =
      snapshot.spikeRemainingSec <= 7 ? "#10B981" : "#EF4444";
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Spike core diamond
    ctx.fillStyle = "#EF4444";
    ctx.beginPath();
    ctx.moveTo(px, py - 7);
    ctx.lineTo(px + 7, py);
    ctx.lineTo(px, py + 7);
    ctx.lineTo(px - 7, py);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#EEF2F8";
    ctx.font = '600 10px "IBM Plex Mono", monospace';
    ctx.textAlign = "center";
    ctx.fillText(
      `SPIKE ${snapshot.spikeRemainingSec.toFixed(0)}s`,
      px,
      py - ringRadius - 10,
    );
    ctx.restore();

    // 9. Unit tokens (Attack = #10B981 / #EF4444; Defense = #38BDF8)
    for (const unit of snapshot.unitPositions) {
      const ux = unit.x * sx;
      const uy = unit.y * sy;
      ctx.save();

      if (unit.side === "attack") {
        ctx.fillStyle = isSmokeMolly ? "#10B981" : "#EF4444";
        ctx.strokeStyle = "#0B0F17";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(ux, uy, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillStyle = unit.status === "stalled" ? "#F59E0B" : "#38BDF8";
        ctx.strokeStyle = "#0B0F17";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(ux, uy - 8);
        ctx.lineTo(ux + 7, uy + 6);
        ctx.lineTo(ux - 7, uy + 6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      ctx.fillStyle = "#EEF2F8";
      ctx.font = '500 10px "IBM Plex Sans", sans-serif';
      ctx.textAlign = "center";
      ctx.fillText(unit.label, ux, uy + 18);
      ctx.restore();
    }

    // 10. Top-left telemetry overlay inside canvas
    ctx.fillStyle = "rgba(19, 26, 38, 0.88)";
    ctx.strokeStyle = "rgba(238, 242, 248, 0.12)";
    ctx.lineWidth = 1;
    ctx.fillRect(12, 12, 244, 44);
    ctx.strokeRect(12, 12, 244, 44);

    ctx.fillStyle = "#9FAAC0";
    ctx.font = '500 10px "IBM Plex Sans", sans-serif';
    ctx.fillText(`${scenario.mapName} · ${scenario.siteLabel}`, 20, 29);

    ctx.fillStyle = isSmokeMolly ? "#10B981" : "#EF4444";
    ctx.font = '600 11px "IBM Plex Mono", monospace';
    ctx.fillText(
      isSmokeMolly
        ? `PLAN: DOUBLE-SMOKE + MOLLY · ${snapshot.chokeControlPct}% CHOKE`
        : `COUNTERFACTUAL: DRY-PEEK · ${snapshot.chokeControlPct}% CHOKE`,
      20,
      46,
    );

    ctx.restore();
  }, [scenario, snapshot, counterfactualMode]);

  return (
    <div className="surface-card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] px-4 py-3">
        <div>
          <h2 className="text-sm font-medium text-[#EEF2F8]">
            {scenario.name}
          </h2>
          <p className="text-xs text-[#9FAAC0]">{scenario.situationTag}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs text-[#9FAAC0]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#10B981]" />
            Anchor Hold
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#38BDF8]" />
            Smoke / Retake
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#F59E0B]" />
            Molly / Half-Tick
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#EF4444]" />
            Exposed Cone / Spike
          </span>
        </div>
      </div>
      <div className="p-3">
        <canvas
          ref={canvasRef}
          className="block w-full rounded-lg border border-white/[0.06]"
          aria-label={`${scenario.name} tactical post-plant schematic`}
        />
      </div>
    </div>
  );
}
