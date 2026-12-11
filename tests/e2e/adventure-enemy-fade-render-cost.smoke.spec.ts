import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("Enemy fade retains its distance steps without reading spawn viewport dimensions", async ({ page }) => {
  await restore(page, { elapsed: 42, weather: "clear" }, false);
  await page.evaluate(() => {
    const proto = Reflect.get(window, "Phaser").Scenes.Systems.prototype;
    const step = proto.step;
    proto.step = function (...args: unknown[]) {
      if (this.scene.view?.entities?.enemies)
        Reflect.set(window, "g117EnemyScene", this.scene);
      return step.apply(this, args);
    };
  });
  await button(page, "Continue Game").click();
  await expect.poll(() => page.evaluate(() =>
    Boolean(Reflect.get(window, "g117EnemyScene")?.view?.entities?.enemies),
  )).toBe(true);
  const measurement = await page.evaluate(() => {
    const { session, view } = Reflect.get(window, "g117EnemyScene");
    const { sys, state } = session;
    const views = view.entities.enemies;
    const original = Object.values(state.enemiesById)[0] as {
      id: string; x: number; y: number;
    } | undefined;
    if (!original) throw new Error("Missing live gameplay enemy");
    const enemy = { ...original, persistent: false, boss: false, playerInteracted: false, taskLocked: false };
    const oldView = sys.spawnView;
    const tile = sys.data.tileSize;
    const radius = sys.data.balance.survival.despawnRadius * tile;
    let reads = 0;
    sys.spawnView = {
      x: 0, y: 0,
      get width() { reads++; return 320; },
      get height() { reads++; return 192; },
    };
    state.enemiesById[enemy.id] = enemy;
    try {
      const alphas = [];
      for (const distance of [radius - tile * 2, radius - tile, radius, radius + tile]) {
        enemy.x = state.hero.x + distance;
        enemy.y = state.hero.y;
        // A held target still syncs when its test position is outside the camera.
        for (let frame = 0; frame < 6; frame++) views.sync(state, enemy.id);
        alphas.push(views.sprite(enemy.id).alpha);
      }
      return { alphas, reads };
    } finally {
      sys.spawnView = oldView;
      state.enemiesById[enemy.id] = original;
    }
  });
  expect(measurement.alphas).toEqual([1, 0.5, 0, 0]);
  expect(measurement.reads).toBe(process.env.EMBERWOOD_FADE_PRISTINE ? 48 : 0);
});
