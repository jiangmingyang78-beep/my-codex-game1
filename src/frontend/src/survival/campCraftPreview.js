import { itemArt } from "./itemSprites.js";

const craftFrames = [
  [-7, 7, 0],
  [-4, 4, 0],
  [-1, 1, 1],
  [0, 0, 2],
  [0, 0, 3],
];
export const craftFrameCount = craftFrames.length;

export function createCampCraftPreview(craftContext, recipes) {
  return function drawCraftPreview(id, index) {
    const p = craftContext;
    p.clearRect(0, 0, 48, 28);
    p.fillStyle = "#27363e";
    p.fillRect(4, 21, 40, 3);
    p.fillStyle = "#6a5241";
    p.fillRect(8, 19, 32, 3);
    if (!id) {
      p.fillStyle = "#88725c";
      p.fillRect(17, 11, 14, 2);
      p.fillRect(23, 8, 2, 8);
      return;
    }
    if (index >= craftFrames.length) {
      p.drawImage(itemArt[id].image, 18, 5);
      p.fillStyle = "#f4cb84";
      p.fillRect(13, 10, 2, 1);
      p.fillRect(33, 8, 1, 2);
      return;
    }
    const [left, right, burst] = craftFrames[index];
    const recipe = recipes[id];
    const [[first, count], [second] = []] = Object.entries(recipe.cost);
    p.drawImage(
      itemArt[first].image,
      (second || count > 1 ? 16 : 18) + left,
      8 - (burst % 2),
    );
    if (second || count > 1) {
      p.drawImage(itemArt[second ?? first].image, 21 + right, 7 + (burst % 2));
    }
    if (recipe.camp) {
      p.fillStyle = "#52646a";
      p.fillRect(15, 17, 17, 2);
      p.fillRect(31, 15, 6, 1);
      p.fillStyle = "#de8c58";
      p.fillRect(21, 20, 7, 2);
      p.fillStyle = "#f8ca82";
      p.fillRect(24 - (index % 2), 19, 3, 2);
    } else {
      p.fillStyle = "#9f7955";
      p.fillRect(22 + left, 5 - burst, 7, 2);
      p.fillStyle = "#d5c1a3";
      p.fillRect(28 + left, 3 - burst, 3, 5);
    }
    if (burst) {
      p.fillStyle = burst === 2 ? "#ffe3a5" : "#b8926b";
      p.fillRect(14 - burst, 14 - burst * 2, 2, 1);
      p.fillRect(31 + burst, 12 - burst, 2, 1);
      p.fillRect(24, 14 - burst * 3, 1, 2);
    }
    p.fillStyle = "#daac68";
    p.fillRect(8, 25, Math.round((32 * (index + 1)) / craftFrames.length), 1);
  };
}
