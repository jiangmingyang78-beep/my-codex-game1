import { ENVIRONMENT_PALETTE, MATERIAL_PALETTE, TORCH_PALETTE } from "../palette.mjs";
import { drawLegs } from "../rig.mjs";

const outline = ENVIRONMENT_PALETTE.outline;
const hood = ENVIRONMENT_PALETTE.midtone;
// The cloth shares the warm orange hue with the flame and is painted into Diffuse.
const cape = TORCH_PALETTE.flame;
const fold = MATERIAL_PALETTE.clothCrimson;
const handle = MATERIAL_PALETTE.woodLeather;

function drawShaft(layer, x, y, endX, endY) {
  const steps = Math.max(Math.abs(endY - y), Math.abs(endX - x));
  for (let i = 0; i <= steps; i++) {
    layer.set(x + ((endX - x) * i) / steps, y + ((endY - y) * i) / steps, handle);
  }
}

function drawFlame(fx, x, y, step) {
  const { darkFlame, flame, brightFlame, core } = TORCH_PALETTE;
  const lean = step % 2 === 0 ? -1 : 1;
  fx.hline(x - 1, y - 1, 3, darkFlame);
  fx.hline(x - 1, y - 2, 3, flame);
  fx.hline(x - 1, y - 3, 3, brightFlame);
  fx.set(x, y - 2, core);
  fx.set(x + lean, y - 4, flame);
  fx.set(x + lean, y - 5 - (step % 2), flame);
}

export function draw(layer, fx, pose) {
  if (pose.anim === "dead") {
    layer.rect(8, 25, 5, 2, outline);
    layer.rect(12, 23, 9, 4, fold);
    layer.hline(13, 23, 7, cape);
    layer.rect(20, 23, 4, 4, hood);
    drawShaft(layer, 15, 26, 25, 24);
    layer.rect(24, 23, 2, 2, hood);
    return;
  }

  const cx = 16 + pose.lean;
  const headY = 10 + pose.bob + pose.crouch;
  const hemY = Math.min(24, headY + 13);
  const trail = pose.anim === "dash" ? 3 : pose.step % 2;
  drawLegs(layer, cx, pose, 2, 4, outline);

  // Taper the cloak from the clasp to a windswept, stepped hem.
  layer.rect(cx - 4, headY + 5, 7, hemY - headY - 4, fold);
  layer.rect(cx - 4, headY + 5, 5, Math.min(6, hemY - headY - 4), cape);
  layer.hline(cx - 5 - trail, hemY - 2, 7 + trail, cape);
  layer.hline(cx - 6 - trail, hemY - 1, 7 + trail, cape);
  layer.hline(cx - 5 - trail, hemY, 6 + trail, fold);

  layer.hline(cx - 2, headY, 4, hood);
  layer.rect(cx - 3, headY + 1, 6, 4, hood);
  layer.rect(cx + 1, headY + 2, 2, 3, outline);
  layer.hline(cx - 3, headY + 5, 7, cape);

  const attacking = pose.anim === "attack";
  const sweep = attacking && (pose.step === 1 || pose.step === 2);
  const windup = attacking && pose.step === 0;
  const tipX = cx + (sweep ? 10 : windup ? -6 : 7);
  const tipY = headY + (sweep ? 7 : windup ? 2 : 3);
  const endX = cx + (sweep ? -3 : windup ? 4 : 5);
  const endY = Math.min(25, headY + 14);
  drawShaft(layer, tipX, tipY, endX, endY);
  layer.hline(tipX - 1, tipY, 3, hood);
  const gripX = Math.round((tipX + endX) / 2);
  const gripY = Math.round((tipY + endY) / 2);
  layer.hline(Math.min(cx + 2, gripX), gripY, Math.abs(gripX - cx - 2) + 1, cape);

  drawFlame(fx, tipX, tipY, pose.step);
}
