import type { EternalHud } from "@/systems/eternal/eternalRuntime";
import { PixelButton } from "./PixelButton";
import { commands } from "./commands";

export function resupplyPickCount(picks: number): string {
  return `${picks} gear ${picks === 1 ? "pick" : "picks"}`;
}

export function QuotaLine({ eternal }: { eternal: EternalHud }) {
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
    <div className="space-y-1 text-xs text-frost">
      <p>
        Weapon {w.used}/{w.max} · Armor / light {g.used}/{g.max}
      </p>
      {w.used >= w.max && (
        <p className="text-frost">
          Choosing another weapon replaces your current one.
        </p>
      )}
      {g.used >= g.max && (
        <p className="text-warning">
          Armor and light slots are full. Deselect one to equip another.
        </p>
      )}
    </div>
  );
}
