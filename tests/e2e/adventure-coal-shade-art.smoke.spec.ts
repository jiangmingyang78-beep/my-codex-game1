import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("Coal Shade has a distinct ember-lit silhouette and keeps the normal hit flash", async ({
  page,
}, info) => {
  await restore(
    page,
    {
      camp: 3,
      elapsed: 40,
      weather: "clear",
      hero: {
        x: 2576,
        y: 472,
        facingX: 1,
        facingY: 0,
        light: 100,
        invulnerableSec: 12,
      },
    },
    false,
  );
  await page.evaluate(() => {
    const systems = Reflect.get(window, "Phaser").Scenes.Systems.prototype;
    const step = systems.step;
    const history = new Set<string>();
    Reflect.set(window, "shadeArtHistory", history);
    systems.step = function (...args: unknown[]) {
      const result = step.apply(this, args);
      const scene = this.scene;
      const foe = Object.values(scene.session?.state.enemiesById ?? {}).find(
        (entry) => entry && Reflect.get(entry, "spawnId") === "ice_gorge_shade",
      );
      if (foe) {
        const sprite = scene.view?.entities.enemySprite(Reflect.get(foe, "id"));
        const camera = scene.cameras.main;
        if (
          sprite &&
          camera.worldView.contains(sprite.x, sprite.y) &&
          sprite.willRender(camera)
        ) {
          history.add(sprite.texture.key);
          if (sprite.tintFill) history.add(`hit:${sprite.texture.key}`);
        }
      }
      return result;
    };
  });
  await button(page, "Continue Game").click();
  const seen = () =>
    page.evaluate(() => [...Reflect.get(window, "shadeArtHistory")]);
  await expect.poll(seen, { timeout: 18000 }).toContain("enemy:coal_shade");
  const path = info.outputPath("coal-shade-gorge.png");
  await page.locator("canvas").first().screenshot({ path });
  await info.attach("Coal Shade in the production gorge", {
    path,
    contentType: "image/png",
  });
  await page.keyboard.down("Space");
  try {
    await expect
      .poll(seen, { timeout: 5_000 })
      .toContain("hit:enemy:coal_shade");
  } finally {
    await page.keyboard.up("Space");
  }
});
