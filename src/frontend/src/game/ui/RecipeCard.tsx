import { useRef } from "react";
import { PixelButton } from "./PixelButton";
import { commands } from "./commands";
import type { RecipeRow } from "./store";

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
  if (!row.unlocked)
    return (
      <li className="pixel-panel-flat border-dashed p-3 text-muted-foreground">
        <h3>Locked · {row.name}</h3>
        <p className="text-xs">
          {row.hint} · Requires a Level {row.minCampLevel} campfire
        </p>
      </li>
    );
  const disabled = !canCraft(row);
  const note = row.blockedReason ?? row.shortfallText;
  return (
    <li className="pixel-panel-flat flex flex-col gap-2 p-3">
      <div className="flex items-start justify-between gap-2">
        <h3
          ref={heading}
          tabIndex={-1}
          className="font-pixel text-sm font-bold text-ember-glow"
        >
          {row.name}{" "}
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
      <ul className="flex flex-wrap gap-1.5">
        {row.materials.map((m) => (
          <li
            key={m.itemId}
            className={`border-2 px-1.5 py-0.5 text-xs tabular-nums ${
              m.have >= m.need
                ? "border-success/60 text-success"
                : "border-hp/70 text-hp"
            }`}
          >
            {m.name} {m.have}/{m.need}
          </li>
        ))}
      </ul>
      <div className="mt-auto flex items-center justify-between gap-2">
        <p
          className={`text-xs ${row.blockedReason ? "text-warning" : "text-hp"}`}
        >
          {note ?? "All materials are available"}
        </p>
        <PixelButton
          disabled={disabled}
          onClick={() => {
            onView(row.id);
            commands.craft(row.id);
          }}
          preserveFocus
          className="shrink-0 px-3 py-1.5 [@media(pointer:coarse)]:min-h-11"
        >
          Craft
        </PixelButton>
      </div>
    </li>
  );
}
