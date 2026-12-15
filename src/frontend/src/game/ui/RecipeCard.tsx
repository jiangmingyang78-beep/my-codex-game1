import { itemName, loadGameData } from "@/core/gameData";
import { memo, useId, useRef, useState } from "react";
import { PixelButton } from "./PixelButton";
import { commands } from "./commands";
import type { RecipeRow } from "./store";

const CraftIngredients = memo(
  function CraftIngredients({
    materials,
  }: { materials: RecipeRow["materials"] }) {
    return (
      <ul className="flex flex-wrap gap-1.5" aria-label="Ingredients">
        {materials.map((material) => {
          const missing = Math.max(0, material.need - material.have);
          return (
            <li
              key={material.itemId}
              data-lookup-item={material.itemId}
              className={`craft-slot text-xs ${missing ? "craft-slot-missing" : ""}`}
            >
              {material.name} {material.have}/{material.need}
              {missing > 0 && (
                <b aria-label={`${missing} missing`}>−{missing}</b>
              )}
            </li>
          );
        })}
      </ul>
    );
  },
  (before, after) => {
    if (before.materials.length !== after.materials.length) return false;
    for (let i = 0; i < before.materials.length; i++) {
      const a = before.materials[i];
      const b = after.materials[i];
      if (
        a.itemId !== b.itemId ||
        a.name !== b.name ||
        a.have !== b.have ||
        a.need !== b.need
      )
        return false;
    }
    return true;
  },
);

export function canCraft(row: RecipeRow): boolean {
  return (
    row.unlocked && row.blockedReason === null && row.shortfallText === null
  );
}

export function RecipeCard({
  row,
  onView,
}: { row: RecipeRow; onView: (id: string) => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  const availabilityId = useId();
  const recipeTitleId = `${availabilityId}-recipe`;
  const [showSlots, setShowSlots] = useState(false);
  const lookup = row.outputItemId && (
    <button
      type="button"
      className="touch-transparency text-xs text-frost underline"
      aria-label={`Item details: ${itemName(loadGameData(), row.outputItemId)}`}
      data-lookup-trigger
      data-lookup-item={row.outputItemId}
    >
      Item details
    </button>
  );
  if (!row.unlocked)
    return (
      <li className="pixel-panel-flat border-dashed p-3 text-muted-foreground">
        <h3 data-lookup-item={row.outputItemId ?? undefined}>
          Locked · {row.name}
        </h3>
        <button
          type="button"
          className="text-xs text-frost underline"
          aria-expanded={showSlots}
          onClick={() => setShowSlots(!showSlots)}
        >
          Ingredients
        </button>
        {lookup}
        {showSlots && <CraftIngredients materials={row.materials} />}
        {row.hint && <p className="text-xs">To unlock: {row.hint}.</p>}
        <p className="text-xs">
          Minimum campfire level to craft: {row.minCampLevel}.
        </p>
      </li>
    );
  const disabled = !canCraft(row);
  const craftDescription = disabled
    ? `${recipeTitleId} ${availabilityId}`
    : recipeTitleId;
  const note = row.blockedReason ?? row.shortfallText;
  const batchOutput = row.batchOutputCount ?? 0;
  return (
    <li className="pixel-panel-flat flex flex-col gap-2 p-3">
      <div className="flex items-start justify-between gap-2">
        <h3
          ref={heading}
          tabIndex={-1}
          className="font-pixel text-sm font-bold text-ember-glow"
        >
          <button
            type="button"
            id={recipeTitleId}
            title={
              disabled ? undefined : "Click to craft · Shift-click for a batch"
            }
            aria-describedby={disabled ? availabilityId : undefined}
            aria-disabled={disabled}
            data-lookup-item={row.outputItemId ?? undefined}
            onClick={(event) => {
              if (canCraft(row)) {
                onView(row.id);
                commands.craft(row.id, event.shiftKey);
              }
            }}
          >
            {row.name}
          </button>{" "}
          {row.unread && (
            <button
              type="button"
              aria-label={`View new recipe: ${row.name}`}
              className="border border-ember px-1 text-xs text-ember [@media(pointer:coarse)]:min-h-11"
              onClick={() => {
                heading.current?.focus({ preventScroll: true });
                onView(row.id);
              }}
            >
              New · View
            </button>
          )}
        </h3>
        <span className="font-pixel shrink-0 text-xs text-frost">
          Campfire Lv. {row.minCampLevel}
        </span>
      </div>
      <p className="text-xs text-muted-foreground">{row.description}</p>
      {row.levelChange && (
        <p className="font-pixel text-xs text-accent">{row.levelChange}</p>
      )}
      <CraftIngredients materials={row.materials} />
      {lookup}
      <div className="mt-auto flex flex-wrap items-center justify-between gap-2">
        <p
          id={availabilityId}
          className={`text-xs ${row.blockedReason ? "text-warning" : "text-hp"}`}
        >
          {note ?? "All materials are available"}
          {batchOutput > 1 && (
            <span className="block text-frost [@media(any-pointer:coarse)]:hidden">
              Batch ×{batchOutput} (Shift-click)
            </span>
          )}
        </p>
        <PixelButton
          disabled={disabled}
          aria-describedby={craftDescription}
          onClick={(event) => {
            onView(row.id);
            commands.craft(row.id, event.shiftKey);
          }}
          preserveFocus
          className="shrink-0 px-3 py-1.5 [@media(pointer:coarse)]:min-h-11"
        >
          Craft
        </PixelButton>
        {row.outputItemId && (
          <PixelButton
            disabled={disabled}
            aria-describedby={craftDescription}
            onClick={() => {
              onView(row.id);
              commands.craft(row.id, true);
            }}
            preserveFocus
            className="touch-transparency shrink-0 px-3 py-1.5"
          >
            Craft batch{batchOutput ? ` ×${batchOutput}` : ""}
          </PixelButton>
        )}
      </div>
    </li>
  );
}
