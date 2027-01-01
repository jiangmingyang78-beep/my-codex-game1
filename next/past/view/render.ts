import type Phaser from "phaser";
import { fireRadius } from "../sim/combat/light";
import type { Enemy, PastState } from "../sim/combat/types";
import { pastContent } from "../sim/combat/content";

/**
 * Placeholder shapes (card 1.2): a different silhouette per enemy, so
 * creatures tell apart by shape, not colour alone. Cold blue-grey
 * night; fire and embers are the only warm colours.
 */
const ENEMY_STYLE: Record<string, { color: number; shape: string }> = {
  frost_rat: { color: 0x9fb4c4, shape: "circle" },
  snow_weasel: { color: 0xdfe9f2, shape: "triangle" },
  ash_wolf: { color: 0x6b7c8c, shape: "diamond" },
  shadow_lynx: { color: 0x39465a, shape: "diamond" },
  frost_crow: { color: 0x222d3d, shape: "wings" },
  mill_spider: { color: 0x7a6a8c, shape: "spider" },
  ice_ram: { color: 0xb8d4e4, shape: "square" },
  cinder_husk: { color: 0xd96c2c, shape: "husk" },
  mill_overseer: { color: 0x8c7a5a, shape: "boss" },
  summit_pyre_warden: { color: 0xc2541e, shape: "boss" },
};

function drawEnemy(g: Phaser.GameObjects.Graphics, enemy: Enemy): void {
  const style = ENEMY_STYLE[enemy.type] ?? { color: 0xffffff, shape: "circle" };
  const color = enemy.flash > 0 ? 0xffffff : style.color;
  const { x, y, size } = enemy;
  g.fillStyle(color, 1);
  g.lineStyle(2, 0x10151c, 1);
  switch (style.shape) {
    case "triangle":
      g.fillTriangle(x, y - size, x - size, y + size, x + size, y + size);
      g.strokeTriangle(x, y - size, x - size, y + size, x + size, y + size);
      break;
    case "diamond":
      g.fillPoints(
        [
          { x, y: y - size },
          { x: x + size, y },
          { x, y: y + size },
          { x: x - size, y },
        ],
        true,
      );
      break;
    case "wings":
      g.fillTriangle(x - size * 1.6, y - size * 0.6, x, y + size * 0.4, x, y - size * 0.2);
      g.fillTriangle(x + size * 1.6, y - size * 0.6, x, y + size * 0.4, x, y - size * 0.2);
      g.fillCircle(x, y, size * 0.55);
      break;
    case "spider":
      g.lineStyle(2, color, 1);
      for (const side of [-1, 1])
        for (let i = 0; i < 3; i++)
          g.lineBetween(x, y, x + side * size * 1.5, y + (i - 1) * size);
      g.fillCircle(x, y, size * 0.8);
      break;
    case "square":
      g.fillRect(x - size, y - size, size * 2, size * 2);
      g.strokeRect(x - size, y - size, size * 2, size * 2);
      break;
    case "husk":
      g.fillCircle(x, y, size);
      g.fillStyle(0xffb347, 1);
      g.fillCircle(x, y, size * 0.4);
      break;
    case "boss":
      g.fillPoints(
        [
          { x, y: y - size },
          { x: x + size, y: y - size * 0.3 },
          { x: x + size * 0.7, y: y + size },
          { x: x - size * 0.7, y: y + size },
          { x: x - size, y: y - size * 0.3 },
        ],
        true,
      );
      g.strokeCircle(x, y, size);
      break;
    default:
      g.fillCircle(x, y, size);
      g.strokeCircle(x, y, size);
  }
  if (enemy.boss) {
    const width = size * 2;
    g.fillStyle(0x10151c, 0.8);
    g.fillRect(x - size, y - size - 12, width, 5);
    g.fillStyle(0xffb347, 1);
    g.fillRect(x - size, y - size - 12, width * Math.max(0, enemy.hp / enemy.maxHp), 5);
  }
}

/** Draws everything that moves: fires, gems, shots, enemies, hero. */
export function drawDynamic(g: Phaser.GameObjects.Graphics, state: PastState): void {
  g.clear();
  const light = pastContent.light;
  for (const fire of state.fires) {
    if (fire.fuel <= 0) continue;
    const radius = fireRadius(light, fire);
    g.fillStyle(0xff9a3c, 0.07);
    g.fillCircle(fire.x, fire.y, radius);
    g.lineStyle(2, 0xffb347, 0.35);
    g.strokeCircle(fire.x, fire.y, radius);
  }
  for (const mark of state.telegraphs) {
    g.lineStyle(2, 0xe4572e, 0.8);
    g.strokeCircle(mark.x, mark.y, mark.radius);
    g.fillStyle(0xe4572e, 0.15);
    g.fillCircle(mark.x, mark.y, mark.radius);
  }
  for (const gem of state.gems) {
    if (gem.kind === "xp") {
      g.fillStyle(0x7fd8e8, 1);
      g.fillPoints(
        [
          { x: gem.x, y: gem.y - 5 },
          { x: gem.x + 4, y: gem.y },
          { x: gem.x, y: gem.y + 5 },
          { x: gem.x - 4, y: gem.y },
        ],
        true,
      );
    } else if (gem.kind === "wood") {
      g.fillStyle(0x8a5a33, 1);
      g.fillRect(gem.x - 6, gem.y - 3, 12, 6);
      g.lineStyle(1, 0x4a2f18, 1);
      g.strokeRect(gem.x - 6, gem.y - 3, 12, 6);
    } else {
      g.fillStyle(0x7fc46a, 1);
      g.fillRect(gem.x - 2, gem.y - 6, 4, 12);
      g.fillRect(gem.x - 6, gem.y - 2, 12, 4);
    }
  }
  for (const shot of state.shots) {
    if (shot.kind === "enemy") {
      g.fillStyle(0xc46ae8, 1);
      g.fillCircle(shot.x, shot.y, shot.radius);
    } else if (shot.kind === "slash") {
      g.lineStyle(4, 0xf4f1e8, 0.85);
      g.beginPath();
      g.arc(shot.x, shot.y, Math.max(8, shot.a), shot.angle - 0.7, shot.angle + 0.7);
      g.strokePath();
    } else if (shot.kind === "aura" || shot.kind === "fire" || shot.kind === "boom") {
      g.fillStyle(shot.kind === "aura" ? 0x7fd8e8 : 0xff9a3c, 0.18);
      g.fillCircle(shot.x, shot.y, shot.radius);
      g.lineStyle(2, shot.kind === "aura" ? 0x7fd8e8 : 0xffb347, 0.5);
      g.strokeCircle(shot.x, shot.y, shot.radius);
    } else if (shot.kind === "shield") {
      g.fillStyle(0xbfe6f2, 0.9);
      g.fillCircle(shot.x, shot.y, 9);
      g.lineStyle(2, 0x274b5c, 1);
      g.strokeCircle(shot.x, shot.y, 9);
    } else {
      g.fillStyle(0xf4f1e8, 1);
      g.fillCircle(shot.x, shot.y, Math.max(3, shot.radius * 0.6));
    }
  }
  for (const enemy of state.enemies) if (!enemy.dead) drawEnemy(g, enemy);
  const { hero } = state;
  if (state.status !== "dead") {
    g.fillStyle(0xf2c14e, 1);
    g.fillCircle(hero.x, hero.y, 8);
    g.lineStyle(2, 0x14181d, 1);
    g.strokeCircle(hero.x, hero.y, 8);
    g.lineBetween(hero.x, hero.y, hero.x + hero.dirX * 14, hero.y + hero.dirY * 14);
  }
}
