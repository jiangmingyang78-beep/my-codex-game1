import { type LiveWorld, liveWorld } from "@/adapters/liveWorld";
import { cellarId, discovery, hasBlueprint } from "@/adapters/pastAnchor";
import { encodeRun } from "@/core/runArchive";
import type { GameEvent } from "@/core/types";
import type Phaser from "phaser";
import { RENDER_DEPTH } from "../renderDepth";
import type { RunSession } from "../session/RunSession";
import { toast } from "../ui/toastBridge";
import { pastText as t } from "./pastAnchorText";

export function pastAnchorView(scene: Phaser.Scene, session: RunSession) {
  const { state, sys } = session;
  const cellar = sys.world.objects.get(cellarId);
  if (!cellar || liveWorld?.form.era !== "past" || session.eternal) return;
  const world: LiveWorld = liveWorld;
  const tools = world.mechanisms?.mechanismView(scene, session, world);
  const hint = document.createElement("span");
  hint.dataset.pastAnchor = "";
  const mark = scene.add
    .graphics()
    .setPosition(cellar.x, cellar.y - 18)
    .setDepth(RENDER_DEPTH.bossPointer);
  // Parchment with an indigo sluice diagram, replaced by a carved check.
  mark.fillStyle(0x282739).fillRect(-7, -6, 14, 12);
  mark.fillStyle(0xffdfa6).fillRect(-6, -5, 12, 10);
  mark.fillStyle(0xc18a56).fillRect(-6, -5, 2, 10).fillRect(4, -5, 2, 10);
  mark
    .fillStyle(0x346075)
    .fillRect(-3, -3, 2, 4)
    .fillRect(-1, 0, 4, 2)
    .fillRect(1, 1, 2, 2);
  let pending = false;
  let collected = false;
  function update(target?: string) {
    tools?.update();
    if (world.frozen || collected || !world.current) return;
    if (!hint.isConnected)
      document.querySelector("[data-world-menu]")?.prepend(hint);
    if (hasBlueprint(world.current.events)) {
      collected = true;
      mark.clear().fillStyle(0x183231).fillRect(-6, -5, 12, 10);
      mark
        .fillStyle(0x8fe4c4)
        .fillRect(-4, 0, 2, 2)
        .fillRect(-2, 2, 2, 2)
        .fillRect(0, 0, 2, 2)
        .fillRect(2, -2, 2, 2);
      hint.textContent = t.held;
      return;
    }
    const dx = Math.round((cellar!.x - state.hero.x) / sys.world.tileSize);
    const dy = Math.round((cellar!.y - state.hero.y) / sys.world.tileSize);
    const vertical = dy ? (dy < 0 ? "↑" : "↓") + Math.abs(dy) : "";
    const horizontal = dx ? (dx < 0 ? "←" : "→") + Math.abs(dx) : "";
    const label = pending
      ? t.saving
      : target === cellarId
        ? `E · ${t.inspect}`
        : `${t.guide}  ${vertical} ${horizontal}`;
    if (hint.textContent !== label) hint.textContent = label;
  }
  async function present(events: readonly GameEvent[]) {
    if (
      pending ||
      world.frozen ||
      collected ||
      !world.current ||
      !events.length
    )
      return;
    const command = discovery(
      world.worldId,
      world.presentDay,
      world.current.events,
      events,
      state,
      sys,
    );
    if (!command) return;
    pending = true;
    try {
      if (await world.save(encodeRun(state, Date.now(), true), [command])) {
        update();
        toast.gain(t.saved, command.commandId);
      }
    } catch (error) {
      world.fail(error);
    } finally {
      pending = false;
    }
  }
  return {
    update,
    present,
    destroy() {
      tools?.destroy();
      hint.remove();
      mark.destroy();
    },
  };
}
