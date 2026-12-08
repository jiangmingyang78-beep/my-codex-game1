import { isDevGodMode } from "@/core/devFlags";
import type { Command } from "@/core/types";
import type { RunSession, SessionOutput } from "../session/RunSession";
import type { DevCommands } from "../ui/commands";

export function createDevCommands(
  session: RunSession,
  presentOut: (out: SessionOutput) => void,
  refreshView: () => void,
): DevCommands {
  const { state, sys } = session;
  const apply = (cmd: Command) => {
    const { ok, events } = session.debugCommand(cmd);
    if (events.length)
      presentOut({
        events,
        unlockedNotes: [],
        unlockedHeroes: [],
        unlockedCrossMode: [],
        autosaved: false,
      });
    refreshView();
    return ok;
  };
  return {
    tape: session.tape,
    listEnemies: () =>
      [...sys.data.enemies.values()].map((e) => ({ id: e.id, name: e.name })),
    isGodMode: () => isDevGodMode(state),
    grantAllGear: () => apply({ type: "debug", id: "grantAllGear" }),
    restoreAndReset: () => apply({ type: "debug", id: "restoreAndReset" }),
    simulateHit: () => apply({ type: "debug", id: "simulateHit" }),
    togglePhase: () => apply({ type: "debug", id: "togglePhase" }),
    toggleGodMode: () => apply({ type: "debug", id: "toggleGodMode" }),
    spawnEnemy: (id) => apply({ type: "debugSpawn", id }),
    clearEnemies: () => apply({ type: "debug", id: "clearEnemies" }),
  };
}
