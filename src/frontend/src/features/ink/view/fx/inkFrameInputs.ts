import type { InkWorldState } from "../../sim/inkPolarity";
import type { InkPostFxInputs } from "../lighting/inkPostFxInputs";

export function writeInkFrameInputs(
  u: InkPostFxInputs,
  ink: InkWorldState,
  radius: number,
  brushing: boolean,
  timeSec: number,
  letterbox: number,
): void {
  u.sealX = ink.seal?.x ?? 0;
  u.sealY = ink.seal?.y ?? 0;
  u.sealRadius = radius;
  u.brushDryness =
    ink.stage < 4 && ink.prevStage < 4 ? 0 : brushing ? 1 : u.heroSpeed;
  u.timeSec = timeSec;
  u.letterbox = letterbox;
  u.lineBoil = ink.stage >= 3 ? (ink.stage === 4 ? 1 : 0.45) : 0;
}
