import {
  RAID_DIRECTIONS,
  raidPlan,
} from "../systems/survival/nightForecast.ts";
import { point } from "./config.js";

export function createRaidMarker({ getState, ctx, approaches, inView }) {
  let markerPlan;

  return function drawRaidMarker() {
    const { survival, dailyClock } = getState();
    const { seed, raid } = survival;
    const { day } = dailyClock;
    if (
      survival.peacefulNight ||
      raid.day !== day ||
      (raid.stage !== "waiting" && raid.stage !== "active")
    )
      return;
    const marker = approaches().marker;
    if (!marker) return;
    const { x, y } = point(marker.x, marker.y);
    if (!inView(x, y)) return;
    if (!markerPlan || markerPlan.seed !== seed || markerPlan.day !== day) {
      const { direction, weakness } = raidPlan(seed, day);
      const { x: dx, y: dy } = RAID_DIRECTIONS[direction];
      markerPlan = {
        seed,
        day,
        angle: Math.atan2(-dy, -dx),
        color: weakness === "ice" ? "#9de7fb" : "#ffc07d",
      };
    }
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(markerPlan.angle);
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = markerPlan.color;
    ctx.beginPath();
    ctx.moveTo(-6, 0);
    ctx.lineTo(5, 0);
    ctx.moveTo(1, -4);
    ctx.lineTo(5, 0);
    ctx.lineTo(1, 4);
    ctx.stroke();
    ctx.restore();
  };
}
