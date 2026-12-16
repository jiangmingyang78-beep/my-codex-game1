import { parseForestSave } from "@/features/forestEdge/sim/save";
import { freshForest } from "@/features/forestEdge/sim/state";
import { position } from "@/features/forestEdge/sim/terrain";
import type { Form } from "@/timeline/types";

export function readFuture(raw: string) {
  const state = parseForestSave(JSON.parse(raw));
  if (!state) throw new Error("invalid expedition");
  return state;
}
export const futureAdapter = {
  create: () => JSON.stringify(freshForest()),
  inspect(raw: string, form: Form) {
    if (form.era !== "future" || form.kind !== "deer")
      throw new Error("invalid deer");
    const state = readFuture(raw);
    const { x, y } = position(state);
    return { x, y, hp: state.health };
  },
};
