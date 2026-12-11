import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("the hero glow follows real frames without replaying the same texture frame", async ({
  page,
}) => {
  await restore(
    page,
    {
      elapsed: 30,
      weather: "clear",
      hero: { light: 100, invulnerableSec: 20 },
    },
    false,
  );
  await page.evaluate(() => {
    const factory = Reflect.get(window, "Phaser").GameObjects.GameObjectFactory
      .prototype;
    const make = factory.image;
    factory.image = function (...args: unknown[]) {
      const image = make.apply(this, args);
      if (args[2] === "hero_emissive:lin_tinder") {
        const stats = {
          same: 0,
          changed: 0,
          frames: 0,
          mismatched: 0,
          x: image.x,
        };
        Reflect.set(window, "heroGlowProbe", stats);
        const set = image.setFrame;
        image.setFrame = function (frame: string, ...args: unknown[]) {
          if (this.frame.name === frame) stats.same++;
          else stats.changed++;
          return set.call(this, frame, ...args);
        };
        image.scene.events.on("postupdate", () => {
          if (!image.scene || !image.visible) return;
          const body = image.scene.children.list.find(
            (entry: { texture?: { key: string } }) =>
              entry.texture?.key === "hero_sheet:lin_tinder",
          );
          if (!body) return;
          stats.frames++;
          stats.x = body.x;
          if (
            body.frame.name !== image.frame.name ||
            body.x !== image.x ||
            body.y !== image.y
          )
            stats.mismatched++;
        });
      }
      return image;
    };
  });
  await button(page, "Continue Game").click();
  const stats = () => page.evaluate(() => Reflect.get(window, "heroGlowProbe"));
  await expect
    .poll(async () => (await stats())?.frames ?? 0)
    .toBeGreaterThanOrEqual(36);
  const idle = await stats();
  expect(idle.changed).toBeGreaterThan(0);
  expect(idle.same).toBe(0);
  expect(idle.mismatched).toBe(0);
  await page.keyboard.down("d");
  try {
    await expect
      .poll(async () => (await stats()).x)
      .toBeGreaterThan(idle.x + 4);
  } finally {
    await page.keyboard.up("d");
  }
  const moved = await stats();
  expect(moved.same).toBe(0);
  expect(moved.mismatched).toBe(0);
});
