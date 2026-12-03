import { EVT } from "@/core/events";
import type { RunSession, SessionOutput } from "../session/RunSession";
import { handleOutput } from "../session/outputHandler";
import type { GameSceneView } from "./GameSceneView";

export function presentSceneOutput(
  view: GameSceneView,
  session: RunSession,
  out: SessionOutput,
  hooks: {
    openCraft(): void;
    ended(): void;
    syncBoonOffer(): void;
    isResult(): boolean;
  },
  preHero?: { x: number; y: number },
): void {
  handleOutput(
    out,
    session,
    view.scenery,
    { ...hooks, hurt: () => undefined },
    view.juice,
  );
  if (
    out.events.some(
      (event) =>
        event.type === EVT.boonOffered || event.type === EVT.boonSelected,
    )
  )
    hooks.syncBoonOffer();
  view.processCombatEvents(out.events);
  if (!hooks.isResult()) view.iceImpacts.emit(out.events);
  const riposte = out.events.some(
    (event) => event.type === EVT.COMBAT_RIPOSTE_STRIKE,
  );
  for (const event of out.events) {
    if (event.type === EVT.swing && !riposte)
      view.combatMotion.triggerHeroSlash(session.state, session.sys);
    if (
      event.type === EVT.torchStance &&
      (event.payload.stance === "flare" || event.payload.stance === "dim") &&
      event.x !== null &&
      event.y !== null
    )
      view.torchStancePulse.start(event.payload.stance, event.x, event.y);
    if (event.type !== EVT.COMBAT_RIPOSTE_STRIKE) continue;
    const { dirX, dirY, rangePx } = event.payload;
    if (
      typeof dirX === "number" &&
      typeof dirY === "number" &&
      typeof rangePx === "number"
    ) {
      view.combatMotion.triggerCounterThrust(
        event.x ?? session.state.hero.x,
        event.y ?? session.state.hero.y,
        dirX,
        dirY,
        rangePx,
        view.entities.hero,
        preHero,
      );
    }
  }
}
