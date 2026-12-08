import "@/shared/survivalPressure.css";
import type { HudModel } from "@/core";
import type { AnchorCompassReading } from "@/core/hud";
import {
  Bandage,
  Cherry,
  Cookie,
  Drumstick,
  Flame,
  Heart,
  Leaf,
  Soup,
} from "lucide-react";
import { type ReactNode, memo } from "react";
import { commands } from "./commands";
import "./quickSlots.css";

export function AnchorCompassHud({
  compass,
}: { compass: AnchorCompassReading }) {
  const nearby = compass.distanceTiles <= 1;
  return (
    <div
      className="pixel-panel-flat flex items-center gap-2 px-2 py-1.5 text-xs"
      data-ocid="hud.anchor_compass"
    >
      {!nearby && (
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
      )}
      <span>
        {compass.title} ·{" "}
        {nearby ? "Within 1 tile" : `${Math.ceil(compass.distanceTiles)} tiles`}
      </span>
    </div>
  );
}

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

const ICONS: Record<string, ReactNode> = {
  berry: <Cherry size={20} />,
  ration: <Cookie size={20} />,
  warm_stew: <Soup size={20} />,
  bandage: <Bandage size={20} />,
  roast_meat: <Drumstick size={20} />,
  herb_salve: <Bandage size={20} />,
  resin_torch: <Flame size={20} />,
  raw_meat: <Drumstick size={20} />,
  herb: <Leaf size={20} />,
};

const SHORT_NAMES: Record<string, string> = {
  berry: "Berries",
  ration: "Ration",
  warm_stew: "Stew",
  bandage: "Bandage",
  roast_meat: "Roast",
  herb_salve: "Salve",
  resin_torch: "Torch",
  raw_meat: "Raw meat",
  herb: "Herb",
};

export const QuickSlots = memo(
  function QuickSlots({ slots }: { slots: HudModel["quickSlots"] }) {
    return (
      <div
        data-hud-hotbar
        className="adventure-hotbar absolute bottom-3 left-1/2 flex w-max max-w-[calc(100%_-_1rem)] -translate-x-1/2 flex-wrap justify-center gap-2"
      >
        {slots.map((slot) => (
          <button
            key={slot.slot}
            data-lookup-item={slot.itemId}
            type="button"
            aria-label={`Quick slot ${slot.slot}: ${slot.name}, quantity ${slot.count}`}
            disabled={slot.count === 0}
            title={slot.count === 0 ? `${slot.name}: empty` : slot.name}
            onClick={(e) => {
              commands.quickUse(slot.slot);
              e.currentTarget.blur();
            }}
            className={`adventure-hotbar-slot pixel-panel-flat pointer-events-auto relative flex h-16 w-14 select-none flex-col items-center justify-center gap-1 transition-step enabled:hover:border-ring focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-frost disabled:cursor-not-allowed sm:h-[4.5rem] sm:w-16 ${
              slot.count === 0 ? "bg-card [&>span]:opacity-75" : ""
            }`}
          >
            <span className="pixel-hud-text absolute left-1 top-1 text-xs text-ember">
              {slot.slot}
            </span>
            <span
              aria-hidden="true"
              className="adventure-hotbar-icon text-foreground"
            >
              {ICONS[slot.itemId] ?? <Heart size={20} />}
            </span>
            <span className="adventure-hotbar-name pixel-hud-text max-w-full break-words text-center text-xs leading-none text-foreground">
              {slot.name}
            </span>
            <span
              aria-hidden="true"
              className="adventure-hotbar-short-name hidden"
            >
              {SHORT_NAMES[slot.itemId] ?? slot.name}
            </span>
            <span className="pixel-hud-text absolute bottom-1 right-1 text-xs tabular-nums text-ember-glow">
              ×{slot.count}
            </span>
          </button>
        ))}
      </div>
    );
  },
  (prev, next) =>
    prev.slots.length === next.slots.length &&
    prev.slots.every((slot, i) => {
      const other = next.slots[i];
      return (
        slot.slot === other.slot &&
        slot.itemId === other.itemId &&
        slot.name === other.name &&
        slot.count === other.count
      );
    }),
);
