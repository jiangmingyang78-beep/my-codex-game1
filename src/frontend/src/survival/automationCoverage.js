import { SIZE } from "./config.js";

const palette = ["#62aacf", "#ca89de", "#e5a365", "#80b6e5", "#cfc16b"];
const directions = [
  [0, -1],
  [0, 1],
  [-1, 0],
  [1, 0],
];
const colorFor = ({ x, y }) =>
  palette[((Math.imul(x, 31) + y) >>> 0) % palette.length];

export function paintAutomationCoverage(
  ctx,
  topology,
  states,
  left,
  top,
  width,
  height,
) {
  ctx.clearRect(0, 0, width * SIZE, height * SIZE);
  for (let y = top; y < top + height; y++) {
    for (let x = left; x < left + width; x++) {
      const group = topology.at(x, y);
      if (!group) continue;
      const color = colorFor(group.cells[0]);
      const dx = (x - left) * SIZE;
      const dy = (y - top) * SIZE;
      ctx.globalAlpha = 0.28;
      ctx.fillStyle = color;
      ctx.fillRect(dx, dy, SIZE, SIZE);
      ctx.globalAlpha = 0.92;
      for (const [ox, oy] of directions) {
        if (topology.at(x + ox, y + oy) === group) continue;
        ctx.fillRect(
          dx + (ox > 0 ? SIZE - 1 : 0),
          dy + (oy > 0 ? SIZE - 1 : 0),
          ox ? 1 : SIZE,
          oy ? 1 : SIZE,
        );
      }
    }
  }
  // Draw status markers after the boundary fill. Only registered machines are considered.
  for (const group of topology.processingGroups()) {
    for (const { x, y, id } of group.machines) {
      if (x < left || x >= left + width || y < top || y >= top + height)
        continue;
      const machine = states[id];
      const dx = (x - left) * SIZE;
      const dy = (y - top) * SIZE;
      ctx.fillStyle = "#17232e";
      ctx.fillRect(dx + 3, dy + 3, 10, 10);
      ctx.fillStyle =
        machine.job === "ready"
          ? "#ffbc56"
          : machine.job === "working"
            ? "#a9f68c"
            : "#afb9c7";
      ctx.fillRect(dx + 5, dy + 5, 6, 6);
    }
  }
  ctx.globalAlpha = 1;
}
