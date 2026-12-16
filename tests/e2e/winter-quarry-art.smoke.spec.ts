import { launchSurvival } from "./launch";
import { readFileSync } from "node:fs";
import { adventure, button } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

const oreUrl =
  "data:image/png;base64," +
  readFileSync("src/frontend/src/assets/survival/quarry-veins.png").toString(
    "base64",
  );

test("Adventure's winter cottage draws in view with its original frame", async ({
  page,
}) => {
  await page.goto("/");
  await adventure(page).click();
  await page.waitForFunction(() => Boolean(Reflect.get(window, "Phaser")));
  await page.evaluate(() => {
    const factory = Reflect.get(window, "Phaser").GameObjects.GameObjectFactory
      .prototype;
    const image = factory.image;
    factory.image = function (...args: unknown[]) {
      const actor = image.apply(this, args);
      if (args[2] === "adventure-winter-cottage")
        Reflect.set(window, "testWinterCottage", actor);
      return actor;
    };
  });
  await button(page, "New Game").click();
  await expect
    .poll(
      () =>
        page.evaluate(() => {
          const actor = Reflect.get(window, "testWinterCottage");
          if (!actor?.scene) return null;
          const camera = actor.scene.cameras.main;
          return {
            width: actor.frame.width,
            height: actor.frame.height,
            inView: camera.worldView.contains(actor.x, actor.y),
            drawn: actor.willRender(camera),
          };
        }),
      { timeout: 15000 },
    )
    .toEqual({ width: 80, height: 76, inView: true, drawn: true });
});

test("Survival builds all four copper and iron quarry frames", async ({
  page,
}) => {
  await page.addInitScript((url) => {
    const crops = new Set<number>();
    Reflect.set(window, "testQuarryCrops", crops);
    const drawImage = CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage = new Proxy(drawImage, {
      apply(target, ctx: CanvasRenderingContext2D, args: unknown[]) {
        const result = Reflect.apply(target, ctx, args);
        const [source, x, y, width, height] = args;
        if (
          source instanceof HTMLImageElement &&
          (source.src === url || source.src.includes("quarry-veins")) &&
          args.length === 9 &&
          y === 0 &&
          width === 16 &&
          height === 16
        )
          crops.add(Number(x));
        return result;
      },
    });
  }, oreUrl);
  await page.goto("/");
  await launchSurvival(page);
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
  await expect
    .poll(() =>
      page.evaluate(() =>
        [...Reflect.get(window, "testQuarryCrops")].sort((a, b) => a - b),
      ),
    )
    .toEqual([0, 16, 32, 48]);
});
