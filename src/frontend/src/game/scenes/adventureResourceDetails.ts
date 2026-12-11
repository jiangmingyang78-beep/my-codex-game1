import type { RunState, Systems } from "@/core/types";
import { resourceRegrowth } from "@/systems/world/dawn";
import type { WorldObject } from "@/systems/world/worldTypes";

export function resourceDetails(
  sys: Systems,
  object: WorldObject,
  change: RunState["changesByObjectId"][string] | undefined,
  name: (id: string) => string,
) {
  const rows = [
    ["Yield", String(object.yield ?? 1)],
    ["State", change?.gathered ? "Gathered" : "Ready to gather"],
  ];
  if (change?.gathered) {
    const regrowth = resourceRegrowth(sys, object, change.renewals);
    rows.push([
      "Regrowth",
      regrowth === "dawn"
        ? "Can regrow at dawn"
        : regrowth === "timed"
          ? "Can regrow over time"
          : "Does not regrow",
    ]);
  }
  return { title: name(object.itemId ?? ""), rows };
}
