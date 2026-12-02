import type { HudModel, MetaState, RunState, Systems } from "@/core";
import {
  initEternalRun,
  stepEternalDirector,
} from "@/systems/eternal/eternalDirector";
import { buildEternalHud } from "@/systems/eternal/eternalHud";
import { recordEternalBest } from "@/systems/eternal/eternalMeta";
import { getEternalRuntime } from "@/systems/eternal/eternalRuntime";
import { createEternalSystems } from "@/systems/eternal/eternalWorld";

export const eternalModeAdapter = {
  isEternal: true,
  prepare() {
    const base = createEternalSystems();
    return { base, config: { systems: base } };
  },
  initialize: initEternalRun,
  afterStep: stepEternalDirector,
  patchHud(hud: HudModel, state: RunState, sys: Systems) {
    const eternal = buildEternalHud(state, sys);
    return eternal ? { ...hud, eternal } : hud;
  },
  recordResult(meta: MetaState, state: RunState) {
    const runtime = getEternalRuntime(state);
    if (!runtime) return;
    return recordEternalBest(meta, runtime.combatElapsedSec, runtime.kills);
  },
};
