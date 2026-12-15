import { adventure, button } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("Snow footprints do not calculate step distance while the hero is still", async ({
  page,
}) => {
  await page.goto("/");
  await adventure(page).click();
  await expect
    .poll(() => page.evaluate(() => Boolean(Reflect.get(window, "Phaser"))))
    .toBe(true);
  await page.evaluate(() => {
    const systems = Reflect.get(window, "Phaser").Scenes.Systems.prototype;
    const step = systems.step;
    systems.step = function (...args: unknown[]) {
      if (this.scene.view?.atmosphere?.snowFootprints)
        Reflect.set(window, "footprintScene", this.scene);
      return step.apply(this, args);
    };
  });
  await button(page, "New Game").click();
  await expect
    .poll(() =>
      page.evaluate(() => Boolean(Reflect.get(window, "footprintScene"))),
    )
    .toBe(true);
  const result = await page.evaluate(() => {
    const scene = Reflect.get(window, "footprintScene");
    const { state, sys } = scene.session;
    const layer = scene.view.atmosphere.snowFootprints;
    const { widthTiles, tiles, tileSize } = sys.world;
    let site: { x: number; y: number } | undefined;
    for (let y = 22; y < 32 && !site; y++) {
      for (let x = 50; x < 54 && !site; x++) {
        if (
          Array.from(
            { length: 6 },
            (_, i) => tiles[y * widthTiles + x + i],
          ).every((v) => v === 0)
        )
          site = { x: x * tileSize + 8, y: y * tileSize + 8 };
      }
    }
    if (!site) throw new Error("Missing snow route");
    Object.assign(state.hero, site);
    layer.clear();
    layer.sync(state, sys, 0);
    for (let i = 1; i <= 36; i++) {
      state.hero.x = site.x + i * 2;
      layer.sync(state, sys, 0);
    }
    const marks = () =>
      layer.footprints
        .filter(({ bornAt }: { bornAt: number }) => Number.isFinite(bornAt))
        .map(({ x, y }: { x: number; y: number }) => [x, y]);
    const original = Math.hypot;
    let hypotCalls = 0;
    Math.hypot = (...args) => {
      hypotCalls++;
      return original(...args);
    };
    try {
      const before = marks();
      for (let i = 0; i < 24; i++) layer.sync(state, sys, 0);
      const stationary = hypotCalls;
      const after = marks();
      state.hero.x += 2;
      layer.sync(state, sys, 0);
      const resumed = hypotCalls - stationary;
      return { count: before.length, before, after, stationary, resumed };
    } finally {
      Math.hypot = original;
      layer.clear();
    }
  });
  expect(result.count).toBe(5);
  expect(result.after).toEqual(result.before);
  expect(result.stationary).toBe(0);
  expect(result.resumed).toBe(1);
});
