import type { EnemyDef } from "@/core/dataTypes";
import { getEnemy } from "@/core/gameData";
import type { EnemyState, RunState, Systems } from "@/core/types";
import { nearestInteractable } from "@/systems/world/interact";
import type { ObjectKind, WorldObject } from "@/systems/world/worldTypes";
import type Phaser from "phaser";
import { getToastBounds } from "../ui/toastBridge";
import { COMBAT_FEEL_PRESETS } from "./combatFeelPresets";

function isBossEnemy(def: EnemyDef, enemy: EnemyState): boolean {
  return (
    def.seedType === "warden_phase" ||
    def.attack.type === "alternating" ||
    enemy.wardenPhase !== undefined
  );
}

export class CombatHudMarkers {
  private readonly interactG: Phaser.GameObjects.Graphics;
  private interactX = 0;
  private interactY = 0;
  private interactHalf = 0;
  private interactColor = 0;
  private readonly pointerG: Phaser.GameObjects.Graphics;

  private hasPointers = false;

  constructor(private readonly scene: Phaser.Scene) {
    const { qol } = COMBAT_FEEL_PRESETS;
    this.interactG = scene.add.graphics().setDepth(qol.interactDepth);
    this.pointerG = scene.add
      .graphics()
      .setScrollFactor(0)
      .setDepth(qol.bossPointerDepth)
      .clear();
  }

  sync(state: RunState, sys: Systems, timeSec: number): WorldObject | null {
    const target = nearestInteractable(state, sys);
    this.syncInteractMarker(target, sys.data.tileSize, timeSec);
    this.syncBossPointers(state, sys);
    return target;
  }

  private syncInteractMarker(
    target: WorldObject | null,
    tileSize: number,
    timeSec: number,
  ): void {
    const g = this.interactG;
    if (!target) {
      if (this.interactHalf !== 0) g.clear();
      this.interactHalf = 0;
      return;
    }
    const { qol } = COMBAT_FEEL_PRESETS;
    const breath = 1 + Math.round((Math.sin(timeSec * 4) + 1) / 2);
    const half = Math.round(tileSize / 2) + 3 + breath;
    const arm = 6;
    const cx = Math.round(target.x);
    const cy = Math.round(target.y);
    const color =
      qol.interactColors[target.kind as ObjectKind] ?? qol.interactDefaultColor;
    if (
      cx === this.interactX &&
      cy === this.interactY &&
      half === this.interactHalf &&
      color === this.interactColor
    )
      return;
    this.interactX = cx;
    this.interactY = cy;
    this.interactHalf = half;
    this.interactColor = color;
    g.clear();
    g.lineStyle(2, color, 1);
    g.lineBetween(cx - half, cy - half, cx - half + arm, cy - half);
    g.lineBetween(cx - half, cy - half, cx - half, cy - half + arm);
    g.lineBetween(cx + half - arm, cy - half, cx + half, cy - half);
    g.lineBetween(cx + half, cy - half, cx + half, cy - half + arm);
    g.lineBetween(cx - half, cy + half, cx - half + arm, cy + half);
    g.lineBetween(cx - half, cy + half - arm, cx - half, cy + half);
    g.lineBetween(cx + half - arm, cy + half, cx + half, cy + half);
    g.lineBetween(cx + half, cy + half - arm, cx + half, cy + half);
  }

  private syncBossPointers(state: RunState, sys: Systems): void {
    const cam = this.scene.cameras.main;
    if (this.hasPointers) {
      this.pointerG.clear();
      this.hasPointers = false;
    }
    if (!cam) return;
    const { qol } = COMBAT_FEEL_PRESETS;
    const view = cam.worldView;
    const z = Math.max(1e-4, cam.zoom);
    const margin = qol.bossPointerMarginPx;
    const centerX = cam.width / 2;
    const centerY = cam.height / 2;
    let hudRects: DOMRect[] | undefined;
    let placed: { x: number; y: number }[] | undefined;

    for (const id in state.enemiesById) {
      if (!Object.hasOwn(state.enemiesById, id)) continue;
      const enemy = state.enemiesById[id];
      if (enemy.hp <= 0 || view.contains(enemy.x, enemy.y)) continue;
      const def = getEnemy(sys.data, enemy.enemyId);
      if (!def || !isBossEnemy(def, enemy)) continue;

      const dx = enemy.x - view.centerX;
      const dy = enemy.y - view.centerY;
      const length = Math.hypot(dx, dy);
      if (length < 1e-4) continue;

      const horizontalRoom = Math.max(0, centerX - margin);
      const verticalRoom = Math.max(0, centerY - margin);
      const sx = horizontalRoom / Math.max(Math.abs(dx), 1e-6);
      const sy =
        dy === 0 ? Number.POSITIVE_INFINITY : verticalRoom / Math.abs(dy);
      const s = Math.min(sx, sy);
      let screenX = centerX + dx * s;
      let screenY = centerY + dy * s;
      hudRects ??= [
        ...Array.from(
          document.querySelectorAll(
            "[data-hud-top-left], [data-hud-clock], [data-hud-actions], [data-hud-hotbar]",
          ),
          (node) => node.getBoundingClientRect(),
        ),
        ...getToastBounds(),
      ];
      for (const box of hudRects) {
        if (
          screenX < box.left - margin ||
          screenX > box.right + margin ||
          screenY < box.top - margin ||
          screenY > box.bottom + margin
        )
          continue;
        screenY = box.top >= centerY ? box.top - margin : box.bottom + margin;
      }
      placed ??= [];
      // Slide crowded markers along their edge without changing their bearing.
      const step = 20;
      const alongY = sx <= sy;
      const edgeLength = alongY ? cam.height : cam.width;
      for (let offset = 0; offset <= edgeLength; offset += step) {
        const shift = offset % (step * 2) ? (offset + step) / 2 : -offset / 2;
        const x = screenX + (alongY ? 0 : shift);
        const y = screenY + (alongY ? shift : 0);
        if (
          x < margin ||
          x > cam.width - margin ||
          y < margin ||
          y > cam.height - margin ||
          hudRects.some(
            (box) =>
              x > box.left - margin &&
              x < box.right + margin &&
              y > box.top - margin &&
              y < box.bottom + margin,
          ) ||
          placed.some((point) => Math.hypot(point.x - x, point.y - y) < step)
        )
          continue;
        screenX = x;
        screenY = y;
        break;
      }
      placed.push({ x: screenX, y: screenY });
      const px = screenX - centerX;
      const py = screenY - centerY;
      const ux = length > 1e-6 ? dx / length : 1;
      const uy = length > 1e-6 ? dy / length : 0;
      const nx = -uy;
      const ny = ux;

      const ax = Math.round(px + ux * 8);
      const ay = Math.round(py + uy * 8);
      const bx = Math.round(px - ux * 6 + nx * 6);
      const by = Math.round(py - uy * 6 + ny * 6);
      const cx = Math.round(px - ux * 6 - nx * 6);
      const cy = Math.round(py - uy * 6 - ny * 6);
      if (!this.hasPointers) {
        // Cancel camera zoom for a screen-space marker.
        const scale = 1 / z;
        if (this.pointerG.x !== centerX || this.pointerG.y !== centerY)
          this.pointerG.setPosition(centerX, centerY);
        if (this.pointerG.scaleX !== scale || this.pointerG.scaleY !== scale)
          this.pointerG.setScale(scale);
        this.hasPointers = true;
      }
      this.pointerG
        .lineStyle(2, 0x48172a)
        .fillStyle(qol.bossPointerColor, 1)
        .fillTriangle(ax, ay, bx, by, cx, cy)
        .strokeTriangle(ax, ay, bx, by, cx, cy);
    }
  }

  destroy(): void {
    this.interactG.destroy();
    this.pointerG.destroy();
  }
}
