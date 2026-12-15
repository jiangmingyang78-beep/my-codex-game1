import type { RunState, Systems } from "@/core/types";
import { isBossCombatEnemy } from "@/systems/combat/bossMoves";
import type Phaser from "phaser";

/** Phaser applies these world-space offsets before its final bounds clamp. */
export class CameraComposition {
  private lastX = Number.NaN;
  private lastY = Number.NaN;
  private x = 0;
  private y = 0;

  update(
    camera: Phaser.Cameras.Scene2D.Camera,
    state: RunState,
    sys: Systems,
    dt: number,
  ): void {
    const hero = state.hero;
    const dx = hero.x - this.lastX;
    const dy = hero.y - this.lastY;
    this.lastX = hero.x;
    this.lastY = hero.y;
    const distance = Math.hypot(dx, dy);
    const scale =
      distance > 0.001 && distance < sys.world.tileSize * 2 ? 16 / distance : 0;
    let x = scale ? dx * scale : 0;
    let y = scale ? dy * scale : 0;
    const camp = sys.world.campfire;
    const campDistance = Math.hypot(camp.x - hero.x, camp.y - hero.y);
    const radius = sys.world.tileSize * 6;
    let anchor: { x: number; y: number } | undefined =
      campDistance < radius ? camp : undefined;
    let weight = Math.min(1, (radius - campDistance) / sys.world.tileSize);
    let nearest = Math.min(camera.width, camera.height) / camera.zoom;
    for (const id in state.enemiesById) {
      const enemy = state.enemiesById[id];
      if (enemy.hp <= 0) continue;
      const range = Math.hypot(enemy.x - hero.x, enemy.y - hero.y);
      if (range >= nearest) continue;
      const def = sys.data.enemies.get(enemy.enemyId);
      if (!enemy.boss && !(def && isBossCombatEnemy(enemy, def))) continue;
      nearest = range;
      anchor = enemy;
      weight = 1;
    }
    if (anchor) {
      x += (anchor.x - hero.x) * 0.15 * weight;
      y += (anchor.y - hero.y) * 0.15 * weight;
    }
    const blend = 1 - Math.exp(-dt / 160);
    this.x += (x - this.x) * blend;
    this.y += (y - this.y) * blend;
    const offsetX = -this.x;
    const offsetY = -this.y;
    if (
      !Object.is(camera.followOffset.x, offsetX) ||
      !Object.is(camera.followOffset.y, offsetY)
    ) {
      camera.setFollowOffset(offsetX, offsetY);
    }
  }
}
