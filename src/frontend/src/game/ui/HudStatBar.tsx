import { type ReactNode, memo } from "react";

interface BarProps {
  icon: ReactNode;
  label: string;
  value: number;
  max: number;
  tone: "bar-hp" | "bar-hunger" | "bar-torch";
}

function healthValue(value: number, maximum: number) {
  if (value > 0 && value < 0.01) return "<0.01";
  const rounded = Number(value.toFixed(2));
  return value < maximum && rounded >= maximum
    ? `<${maximum}`
    : String(rounded);
}

export const StatBar = memo(function StatBar({
  icon,
  label,
  value,
  max,
  tone,
}: BarProps) {
  const current = Math.max(0, Math.min(max, value));
  const health = tone === "bar-hp";
  const readout = health ? healthValue(current, max) : String(Math.ceil(value));
  const spoken = !health
    ? Math.ceil(current)
    : readout.startsWith("<")
      ? `Less than ${readout.slice(1)}`
      : readout;
  const fill = Math.round((current / max) * 1000) / 1000;
  return (
    <div
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={current}
      aria-valuetext={`${spoken} of ${max}`}
      className="flex items-center gap-1 sm:gap-2"
    >
      <span className="w-4 shrink-0 text-foreground" aria-hidden="true">
        {icon}
      </span>
      <div className={`pixel-bar ${tone} min-w-0 flex-1`} aria-hidden="true">
        <span style={{ transform: `scaleX(${fill})` }} />
      </div>
      <span
        data-hud-stat-label
        className={`pixel-hud-text shrink-0 whitespace-nowrap text-right text-xs tabular-nums text-pixel-shadow ${health ? "min-w-12 sm:min-w-[3.75rem]" : "w-12 sm:w-[3.75rem]"}`}
      >
        {label} {readout}
      </span>
    </div>
  );
});
