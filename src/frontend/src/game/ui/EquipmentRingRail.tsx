import {
  DashTrait,
  HUD_ENTITY,
  type HudEquipmentItem,
} from "@/core/ecs/hudTraits";
import {
  Flame,
  Footprints,
  HardHat,
  type LucideIcon,
  Shield,
  Shirt,
  Sword,
  Wind,
} from "lucide-react";
import { memo, useEffect, useId, useRef } from "react";
import { getEquipmentIconUrl } from "../textures/equipmentIcons";
import { useEquipmentTooltipPosition } from "./useEquipmentTooltipPosition";
import { useTrait } from "./useTrait";

const FALLBACK_ICONS = new Map<string, LucideIcon>([
  ["iron_buckler", Shield],
  ["iron_armor", Shirt],
  ["iron_helm", HardHat],
  ["iron_boots", Footprints],
  ["iron_spear", Sword],
  ["iron_blade", Sword],
  ["fur_cloak", Wind],
  ["lantern", Flame],
  ["ember_lantern", Flame],
]);
const RING_RADIUS = 17.5;
const CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

function sameEquipment(a: HudEquipmentItem, b: HudEquipmentItem): boolean {
  return (
    a.id === b.id &&
    a.name === b.name &&
    a.description === b.description &&
    a.cooldownSec === b.cooldownSec &&
    a.maxCooldownSec === b.maxCooldownSec
  );
}

const EquipmentArtwork = memo(function EquipmentArtwork({
  url,
}: { url: string }) {
  return (
    <img
      src={url}
      alt=""
      aria-hidden="true"
      className="h-6 w-6 select-none [image-rendering:pixelated]"
      draggable={false}
    />
  );
});

const EquipmentBadge = memo(
  function EquipmentBadge({
    item,
    canUse,
    postureBlocked,
  }: { item: HudEquipmentItem; canUse: boolean; postureBlocked: boolean }) {
    const tooltipId = useId();
    const { tooltip, dismissed, trigger, focusTrigger } =
      useEquipmentTooltipPosition();
    const pulse = useRef<HTMLSpanElement>(null);
    const wasCooling = useRef(false);
    const remaining = item.cooldownSec;
    const max = item.maxCooldownSec ?? 0;
    const cooling = remaining !== null && remaining > 0;
    const ready = remaining === 0 && canUse && !postureBlocked;
    const seconds = Math.ceil(remaining ?? 0);
    const readyRatio =
      max > 0
        ? Math.round(
            Math.min(1, Math.max(0, 1 - (remaining ?? 0) / max)) * 48,
          ) / 48
        : 1;
    const status = postureBlocked
      ? "Posture broken · Dash unavailable"
      : cooling
        ? `Cool ${seconds} s`
        : ready
          ? "Ready"
          : remaining === 0
            ? "Low fullness: dash unavailable"
            : null;
    const url = getEquipmentIconUrl(item.id);
    const FallbackIcon = FALLBACK_ICONS.get(item.id) ?? Shield;

    useEffect(() => {
      const becameReady = wasCooling.current && ready;
      wasCooling.current = cooling;
      if (
        !becameReady ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ) {
        return;
      }
      const animation = pulse.current?.animate(
        [
          { opacity: 1, transform: "scale(1)" },
          { opacity: 0, transform: "scale(1.28)" },
        ],
        { duration: 350, easing: "steps(4)" },
      );
      return () => animation?.cancel();
    }, [cooling, ready]);

    return (
      <li
        className="group pointer-events-auto relative shrink-0 hover:z-10 focus-within:z-10"
        {...trigger}
      >
        <button
          type="button"
          data-lookup-item={item.id}
          aria-label={item.name}
          aria-describedby={
            status
              ? `${tooltipId}-status ${tooltipId}-details`
              : `${tooltipId}-details`
          }
          onClick={focusTrigger}
          className="hud-island relative isolate flex h-9 w-9 items-center justify-center rounded-full before:absolute before:inset-0 before:-z-10 before:rounded-full before:bg-card before:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent sm:h-10 sm:w-10"
        >
          <svg
            viewBox="0 0 40 40"
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full -rotate-90"
          >
            <circle
              cx="20"
              cy="20"
              r={RING_RADIUS}
              fill="none"
              strokeWidth="2"
              className="stroke-border opacity-70"
            />
            {remaining !== null && (
              <circle
                cx="20"
                cy="20"
                r={RING_RADIUS}
                fill="none"
                strokeWidth="2"
                strokeDasharray={CIRCUMFERENCE}
                strokeDashoffset={CIRCUMFERENCE * (1 - readyRatio)}
                strokeLinecap="butt"
                className={ready ? "stroke-primary" : "stroke-accent"}
              />
            )}
          </svg>
          <span
            aria-hidden="true"
            className={
              cooling
                ? "text-frost opacity-45 grayscale-[40%]"
                : ready
                  ? "text-ember-glow"
                  : "text-frost"
            }
          >
            {url !== null ? (
              <EquipmentArtwork url={url} />
            ) : (
              <FallbackIcon size={20} />
            )}
          </span>
          {cooling && (
            <span
              aria-hidden="true"
              className="font-pixel absolute bottom-0 right-0 border border-border bg-card px-1 text-xs leading-none tabular-nums text-accent"
            >
              {seconds}
            </span>
          )}
          <span
            ref={pulse}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-full border-2 border-primary opacity-0"
          />
        </button>
        <div
          id={tooltipId}
          ref={tooltip}
          hidden={dismissed}
          role="tooltip"
          className="pixel-panel-flat pointer-events-none invisible absolute left-full top-0 ml-2 w-52 max-w-[calc(100vw_-_8rem)] px-3 py-2 text-xs group-hover:visible group-focus-within:visible [@media(max-height:420px)]:bottom-0 [@media(max-height:420px)]:top-auto"
        >
          <p className="font-pixel font-bold text-foreground">{item.name}</p>
          {status && (
            <p
              id={`${tooltipId}-status`}
              className={ready ? "text-ember-glow" : "text-frost"}
            >
              {status}
            </p>
          )}
          <p
            id={`${tooltipId}-details`}
            className="mt-1 leading-snug text-muted-foreground"
          >
            {item.description}
          </p>
        </div>
      </li>
    );
  },
  (prev, next) =>
    prev.canUse === next.canUse &&
    prev.postureBlocked === next.postureBlocked &&
    sameEquipment(prev.item, next.item),
);

export const EquipmentRingRail = memo(function EquipmentRingRail({
  items,
}: { items: readonly HudEquipmentItem[] }) {
  const canFuelDash = useTrait(HUD_ENTITY, DashTrait, "fueled") ?? true;
  const postureBlocked = useTrait(HUD_ENTITY, DashTrait, "blocked") ?? false;
  return (
    <ul
      data-hud-equipment
      aria-label="Carried equipment"
      className="hud-rail flex max-h-[42dvh] flex-col flex-wrap content-start items-start gap-2 overflow-visible"
    >
      {items.map((item) => (
        <EquipmentBadge
          key={item.id}
          item={item}
          canUse={item.id !== "iron_boots" || canFuelDash}
          postureBlocked={item.id === "iron_boots" && postureBlocked}
        />
      ))}
    </ul>
  );
});
