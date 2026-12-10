import {
  BuffTrait,
  CompassTrait,
  EquipmentTrait,
  HUD_ENTITY,
  HudPresenceTrait,
  InventorySummaryTrait,
  ObjectiveTrait,
  PlayerVitalsTrait,
  WinterNeedsTrait,
  WorldCycleTrait,
} from "@/core/ecs/hudTraits";
import { FeatureHudSlots } from "@/game/features/featureSlots";
import {
  Flame,
  Heart,
  Infinity as InfinityIcon,
  Moon,
  Sun,
  Utensils,
} from "lucide-react";
import { type ReactNode, memo } from "react";
import { EquipmentRingRail } from "./EquipmentRingRail";
import { HudActions } from "./HudActions";
import { HudBuffs } from "./HudBuffs";
import {
  AnchorCompassHud,
  QuickSlots,
  SurvivalPressureHud,
} from "./QuickSlots";
import { useTrait } from "./useTrait";

interface BarProps {
  icon: ReactNode;
  label: string;
  value: number;
  max: number;
  tone: "bar-hp" | "bar-hunger" | "bar-torch";
}

const HP_ICON = <Heart size={14} />;
const HUNGER_ICON = <Utensils size={14} />;
const LIGHT_ICON = <Flame size={14} />;

const StatBar = memo(function StatBar({
  icon,
  label,
  value,
  max,
  tone,
}: BarProps) {
  const current = Math.max(0, Math.min(max, value));
  const fill = Math.round((current / max) * 1000) / 1000;
  return (
    <div
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={current}
      aria-valuetext={`${Math.ceil(current)} of ${max}`}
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
        className="pixel-hud-text w-12 shrink-0 whitespace-nowrap text-right text-xs tabular-nums text-pixel-shadow sm:w-[3.75rem]"
      >
        {label} {Math.ceil(value)}
      </span>
    </div>
  );
});

export const Hud = memo(function Hud() {
  const eternal = useTrait(HUD_ENTITY, HudPresenceTrait, "eternal");
  if (eternal === undefined) return null;
  return (
    <>
      <WinterReadout />
      <div className="absolute left-2 top-2 flex w-[min(11rem,42vw)] flex-col gap-2 sm:left-3 sm:top-3 sm:w-48">
        <div data-hud-top-left className="flex flex-col gap-2">
          <VitalsPanel eternal={eternal} />
          <ObjectiveLine />
          <FeatureHudSlots />
          <CompassReadout />
        </div>
        <EquipmentReadout />
      </div>
      <HudClock eternal={eternal} />
      <HudActions />
      <InventoryReadout />
    </>
  );
});

function WinterReadout() {
  const condition = useTrait(HUD_ENTITY, WinterNeedsTrait);
  return condition && <SurvivalPressureHud condition={condition} />;
}

function CompassReadout() {
  const compass = useTrait(HUD_ENTITY, CompassTrait);
  return compass && <AnchorCompassHud compass={compass} />;
}

function ObjectiveLine() {
  const text = useTrait(HUD_ENTITY, ObjectiveTrait, "text");
  return (
    <p className="hud-island pixel-panel-flat px-3 py-2 text-xs leading-4 text-foreground">
      {text}
    </p>
  );
}

function EquipmentReadout() {
  const items = useTrait(HUD_ENTITY, EquipmentTrait, "items");
  return items?.length ? <EquipmentRingRail items={items} /> : null;
}

function InventoryReadout() {
  const slots = useTrait(HUD_ENTITY, InventorySummaryTrait, "slots");
  return slots && <QuickSlots slots={slots} />;
}

function VitalsPanel({ eternal }: { eternal: boolean }) {
  const hud = useTrait(HUD_ENTITY, PlayerVitalsTrait);
  const night = useTrait(HUD_ENTITY, WorldCycleTrait, "phase") === "night";
  const flare = useTrait(HUD_ENTITY, BuffTrait, "torch") === "flare";
  const lightBuff = useTrait(HUD_ENTITY, BuffTrait, "lightBuff") ?? 0;
  if (!hud) return null;
  const torchWarning = eternal
    ? ""
    : hud.lowTorch ||
      (hud.extinguishedTorchHurts && !hud.inFire
        ? "An empty torch costs health"
        : "");
  const torchFull = !eternal && hud.light >= hud.maxLight && !flare;
  return (
    <div className="hud-island pixel-panel flex flex-col gap-2 p-2">
      <StatBar
        icon={HP_ICON}
        label="Health"
        value={hud.hp}
        max={hud.maxHp}
        tone="bar-hp"
      />
      <StatBar
        icon={HUNGER_ICON}
        label="Fullness"
        value={hud.hunger}
        max={hud.maxHunger}
        tone="bar-hunger"
      />
      <StatBar
        icon={LIGHT_ICON}
        label="Torch"
        value={hud.light}
        max={hud.maxLight}
        tone="bar-torch"
      />
      <div className="text-xs leading-tight">
        {!eternal && (
          <output
            aria-atomic="true"
            data-survival-warning="hunger"
            className="block font-semibold text-warning"
          >
            {hud.lowHunger}
          </output>
        )}
        {!eternal && (
          <output
            aria-atomic="true"
            data-survival-warning="torch"
            className="block font-semibold text-warning"
          >
            {torchWarning}
          </output>
        )}
        <p className="text-frost">
          {torchWarning
            ? ""
            : hud.inFire
              ? torchFull
                ? "Torch full in firelight"
                : "In firelight: torch recharging"
              : night
                ? "The torch fades at night"
                : flare
                  ? "Flare uses fuel even in daylight"
                  : "The torch stays lit during daylight"}
        </p>
        {lightBuff > 0 && (
          <p className="text-frost">
            Reduced torch drain at night · {Math.ceil(lightBuff)} s
          </p>
        )}
      </div>
      <HudBuffs eternal={eternal} />
    </div>
  );
}

function HudClock({ eternal }: { eternal: boolean }) {
  const cycle = useTrait(HUD_ENTITY, WorldCycleTrait);
  if (!cycle) return null;
  const { clockText, threatText } = cycle;
  const night = cycle.phase === "night";
  return (
    <div
      data-hud-clock
      className={`hud-island pixel-panel absolute right-2 top-14 flex max-w-[calc(58vw_-_1.5rem)] items-center gap-2 px-2 py-2 md:left-1/2 md:right-auto md:top-3 md:max-w-none md:-translate-x-1/2 md:justify-center md:gap-3 md:px-3 ${eternal ? "md:w-80" : "md:w-52"}`}
    >
      {eternal ? (
        <InfinityIcon
          size={18}
          className="hidden shrink-0 text-accent md:block"
        />
      ) : night ? (
        <Moon size={18} className="text-accent" />
      ) : (
        <Sun size={18} className="text-warning" />
      )}
      <div className="leading-tight">
        <p className="font-pixel flex flex-wrap gap-x-2 text-xs leading-4 text-pixel-shadow md:gap-x-0 md:text-sm">
          {clockText.split(" · ").map((part, index) => (
            <span key={part} className="inline-block whitespace-nowrap">
              {index > 0 && <span className="hidden md:inline">{" · "}</span>}
              {part}
            </span>
          ))}
        </p>
        <p className="text-xs text-muted-foreground">{threatText}</p>
      </div>
    </div>
  );
}
