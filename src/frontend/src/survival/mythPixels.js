import {
  mythFacilityFrame,
  mythItemFrame,
  mythWeatherFrame,
} from "../render/textures/mythSpriteBakery";
import { wardCoverage } from "../systems/myth/mythAutomation.ts";
import { SIZE } from "./config.js";
import { folkloreLanternSites } from "./folkloreRuntime.js";

export const mythFrameIndex = (tick, reducedMotion) =>
  reducedMotion ? 0 : Math.floor(tick * 4) % 4;

export function drawMythFacility(ctx, kind, id, at, state) {
  const { survival, dailyClock, tick, reducedMotion } = state;
  let active;
  if (kind === "agni_altar") {
    active = survival.facilityStates[id]?.job === "working";
  } else if (kind === "baoli_stepwell") {
    active = true;
  } else if (
    kind === "kamakura_dome" ||
    kind === "torii_ward" ||
    kind === "taiping_vat"
  ) {
    at.mythKey ??= `${Math.floor(at.x / SIZE)},${Math.floor(at.y / SIZE)}`;
    const room = survival.myth.facilitiesByTile?.[at.mythKey];
    active =
      kind === "kamakura_dome"
        ? room?.embersUntilAgeSec > survival.age
        : kind === "torii_ward"
          ? room?.wardExpiresDay > dailyClock.day
          : room?.water > 0;
  } else return false;
  const frame = mythFrameIndex(tick, reducedMotion);
  const art = mythFacilityFrame(kind, active, frame);
  ctx.drawImage(
    art.image,
    Math.round(at.x) - art.anchorX,
    Math.round(at.y) - art.anchorY,
  );
  return true;
}

const wardDash = [3, 5];

export function drawMythScenery(ctx, state, inView) {
  const { survival, dailyClock, dayTime, reducedMotion, tick } = state;
  const { corridors } = wardCoverage(survival.myth, dailyClock.day);
  if (corridors.length) {
    ctx.save();
    ctx.strokeStyle = "#fff0b46b";
    ctx.lineWidth = 1;
    ctx.setLineDash(wardDash);
    ctx.beginPath();
    for (const { a, b } of corridors) {
      const ax = (a.x + 0.5) * SIZE;
      const ay = (a.y + 0.5) * SIZE;
      const bx = (b.x + 0.5) * SIZE;
      const by = (b.y + 0.5) * SIZE;
      if (!inView(ax, ay, 8 * SIZE) && !inView(bx, by, 8 * SIZE)) continue;
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
    }
    ctx.stroke();
    ctx.restore();
  }
  for (const light of folkloreLanternSites(survival, dailyClock, dayTime)) {
    if (!inView(light.x, light.y)) continue;
    const drift = reducedMotion
      ? 0
      : Math.round(Math.sin(tick * 3 + light.x) * 2);
    const { image } = mythItemFrame("kitsunebi_lantern");
    ctx.drawImage(image, light.x - 8, light.y - 13 + drift);
  }
}

export function drawMythWeather(ctx, mods, tick, reducedMotion) {
  const id = mods.folkloreSprite;
  if (!id) return;
  const fog = id === "vadavagni_mist" || id === "hyakki_mist";
  if (fog && mods.fogAlpha <= 0) return;
  const frame = mythWeatherFrame(id, mythFrameIndex(tick, reducedMotion));
  const { width, height } = ctx.canvas;
  const count = reducedMotion ? 7 : 16;
  const time = reducedMotion ? 0 : Math.floor(tick * (fog ? 4 : 23));
  ctx.save();
  ctx.globalAlpha = fog ? mods.fogAlpha * 0.68 : 0.31;
  for (let i = 0; i < count; i++) {
    const x = (i * 83 + (fog ? time : 0)) % width;
    const y = (i * 59 + (fog ? 0 : time)) % height;
    ctx.drawImage(frame.image, x - 16, y - 16);
  }
  ctx.restore();
}
