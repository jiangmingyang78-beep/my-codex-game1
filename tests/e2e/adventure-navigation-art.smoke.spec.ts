import { adventure, button } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("Adventure loads the mill lamp and both mine wayfinding textures without pixel changes", async ({
  page,
}) => {
  await page.goto("/");
  await adventure(page).click();
  await expect
    .poll(() => page.evaluate(() => Boolean(Reflect.get(window, "Phaser"))))
    .toBe(true);
  await page.evaluate(() => {
    const prototype = Reflect.get(window, "Phaser").Scenes.Systems.prototype;
    const step = prototype.step;
    prototype.step = function (...args: unknown[]) {
      if (this.scene.view?.scenery)
        Reflect.set(window, "testNavigationArtScene", this.scene);
      return step.apply(this, args);
    };
  });
  await button(page, "New Game").click();
  await page.waitForFunction(() =>
    Reflect.get(window, "testNavigationArtScene"),
  );
  const result = await page.evaluate(() => {
    const scene = Reflect.get(window, "testNavigationArtScene");
    return [
      "adventure-old-mill-lamp",
      "mine-route-sign",
      "mine-return-banner",
    ].map((key) => {
      const image = scene.children
        .getAll()
        .find(
          (object: Phaser.GameObjects.Image) => object.texture?.key === key,
        );
      if (!image?.visible) throw new Error(`Missing map decoration: ${key}`);
      const canvas = document.createElement("canvas");
      canvas.width = image.width;
      canvas.height = image.height;
      const context = canvas.getContext("2d")!;
      context.drawImage(image.texture.getSourceImage(), 0, 0);
      const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
      let rgba = 2166136261;
      for (const channel of data)
        rgba = Math.imul(rgba ^ channel, 16777619) >>> 0;
      return {
        key,
        pos: [image.x, image.y],
        size: [image.width, image.height],
        origin: [image.originX, image.originY],
        rgba,
      };
    });
  });
  if (process.env.EMBERWOOD_NAVIGATION_ART_BASELINE) console.log(result);
  else
    expect(result).toEqual([
      {
        key: "adventure-old-mill-lamp",
        pos: [936, 383],
        size: [64, 64],
        origin: [0.5, 0.90625],
        rgba: 3301022841,
      },
      {
        key: "mine-route-sign",
        pos: [2152, 368],
        size: [16, 16],
        origin: [0.5, 1],
        rgba: 4109268205,
      },
      {
        key: "mine-return-banner",
        pos: [2440, 336],
        size: [16, 16],
        origin: [0.5, 1],
        rgba: 4203727545,
      },
    ]);
});
