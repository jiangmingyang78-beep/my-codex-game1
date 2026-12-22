import { SIZE, clamp } from "./config.js";

function ripple(rect, x, y, frame) {
  const r = 3 + frame;
  const h = Math.round(r / 2);
  const foam = frame === 3 ? "#7cb7c2" : "#b5e2de";
  for (const side of [-1, 1]) {
    rect(foam, x - 2, y + side * h, 5, 1);
    rect(foam, x + side * r, y - 1, 1, 3);
    rect("#729eac", x + side * (r - 1), y + side * (h - 1), 1, 1);
  }
}

// Select from the visible water pass, including the very first (stationary)
// frame. Cached terrain can omit cells. Never infer water from a missing slot.
export function createSurvivalDepth({ survivalHeatSources }, links) {
  let player;
  let grid;
  let fires;
  let trees;
  let drawTree;
  let nearest;
  let distance;
  let frame;

  function begin(state, visibleTrees, paintTree) {
    player = state.mode === "survival" && state.survival ? state.player : null;
    grid = player && state.elementGrid;
    fires = player && survivalHeatSources?.();
    trees = visibleTrees;
    drawTree = paintTree;
    nearest = null;
    distance = 32 ** 2;
    frame = state.reducedMotion ? 1 : Math.floor(state.tick * 4) & 3;
  }

  function observeWater(tile) {
    if (!player) return false;
    const { tx, ty, x, y, edge } = tile;
    if (grid?.surfaceAt(tx, ty, false) === "ice") return true;
    const d = (player.x - x - 8) ** 2 + (player.y - y - 8) ** 2;
    if (d < distance && (d <= 8 ** 2 || edge.open & ~edge.water)) {
      distance = d;
      nearest = tile;
    }
    return false;
  }

  function drawWater() {
    if (!player) return;
    const tx = Math.floor(player.x / SIZE);
    const ty = Math.floor(player.y / SIZE);
    const surface = grid?.surfaceAt(tx, ty, false);
    if (surface === "ice") return;
    if (surface === "water" || (nearest?.tx === tx && nearest.ty === ty)) {
      ripple(links.rect, player.x, player.y + 3, frame);
    } else if (nearest) {
      const x = nearest.x + 8;
      const y = nearest.y + 8;
      ripple(
        links.rect,
        x + Math.sign(player.x - x),
        y + Math.sign(player.y - y),
        frame,
      );
    }
  }

  function grass(sprite, tuft, lean, bend) {
    if (!player) return sprite(tuft.color, lean);
    const x = tuft.x + 6;
    const y = tuft.y + 8;
    const dx = x - player.x;
    const dy = y - player.y - 3;
    const pressed = dx * dx + dy * dy < 100 || Math.abs(bend) > 1.5;
    let warm = false;
    if (fires) {
      for (const fire of fires) {
        if (
          (x - fire.x) ** 2 + (y - fire.y) ** 2 <
          Math.min(48, fire.radius) ** 2
        ) {
          warm = true;
          break;
        }
      }
    }
    if (!warm && grid?.size)
      warm = grid.at(Math.floor(x / SIZE), Math.floor(y / SIZE))?.burning;
    return sprite(
      tuft.color,
      pressed ? clamp(lean + Math.sign(dx), -3, 3) : lean,
      pressed,
      !!warm,
    );
  }

  function drawCanopy(actor) {
    if (!player) return;
    for (const { x, y, r, biomeId, tx, ty } of trees) {
      if (
        actor.y >= y + 12 ||
        actor.y < y - 20 ||
        Math.abs(actor.x - x - 8) > 26
      )
        continue;
      drawTree(x, y, r, biomeId, tx, ty, actor);
    }
  }

  return { begin, observeWater, drawWater, grass, drawCanopy };
}
