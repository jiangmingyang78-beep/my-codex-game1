import { makeCanvas } from "./terrainSprites.js";

export function createMinimapFog(width, height) {
  let layer;
  let context;
  let previous;
  let revision;
  let leftAt;
  let topAt;

  return function paint(target, exploration, left, top) {
    if (!exploration) return;
    if (!layer) {
      layer = makeCanvas(width * 3, height * 3);
      context = layer.getContext("2d");
    }
    if (
      previous !== exploration ||
      revision !== exploration.revision ||
      left !== leftAt ||
      top !== topAt
    ) {
      previous = exploration;
      revision = exploration.revision;
      leftAt = left;
      topAt = top;
      context.clearRect(0, 0, layer.width, layer.height);
      context.fillStyle = "rgba(9,16,25,0.48)";
      for (let y = 0; y < height; y++) {
        let run = -1;
        for (let x = 0; x <= width; x++) {
          const hidden = x < width && !exploration.has(left + x, top + y);
          if (hidden && run < 0) run = x;
          if (!hidden && run >= 0) {
            context.fillRect(run * 3, y * 3, (x - run) * 3, 3);
            run = -1;
          }
        }
      }
    }
    target.drawImage(layer, 0, 0);
  };
}
