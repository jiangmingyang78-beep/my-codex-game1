import { adventureEnemyDefinition } from "@/core/spatialEncounters";
import type { EnemyState, RunState, Systems } from "@/core/types";
import {
  EnemyEntity,
  type SpecialOverlayRenderer,
} from "@/entities/EnemyEntity";
import { getAdventureSpecial } from "@/entities/adventureSpecialEnemies";
import { enemyInkPolarity } from "@/features/ink/sim/inkResonance";
import { despawnAlpha } from "@/systems/combat/spawnRules";
import { eternalEnemyMaxHp } from "@/systems/eternal/eternalSpawn";
import type Phaser from "phaser";
import { InkDissolveEffect } from "../../features/ink/view/fx/inkDissolveEffect";
import { EnemyImpactPool } from "../feedback/enemyImpactPool";
import { RENDER_DEPTH } from "../renderDepth";
import {
  TEX,
  ensureEnemyTexture,
  originOf,
} from "../textures/registerTextures";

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

import { worldPointVisible } from "./viewCull";

const BAR_VIEW_MARGIN = 16;

export class EnemyViews {
  private readonly impacts: EnemyImpactPool;
  private dissolve?: InkDissolveEffect;
  private readonly dying = new Set<string>();
  private readonly bars: Phaser.GameObjects.Graphics;
  private readonly barGeometry: number[] = [];
  private readonly enemies = new Map<string, EnemyEntity>();
  private readonly freeEnemies = new Map<string, EnemyEntity[]>();

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly sys: Systems,
  ) {
    this.impacts = new EnemyImpactPool(scene);
    this.bars = scene.add.graphics().setDepth(RENDER_DEPTH.enemyHealth);
  }

  defeat(
    id: string,
    x: number,
    y: number,
    state: RunState,
    ink: boolean,
  ): void {
    const dx = x - state.hero.x;
    const dy = y - state.hero.y;
    const body = this.enemies.get(id);
    if (ink) {
      this.impacts.stain(x, y);
      if (body) {
        this.dissolve ??= new InkDissolveEffect(this.scene);
        this.dissolve.play(
          body.sprite,
          x,
          y,
          dx || dy ? dx : state.hero.facingX,
          dx || dy ? dy : state.hero.facingY,
        );
        body.setActive(false);
      }
      return;
    }
    this.impacts.spray(x, y, dx, dy);
    const sprite = body?.sprite;
    if (sprite) {
      sprite
        .setPosition(x, y)
        .setTintFill(0xffffff)
        .setAlpha(1)
        .setScale(1.07, 0.93);
      this.dying.add(id);
    }
  }

  sprite(id: string): Phaser.GameObjects.Sprite | null {
    return this.enemies.get(id)?.sprite ?? null;
  }

  sync(state: RunState, heldTarget?: string): void {
    this.impacts.update(this.scene.game.loop.delta / 1000);
    this.dissolve?.update();
    const geometry = this.barGeometry;
    let barSize = 0;
    let barsChanged = false;
    const camera = this.scene.cameras.main;
    const view = camera.worldView;
    const hasView = view.width > 0 && view.height > 0;
    const { data } = this.sys;
    const { tileSize } = data;
    const worldHeightPx = this.sys.world.heightTiles * tileSize;
    const despawn = data.balance.survival.despawnRadius * tileSize;
    for (const [id, body] of this.enemies) {
      if (state.enemiesById[id]) continue;
      if (this.dying.delete(id)) continue;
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
      if (e.id !== heldTarget && !worldPointVisible(camera, e.x, e.y)) {
        body?.setCulled(true);
        continue;
      }
      body?.setCulled(false);
      if (!body) {
        const key = TEX.enemy(e.enemyId);
        ensureEnemyTexture(this.scene, key);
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
        state.hero.x,
        state.hero.y,
        enemyInkPolarity(state, this.sys, e),
      );
      if (body.hitThisFrame)
        this.impacts.spray(e.x, e.y, e.x - state.hero.x, e.y - state.hero.y);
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
      const buffer = Math.min(1, Math.max(ratio, body.bufferedHp / max));
      if (
        geometry[barSize] !== x ||
        geometry[barSize + 1] !== y ||
        geometry[barSize + 2] !== ratio ||
        geometry[barSize + 3] !== buffer
      ) {
        barsChanged = true;
        geometry[barSize] = x;
        geometry[barSize + 1] = y;
        geometry[barSize + 2] = ratio;
        geometry[barSize + 3] = buffer;
      }
      barSize += 4;
    }
    if (!barsChanged && geometry.length === barSize) return;
    geometry.length = barSize;
    this.bars.clear();
    for (let i = 0; i < barSize; i += 4)
      this.drawBar(
        geometry[i],
        geometry[i + 1],
        geometry[i + 2],
        geometry[i + 3],
      );
  }

  private drawBar(x: number, y: number, ratio: number, buffer: number): void {
    this.bars.fillStyle(0x1e1d2e, 1).fillRect(x - 7, y, 14, 3);
    this.bars.fillStyle(0xe3b786, 1).fillRect(x - 6, y + 1, 12 * buffer, 1);
    this.bars
      .fillStyle(0xe0485a, 1)
      .fillRect(x - 6, y + 1, Math.max(0, 12 * ratio), 1);
  }
}
