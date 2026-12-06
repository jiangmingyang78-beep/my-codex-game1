import itemCatalog from "@/data/items.json";
import {
  ETERNAL,
  type EternalHud,
  type EternalOption,
} from "@/systems/eternal/eternalRuntime";
import { Shield } from "lucide-react";
import { type KeyboardEvent, useEffect, useRef, useState } from "react";
import { getEquipmentIconUrl } from "../textures/equipmentIcons";
import { PixelButton } from "./PixelButton";
import { commands } from "./commands";
import { uiStore, useUi } from "./store";

function useLoadoutKeyboard(prep: boolean, onClose: () => void) {
  const panel = useRef<HTMLElement>(null);
  useEffect(() => {
    panel.current?.focus({ preventScroll: true });
    return () => {
      queueMicrotask(() => {
        if (
          uiStore.get().screen !== "playing" ||
          document.activeElement !== document.body
        )
          return;
        (
          document.querySelector<HTMLButtonElement>(
            "[data-eternal-resupply]",
          ) ??
          document.querySelector<HTMLButtonElement>(
            'button[aria-label="Pause"]',
          )
        )?.focus({ preventScroll: true });
      });
    };
  }, []);
  return {
    ref: panel,
    tabIndex: -1,
    "data-game-input-block": true,
    onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
      event.stopPropagation();
      if (event.key === "Escape") {
        event.preventDefault();
        if (prep) commands.pause();
        else onClose();
      }
    },
    onKeyUp: (event: KeyboardEvent<HTMLElement>) => {
      event.stopPropagation();
    },
  };
}

const startingSupplies = Object.entries(ETERNAL.startingSupplies)
  .map(([id, count]) => {
    const name = itemCatalog.items.find((item) => item.id === id)?.name ?? id;
    return `${name} ×${count}`;
  })
  .join(", ");

function OptionCard({
  option,
  locked,
}: {
  option: EternalOption;
  locked: boolean;
}) {
  const url = getEquipmentIconUrl(option.id);
  const tone = option.selected
    ? "border-ember bg-ember/10 text-ember"
    : "border-border bg-muted text-foreground";
  return (
    <li>
      <button
        type="button"
        aria-pressed={option.selected}
        disabled={locked}
        title={option.description}
        onClick={(event) => {
          commands.eternal?.toggleEquipment(option.id);
          if (event.detail !== 0) event.currentTarget.blur();
        }}
        className={`pointer-events-auto flex w-full items-center gap-2 border-2 px-2 py-1 text-left hover:border-frost focus-visible:outline-2 focus-visible:outline-frost disabled:cursor-not-allowed disabled:opacity-60 ${tone}`}
      >
        {url !== null ? (
          <img
            src={url}
            alt=""
            aria-hidden="true"
            draggable={false}
            className="h-6 w-6 shrink-0 select-none [image-rendering:pixelated]"
          />
        ) : (
          <Shield size={20} aria-hidden="true" className="shrink-0" />
        )}
        <span className="min-w-0 flex-1">
          <span className="font-pixel block truncate text-xs font-bold">
            {option.name}
          </span>
          <span className="block text-xs text-muted-foreground">
            {option.kind === "weapon" ? "Weapon" : "Armor / light"}
          </span>
        </span>
      </button>
    </li>
  );
}

function ModeSwitch({ eternal }: { eternal: EternalHud }) {
  const modes = [
    ["standard", "Standard allowance"],
    ["free", "Free selection"],
  ] as const;
  return (
    <div className="grid grid-cols-2 gap-2">
      {modes.map(([mode, label]) => (
        <PixelButton
          key={mode}
          preserveFocus
          variant={eternal.loadoutMode === mode ? "ember" : "ghost"}
          aria-pressed={eternal.loadoutMode === mode}
          onClick={() => commands.eternal?.setLoadoutMode(mode)}
          className="px-2 py-1 text-xs"
        >
          {label}
        </PixelButton>
      ))}
    </div>
  );
}

function resupplyPickCount(picks: number): string {
  return `${picks} gear ${picks === 1 ? "pick" : "picks"}`;
}

function QuotaLine({ eternal }: { eternal: EternalHud }) {
  const prep = eternal.phase === "prep";
  if (!prep)
    return (
      <p className="text-xs text-frost">
        {resupplyPickCount(eternal.pendingPicks)} available. Choose unowned
        gear.
      </p>
    );
  if (eternal.loadoutMode === "free")
    return (
      <div className="flex items-center justify-between gap-2 text-xs text-frost">
        <span>Free selection: no item limit</span>
        <span className="flex gap-1">
          <PixelButton
            variant="ghost"
            preserveFocus
            onClick={() => commands.eternal?.selectAllEquipment()}
            className="px-2 py-0.5 text-xs"
          >
            Select all
          </PixelButton>
          <PixelButton
            variant="ghost"
            preserveFocus
            onClick={() => commands.eternal?.clearEquipment()}
            className="px-2 py-0.5 text-xs"
          >
            Clear
          </PixelButton>
        </span>
      </div>
    );
  const { weaponQuota: w, gearQuota: g } = eternal;
  return (
    <p className="text-xs text-frost">
      Weapon {w.used}/{w.max} · Armor / light {g.used}/{g.max}
    </p>
  );
}

function LoadoutPanel({
  eternal,
  onClose,
}: {
  eternal: EternalHud;
  onClose: () => void;
}) {
  const prep = eternal.phase === "prep";
  const noWeaponSelected = prep && eternal.weaponQuota.used === 0;
  const keyboard = useLoadoutKeyboard(prep, onClose);
  return (
    <section
      {...keyboard}
      aria-label="Eternal Mode loadout"
      aria-describedby={prep ? undefined : "resupply-combat-notice"}
      className="pixel-panel pointer-events-auto absolute right-2 top-16 flex max-h-[calc(100dvh-11rem)] w-[min(20rem,calc(100vw-1rem))] flex-col gap-2 overflow-y-auto p-3 sm:right-3"
    >
      <h2 className="font-pixel text-sm font-bold text-ember-glow">
        {prep
          ? "Eternal Trial · Prepare your loadout"
          : "Resupply · Choose more gear"}
      </h2>
      {prep && <ModeSwitch eternal={eternal} />}
      <QuotaLine eternal={eternal} />
      {!prep && (
        <p id="resupply-combat-notice" className="text-xs text-warning">
          Combat continues. Close to choose later.
        </p>
      )}
      {prep && (
        <p className="text-xs text-muted-foreground">
          Starting supplies: {startingSupplies}.
        </p>
      )}
      <ul className="grid grid-cols-2 gap-2">
        {eternal.options.map((option) => (
          <OptionCard
            key={option.id}
            option={option}
            locked={!prep && option.selected}
          />
        ))}
      </ul>
      {noWeaponSelected && (
        <p id="eternal-basic-attack" className="text-xs text-frost">
          No weapon selected. Your basic attack still works.
        </p>
      )}
      {prep ? (
        <div className="flex items-center justify-between gap-2">
          <span className="font-pixel text-xs tabular-nums text-warning">
            Time to prepare {eternal.prepRemainingSec}s
          </span>
          <PixelButton
            onClick={() => commands.eternal?.startCombat()}
            aria-describedby={
              noWeaponSelected ? "eternal-basic-attack" : undefined
            }
            className="px-3 py-1 text-xs"
          >
            Start fighting
          </PixelButton>
        </div>
      ) : (
        <PixelButton
          variant="ghost"
          onClick={onClose}
          className="px-3 py-1 text-xs"
        >
          Close
        </PixelButton>
      )}
    </section>
  );
}

/** Eternal Mode overlay: the loadout panel during prep or while claiming a supply pick. */
export function EternalOverlay() {
  const eternal = useUi((s) => s.hud?.eternal);
  const [open, setOpen] = useState(false);
  const picks = eternal?.pendingPicks ?? 0;
  useEffect(() => {
    if (picks <= 0) setOpen(false);
  }, [picks]);
  if (!eternal) return null;
  if (eternal.phase === "prep" || (open && picks > 0))
    return <LoadoutPanel eternal={eternal} onClose={() => setOpen(false)} />;
  if (picks <= 0) return null;
  return (
    <PixelButton
      data-eternal-resupply
      onClick={() => setOpen(true)}
      className="absolute bottom-40 right-3 px-3 py-2 text-xs"
    >
      Choose resupply gear ({resupplyPickCount(picks)})
    </PixelButton>
  );
}
