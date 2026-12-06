import { adventureEnemyDefinition } from "@/core/spatialEncounters";
import type { EnemyState, RunState, Systems } from "@/core/types";
import {
  EnemyEntity,
  type SpecialOverlayRenderer,
} from "@/entities/EnemyEntity";
import { getAdventureSpecial } from "@/entities/adventureSpecialEnemies";
import { despawnAlpha, spawnRadii } from "@/systems/combat/spawnRules";
import { eternalEnemyMaxHp } from "@/systems/eternal/eternalSpawn";
import type Phaser from "phaser";
import { RENDER_DEPTH } from "../renderDepth";
import { TEX, originOf } from "../textures/registerTextures";

const specialOverlays = new Map<string, SpecialOverlayRenderer>([
  [
    "front_shield",
    (g, enemy, tileSize) => {
      const up = enemy.phase === "idle" || enemy.phase === "chase";
      const angle = Math.atan2(enemy.dirY || 0, enemy.dirX || 1);
      g.lineStyle(2, up ? 0xffe4a8 : 0x8b786c, up ? 0.95 : 0.45);
      g.beginPath();
      g.arc(enemy.x, enemy.y, tileSize * 0.65, angle - 0.7, angle + 0.7);
      g.strokePath();
    },
  ],
  [
    "light_phase",
    (g, enemy, tileSize) => {
      g.lineStyle(1, 0x7ce8ff, 0.7).strokeCircle(
        enemy.x,
        enemy.y,
        tileSize * 0.55,
      );
    },
  ],
]);

function getSpecialEnemyOverlay(
  enemy: EnemyState,
  specialKey: string | undefined,
  state: RunState,
  sys: Systems,
): SpecialOverlayRenderer | undefined {
  const rule = getAdventureSpecial(enemy.enemyId, specialKey);
  if (!rule) return;
  const draw = specialOverlays.get(rule.id);
  if (draw && (!rule.isUnlocked || rule.isUnlocked(enemy, state, sys)))
    return draw;
}

const BAR_VIEW_MARGIN = 16;

export class EnemyViews {
  private readonly bars: Phaser.GameObjects.Graphics;
  private readonly barGeometry: number[] = [];
  private readonly enemies = new Map<string, EnemyEntity>();
  private readonly freeEnemies = new Map<string, EnemyEntity[]>();

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly sys: Systems,
  ) {
    this.bars = scene.add.graphics().setDepth(RENDER_DEPTH.enemyHealth);
  }

  sprite(id: string): Phaser.GameObjects.Sprite | null {
    return this.enemies.get(id)?.sprite ?? null;
  }

  sync(state: RunState, heldTarget?: string): void {
    const geometry = this.barGeometry;
    let barSize = 0;
    let barsChanged = false;
    const view = this.scene.cameras.main.worldView;
    const hasView = view.width > 0 && view.height > 0;
    const { data, spawnView } = this.sys;
    const { tileSize } = data;
    const worldHeightPx = this.sys.world.heightTiles * tileSize;
    const { despawn } = spawnRadii(data.balance.survival, tileSize, spawnView);
    for (const [id, body] of this.enemies) {
      if (state.enemiesById[id]) continue;
      const key = body.sprite.texture.key;
      let bucket = this.freeEnemies.get(key);
      if (!bucket) {
        bucket = [];
        this.freeEnemies.set(key, bucket);
      }
      body.setActive(false);
      bucket.push(body);
      this.enemies.delete(id);
    }
    for (const id in state.enemiesById) {
      const e = state.enemiesById[id];
      let body = this.enemies.get(e.id);
      if (!body) {
        const key = TEX.enemy(e.enemyId);
        const o = originOf(key);
        body =
          this.freeEnemies.get(key)?.pop() ??
          new EnemyEntity(
            this.scene,
            key,
            o,
            TEX.shadow,
            data.enemies.get(e.enemyId),
          );
        body.setActive(true);
        this.enemies.set(e.id, body);
      }
      const alpha = despawnAlpha(e, state.hero, despawn, tileSize);
      body.sync(
        e,
        tileSize,
        worldHeightPx,
        alpha,
        e.id === heldTarget,
        getSpecialEnemyOverlay(e, body.definition?.specialKey, state, this.sys),
      );
      if (
        hasView &&
        (e.x < view.left - BAR_VIEW_MARGIN ||
          e.x > view.right + BAR_VIEW_MARGIN ||
          e.y < view.top - BAR_VIEW_MARGIN ||
          e.y > view.bottom + BAR_VIEW_MARGIN)
      )
        continue;
      const def = data.enemies.get(e.enemyId);
      const max =
        eternalEnemyMaxHp(e) ??
        (def ? adventureEnemyDefinition(this.sys, e, def).maxHp : e.hp);
      if (!(e.hp < max)) continue;
      const x = e.x;
      const y = e.y - 14;
      const ratio = e.hp / max;
      if (
        geometry[barSize] !== x ||
        geometry[barSize + 1] !== y ||
        geometry[barSize + 2] !== ratio
      ) {
        barsChanged = true;
        geometry[barSize] = x;
        geometry[barSize + 1] = y;
        geometry[barSize + 2] = ratio;
      }
      barSize += 3;
    }
    if (!barsChanged && geometry.length === barSize) return;
    geometry.length = barSize;
    this.bars.clear();
    for (let i = 0; i < barSize; i += 3)
      this.drawBar(geometry[i], geometry[i + 1], geometry[i + 2]);
  }

  private drawBar(x: number, y: number, ratio: number): void {
    this.bars.fillStyle(0x1e1d2e, 1).fillRect(x - 7, y, 14, 3);
    this.bars
      .fillStyle(0xe0485a, 1)
      .fillRect(x - 6, y + 1, Math.max(0, 12 * ratio), 1);
  }
}
