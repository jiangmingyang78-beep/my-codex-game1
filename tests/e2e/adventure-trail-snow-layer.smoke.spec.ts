import { launchAdventure } from "./launch";
import { button } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("Adventure skips unchanged trail snow writes and retains the full fade", async ({ page }) => {
  await page.goto("/");
  await launchAdventure(page);
  await page.waitForFunction(() => Boolean(Reflect.get(window, "Phaser")));
  await page.evaluate(() => {
    const systems = Reflect.get(window, "Phaser").Scenes.Systems.prototype;
    const step = systems.step;
    systems.step = function (...args: unknown[]) {
      const scenery = this.scene.view?.scenery;
      if (scenery?.trailSnow?.layer) Reflect.set(window, "trailSnowView", scenery.trailSnow);
      return step.apply(this, args);
    };
  });
  await button(page, "New Game").click();
  await page.waitForFunction(() => Boolean(Reflect.get(window, "trailSnowView")));
  const sample = await page.evaluate(() => {
    const view = Reflect.get(window, "trailSnowView");
    const layer = view.layer;
    const setAlpha = layer.setAlpha;
    const setVisible = layer.setVisible;
    const counts = { alpha: 0, visible: 0 };
    layer.setAlpha = function (...args: unknown[]) {
      counts.alpha++;
      return setAlpha.apply(this, args);
    };
    layer.setVisible = function (...args: unknown[]) {
      counts.visible++;
      return setVisible.apply(this, args);
    };
    try {
      const samples = [];
      const amounts = [0, 0.02, 0.021, 0.5, 1, 0.3, 0];
      for (const amount of amounts) {
        view.sync(amount);
        samples.push({ visible: layer.visible, alpha: layer.alpha });
      }
      counts.alpha = counts.visible = 0;
      for (let frame = 0; frame < 24; frame++) view.sync(0);
      const candidate = { ...counts };
      counts.alpha = counts.visible = 0;
      for (let frame = 0; frame < 24; frame++)
        layer.setVisible(false).setAlpha(0);
      return { candidate, original: counts, samples, amounts };
    } finally {
      layer.setAlpha = setAlpha;
      layer.setVisible = setVisible;
    }
  });
  expect(sample.candidate).toEqual({ alpha: 0, visible: 0 });
  expect(sample.original).toEqual({ alpha: 24, visible: 24 });
  expect(sample.samples).toEqual(sample.amounts.map((amount) =>
    ({ visible: amount > 0.02, alpha: amount * 0.82 })),
  );
});
