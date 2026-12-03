import "@/shared/survivalPressure.css";
import type { HudModel } from "@/core/hud";

export function SurvivalPressureHud({
  condition,
}: { condition: NonNullable<HudModel["coupling"]> }) {
  return (
    <>
      <div
        className="survival-mind"
        data-sanity-tier={condition.tier}
        aria-hidden="true"
      />
      <div
        className="condition-summary pixel-panel-flat absolute bottom-24 left-2 sm:bottom-3 sm:left-3 px-2 py-1.5 text-xs"
        aria-label="Survival condition"
      >
        <p>{condition.season}</p>
        <p>
          Wetness {condition.wetness}% · Temperature {condition.temperature}% ·
          Sanity {condition.sanity}%
        </p>
        {condition.warmCharge !== null && (
          <p>Warm Stone {condition.warmCharge}%</p>
        )}
        {condition.coldCharge !== null && (
          <p>Frost Crystal {condition.coldCharge}%</p>
        )}
        {condition.forecast && (
          <output className="pressure-forecast">{condition.forecast}</output>
        )}
      </div>
    </>
  );
}
