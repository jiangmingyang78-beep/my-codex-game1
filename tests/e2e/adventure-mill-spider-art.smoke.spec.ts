import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("the Mill Spider shows its clockwork art and still launches its projectile", async ({
  page,
}, info) => {
  await restore(
    page,
    {
      camp: 2,
      elapsed: 40,
      weather: "clear",
      hero: { x: 1168, y: 440, light: 100, invulnerableSec: 15 },
    },
    false,
  );
  await page.evaluate(() => {
    const systems = Reflect.get(window, "Phaser").Scenes.Systems.prototype;
    const step = systems.step;
    const history = new Set<string>();
    Reflect.set(window, "millSpiderHistory", history);
    systems.step = function (...args: unknown[]) {
      const result = step.apply(this, args);
      const scene = this.scene;
      const state = scene.session?.state;
      const spider = state?.enemiesById.old_mill_spider;
      if (!spider) return result;
      const sprite = scene.view?.entities.enemySprite(spider.id);
      const camera = scene.cameras.main;
      if (
        sprite &&
        camera.worldView.contains(sprite.x, sprite.y) &&
        sprite.willRender(camera)
      ) {
        history.add(sprite.texture.key);
        if (!history.has("colors")) {
          const source = sprite.texture.getSourceImage();
          history.add(`size:${source.width}x${source.height}`);
          const canvas = document.createElement("canvas");
          canvas.width = source.width;
          canvas.height = source.height;
          const ctx = canvas.getContext("2d")!;
          ctx.drawImage(source, 0, 0);
          const pixels = ctx.getImageData(
            0,
            0,
            canvas.width,
            canvas.height,
          ).data;
          for (let i = 0; i < pixels.length; i += 4) {
            if (pixels[i + 3] !== 255) continue;
            const [r, g, b] = pixels.subarray(i, i + 3);
            if (r >= 175 && r - b >= 65 && g - b >= 16) history.add("amber");
            if (r >= 45 && r <= 90 && g > r && b > g) history.add("steel");
          }
          history.add("colors");
        }
        if (spider.phase === "windup" && sprite.isTinted) history.add("windup");
      }
      if (
        state.projectiles.some(
          (projectile: { sourceId?: string }) =>
            projectile.sourceId === spider.id,
        )
      )
        history.add("projectile");
      return result;
    };
  });
  await button(page, "Continue Game").click();
  const seen = () =>
    page.evaluate(() => [...Reflect.get(window, "millSpiderHistory")]);
  await expect
    .poll(seen, { timeout: 15_000 })
    .toEqual(expect.arrayContaining(["spider", "size:13x9", "amber", "steel"]));
  await expect.poll(seen, { timeout: 15_000 }).toContain("windup");
  await expect.poll(seen, { timeout: 15_000 }).toContain("projectile");
  const path = info.outputPath("clockwork-spider-old-mill.png");
  await page.locator("canvas").first().screenshot({ path });
  await info.attach("Clockwork Mill Spider in the production Old Mill", {
    path,
    contentType: "image/png",
  });
});
