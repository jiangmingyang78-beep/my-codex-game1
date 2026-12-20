import {
  chemistryVisual,
  inkGestureVisual,
  toVfxEvent,
} from "../core/vfxBridge";
import { PT } from "./particles.js";

const MAX_STEAM_PUFFS = 4;
const gestureSounds = { slash: "swing", seal: "seal", circle: "frost" };

function emitSteam(run, particle) {
  run.spawn(
    PT.puff,
    particle.x,
    particle.y,
    1,
    0,
    0,
    9,
    0.55,
    particle.payload.color ?? "#cadbd9",
    "#9caeaf",
    1,
    3,
    0,
    1,
  );
}

/** Deduplicate chemistry sounds and cap steam independently for each batch. */
export function createElementPresenter(run) {
  return function presentElements(events) {
    let steam = 0;
    const playing = new Set();
    for (const event of events) {
      run.elementMarks.apply(event);
      const gesture = inkGestureVisual(event);
      if (gesture) {
        run.inkGestureMark = { gesture, begin: run.clock };
        run.sound(gestureSounds[gesture.gesture]);
      }

      const chemical = chemistryVisual(event);
      if (chemical && !playing.has(chemical.sound)) {
        playing.add(chemical.sound);
        run.sound(chemical.sound);
      }

      if (
        event.type === "element.steam" ||
        event.type === "element.cue.steam_burst"
      ) {
        if (steam >= MAX_STEAM_PUFFS) continue;
        const particle = toVfxEvent(event);
        if (particle) {
          emitSteam(run, particle);
          steam++;
        }
      } else if (chemical) {
        const output = toVfxEvent(event);
        run.sparks(
          event.x,
          event.y,
          chemical.color,
          5,
          "magic",
          output?.payload.dx ?? 0,
          output?.payload.dy ?? 0,
        );
      }
    }
  };
}
