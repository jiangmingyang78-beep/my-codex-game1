import { EternalTrait, HUD_ENTITY } from "@/core/ecs/hudTraits";
import { dataFiles } from "@/core/gameData";
import {
  ETERNAL,
  type EternalHud,
  type EternalOption,
} from "@/systems/eternal/eternalRuntime";
import { Shield } from "lucide-react";
import { memo, useEffect, useState } from "react";
import { getEquipmentIconUrl } from "../textures/equipmentIcons";
import { QuotaLine, resupplyPickCount } from "./EternalLoadoutQuota";
import { PixelButton } from "./PixelButton";
import { commands } from "./commands";
import { useLoadoutKeyboard } from "./useLoadoutKeyboard";
import { useTrait } from "./useTrait";

const startingSupplies = Object.entries(ETERNAL.startingSupplies)
  .map(([id, count]) => {
    const name =
      dataFiles.items.items.find((item) => item.id === id)?.name ?? id;
    return `${name} ×${count}`;
  })
  .join(", ");

const OptionCard = memo(
  function OptionCard({
    option,
    locked,
    showDescription,
  }: {
    option: EternalOption;
    locked: boolean;
    showDescription: boolean;
  }) {
    const descriptionId = `eternal-gear-${option.id}`;
    const url = getEquipmentIconUrl(option.id);
    const tone = option.selected
      ? "border-ember bg-ember/10 text-ember"
      : "border-border bg-muted text-foreground";
    return (
      <li>
        <button
          type="button"
          aria-pressed={option.selected}
          data-resupply-pick
          disabled={locked}
          aria-describedby={showDescription ? descriptionId : undefined}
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
            <span className="font-pixel block text-xs font-bold [overflow-wrap:anywhere]">
              {option.name}
            </span>
            {locked ? (
              <span className="block text-xs text-frost">Equipped</span>
            ) : (
              <span className="block text-xs text-muted-foreground">
                {option.kind === "weapon" ? "Weapon" : "Armor / light"}
              </span>
            )}
          </span>
        </button>
        {showDescription && (
          <p
            id={descriptionId}
            className="break-words px-1 py-1 text-xs text-muted-foreground"
          >
            {option.description}
          </p>
        )}
      </li>
    );
  },
  (a, b) =>
    a.locked === b.locked &&
    a.showDescription === b.showDescription &&
    a.option.id === b.option.id &&
    a.option.name === b.option.name &&
    a.option.description === b.option.description &&
    a.option.kind === b.option.kind &&
    a.option.selected === b.option.selected,
);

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

function LoadoutPanel({
  eternal,
  onClose,
}: {
  eternal: EternalHud;
  onClose: () => void;
}) {
  const [showDescriptions, setShowDescriptions] = useState(false);
  const prep = eternal.phase === "prep";
  const noWeaponSelected = prep && eternal.weaponQuota.used === 0;
  const keyboard = useLoadoutKeyboard(prep, onClose, eternal.pendingPicks);
  return (
    <section
      {...keyboard}
      aria-label="Eternal Mode loadout"
      aria-describedby={prep ? "eternal-prep-timer" : "resupply-combat-notice"}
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
      <PixelButton
        variant="ghost"
        preserveFocus
        aria-pressed={showDescriptions}
        aria-controls="eternal-gear-options"
        onClick={() => setShowDescriptions((visible) => !visible)}
        className="self-start px-2 py-1 text-xs [@media(pointer:coarse)]:min-h-11"
      >
        Gear descriptions
      </PixelButton>
      <ul id="eternal-gear-options" className="grid grid-cols-2 gap-2">
        {eternal.options.map((option) => (
          <OptionCard
            key={option.id}
            option={option}
            showDescription={showDescriptions}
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
          <span
            id="eternal-prep-timer"
            className="font-pixel text-xs tabular-nums text-warning"
          >
            Combat starts automatically in {eternal.prepRemainingSec}s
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
          data-resupply-close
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
  const eternal = useTrait(HUD_ENTITY, EternalTrait, "hud");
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
