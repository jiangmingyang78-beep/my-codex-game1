import type Phaser from "phaser";
import { fireRadius } from "../sim/combat/light";
import type { DropId, Enemy, PastState } from "../sim/combat/types";
import { pastContent } from "../sim/combat/content";

/**
 * Placeholder shapes (cards 1.2-1.3): a different silhouette per
 * creature and per drop, so each tells apart by shape, not colour
 * alone. Cold blue-grey night; fire and embers are the only warm
 * colours, so loot stays desaturated except the charcoal's ember core.
 */
export const ENEMY_STYLE: Record<string, { color: number; shape: string }> = {
  frost_rat: { color: 0x9fb4c4, shape: "rat" },
  snow_weasel: { color: 0xdfe9f2, shape: "weasel" },
  ash_wolf: { color: 0x6b7c8c, shape: "wolf" },
  shadow_lynx: { color: 0x39465a, shape: "lynx" },
  frost_crow: { color: 0x222d3d, shape: "crow" },
  mill_spider: { color: 0x7a6a8c, shape: "spider" },
  ice_ram: { color: 0xb8d4e4, shape: "ram" },
  cinder_husk: { color: 0x4a3a34, shape: "husk" },
  mill_overseer: { color: 0x8c7a5a, shape: "overseer" },
  summit_pyre_warden: { color: 0x5a4a52, shape: "warden" },
};

export const DROP_STYLE: Record<DropId, { color: number; shape: string }> = {
  raw_meat: { color: 0xb8a0a8, shape: "meat" },
  berry: { color: 0x6a7fc4, shape: "berry" },
  pelt: { color: 0x8c8478, shape: "pelt" },
  feather: { color: 0xdfe9f2, shape: "feather" },
  fiber: { color: 0x8aa88c, shape: "fiber" },
  stone: { color: 0x9aa4ae, shape: "stone" },
  charcoal: { color: 0x2c2c30, shape: "charcoal" },
  wood: { color: 0x8a5a33, shape: "wood" },
};

function polygon(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  size: number,
  points: readonly (readonly [number, number])[],
): void {
  g.fillPoints(
    points.map(([px, py]) => ({ x: x + px * size, y: y + py * size })),
    true,
  );
}

function drawEnemy(g: Phaser.GameObjects.Graphics, enemy: Enemy): void {
  const style = ENEMY_STYLE[enemy.type] ?? { color: 0xffffff, shape: "rat" };
  const color = enemy.flash > 0 ? 0xffffff : style.color;
  const { x, y, size } = enemy;
  g.fillStyle(color, 1);
  g.lineStyle(2, 0x10151c, 1);
  switch (style.shape) {
    case "weasel":
      // Long body, pointed head.
      polygon(g, x, y, size, [[1.5, 0], [0.4, -0.55], [-1.2, -0.4], [-1.5, 0], [-1.2, 0.4], [0.4, 0.55]]);
      break;
    case "wolf":
      // Diamond body with two ear points.
      polygon(g, x, y, size, [[0, -1.3], [0.35, -0.7], [1, 0], [0, 1.1], [-1, 0], [-0.35, -0.7]]);
      break;
    case "lynx":
      // Low chevron, wider than it is tall.
      polygon(g, x, y, size, [[-1.4, -0.7], [0, -0.15], [1.4, -0.7], [0.9, 0.8], [0, 0.35], [-0.9, 0.8]]);
      break;
    case "crow":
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
    case "ram":
      // Square body with horn curls at the top corners.
      g.fillRect(x - size, y - size * 0.7, size * 2, size * 1.7);
      g.strokeRect(x - size, y - size * 0.7, size * 2, size * 1.7);
      g.lineStyle(3, color, 1);
      g.strokeCircle(x - size, y - size, size * 0.45);
      g.strokeCircle(x + size, y - size, size * 0.45);
      break;
    case "husk":
      g.fillCircle(x, y, size);
      g.fillStyle(0xffb347, 1);
      g.fillCircle(x, y, size * 0.4);
      break;
    case "overseer":
      polygon(g, x, y, size, [[0, -1], [0.87, -0.5], [0.87, 0.5], [0, 1], [-0.87, 0.5], [-0.87, -0.5]]);
      g.strokeCircle(x, y, size * 0.55);
      break;
    case "warden":
      polygon(g, x, y, size, [[0, -1.2], [0.95, -0.35], [0.6, 1], [-0.6, 1], [-0.95, -0.35]]);
      g.fillStyle(0xffb347, 1);
      g.fillTriangle(x, y - size * 0.55, x - size * 0.3, y + size * 0.3, x + size * 0.3, y + size * 0.3);
      break;
    default:
      // Rat: round body, tail line behind.
      g.lineStyle(2, color, 1);
      g.lineBetween(x - size * 0.7, y + size * 0.5, x - size * 1.7, y + size * 1.1);
      g.fillStyle(color, 1);
      g.fillCircle(x, y, size);
      g.lineStyle(2, 0x10151c, 1);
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

function drawDrop(g: Phaser.GameObjects.Graphics, kind: DropId, x: number, y: number): void {
  const style = DROP_STYLE[kind];
  g.fillStyle(style.color, 1);
  g.lineStyle(1, 0x10151c, 1);
  switch (style.shape) {
    case "meat":
      g.fillEllipse(x, y, 14, 9);
      g.strokeEllipse(x, y, 14, 9);
      break;
    case "berry":
      g.fillCircle(x - 3, y + 2, 3.5);
      g.fillCircle(x + 3, y + 2, 3.5);
      g.fillCircle(x, y - 3, 3.5);
      break;
    case "pelt":
      polygon(g, x, y, 6, [[-1, -0.7], [1, -0.7], [0.7, 0.2], [1, 1], [-1, 1], [-0.7, 0.2]]);
      break;
    case "feather":
      polygon(g, x, y, 6, [[0, -1.3], [0.55, -0.2], [0.2, 1.1], [-0.2, 1.1], [-0.55, -0.2]]);
      break;
    case "fiber":
      g.lineStyle(2, style.color, 1);
      g.lineBetween(x - 5, y - 5, x + 5, y + 5);
      g.lineBetween(x + 5, y - 5, x - 5, y + 5);
      g.lineBetween(x, y - 6, x, y + 6);
      break;
    case "stone":
      polygon(g, x, y, 6, [[0, -1], [0.95, -0.3], [0.6, 0.85], [-0.6, 0.85], [-0.95, -0.3]]);
      break;
    case "charcoal":
      g.fillRect(x - 5, y - 5, 10, 10);
      g.strokeRect(x - 5, y - 5, 10, 10);
      g.fillStyle(0xffb347, 1);
      g.fillCircle(x, y, 2);
      break;
    default:
      g.fillRect(x - 6, y - 3, 12, 6);
      g.lineStyle(1, 0x4a2f18, 1);
      g.strokeRect(x - 6, y - 3, 12, 6);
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
    } else drawDrop(g, gem.kind, gem.x, gem.y);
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
