import type { ForestState } from "../sim/state";
import { drawGlasstailFairyShrimp } from "./glasstailFairyShrimp";
import { drawInkwakeLoon } from "./inkwakeLoon";
import { drawMicahelmWhirligig } from "./micahelmWhirligig";
import type { makeRect } from "./pixelArt";
import { drawReedneedleWaterScorpion } from "./reedneedleWaterScorpion";
import { drawSiltshieldWaterPenny } from "./siltshieldWaterPenny";

import { drawSlatefanCormorant } from "./slatefanCormorant";

export function drawShallowWaterLife(
  rect: ReturnType<typeof makeRect>,
  state: ForestState,
  tick: number,
) {
  drawMicahelmWhirligig(rect, state, tick);
  drawGlasstailFairyShrimp(rect, state, tick);
  drawSiltshieldWaterPenny(rect, state, tick);
  drawReedneedleWaterScorpion(rect, state, tick);
  drawSlatefanCormorant(rect, state, tick);
  drawInkwakeLoon(rect, state, tick);
}
