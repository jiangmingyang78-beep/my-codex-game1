import type { AnchorCompassReading } from "@/core/anchorCompass";

export function AnchorCompassHud({
  compass,
}: { compass: AnchorCompassReading }) {
  return (
    <div
      className="pixel-panel-flat flex items-center gap-2 px-2 py-1.5 text-xs"
      data-ocid="hud.anchor_compass"
    >
      <span
        aria-hidden="true"
        className="inline-block text-xl leading-none text-ember"
        style={{
          transform: `rotate(${compass.bearingDeg}deg)`,
          textShadow: `0 0 ${2 + compass.signal * 12}px currentColor`,
          opacity: 0.45 + compass.signal * 0.55,
        }}
      >
        ↑
      </span>
      <span>
        {compass.title} · {Math.ceil(compass.distanceTiles)} tiles
      </span>
    </div>
  );
}
