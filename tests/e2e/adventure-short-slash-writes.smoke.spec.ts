import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("Adventure short slash updates its sprite only when the pose changes", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await restore(page, { elapsed: 31, weather: "clear" }, false);
  await page.evaluate(() => {
    const system = Reflect.get(window, "Phaser").Scenes.Systems.prototype;
    const original = system.step;
    system.step = function (...args: unknown[]) {
      const result = original.apply(this, args);
      const slashes = this.scene.view?.combatMotion?.slashes;
      if (slashes?.sprite) Reflect.set(window, "testSlashPose", slashes);
      return result;
    };
  });
  await button(page, "Continue Game").click();
  await page.waitForFunction(() => Reflect.get(window, "testSlashPose"));
  const result = await page.evaluate(() => {
    const slashes = Reflect.get(window, "testSlashPose");
    const image = slashes.graphics.scene.children
      .getAll()
      .find(
        (item: Phaser.GameObjects.Image) =>
          item.texture?.key === "adventure-short-cut",
      );
    const sheet = image.texture.getSourceImage();
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 48;
    const ctx = canvas.getContext("2d")!;
    const frames = Array.from({ length: 5 }, (_, index) => {
      ctx.clearRect(0, 0, 48, 48);
      const frame = image.texture.get(index);
      ctx.drawImage(sheet, frame.cutX, frame.cutY, 48, 48, 0, 0, 48, 48);
      let hash = 2166136261;
      for (const channel of ctx.getImageData(0, 0, 48, 48).data)
        hash = Math.imul(hash ^ channel, 16777619) >>> 0;
      return [frame.cutX, frame.cutY, frame.width, frame.height, hash];
    });
    const calls: string[] = [];
    const cleanup: (() => void)[] = [];
    for (const name of [
      "setVisible",
      "setRotation",
      "setPosition",
      "setOrigin",
      "setScale",
      "setFrame",
    ]) {
      const old = image[name];
      image[name] = (...args: unknown[]) => {
        calls.push(name);
        return old.apply(image, args);
      };
      cleanup.push(() => {
        image[name] = old;
      });
    }
    const pose = () => [
      image.visible,
      image.frame.name,
      image.x,
      image.y,
      image.rotation,
      image.scaleX,
      image.scaleY,
      image.originX,
      image.originY,
    ];
    try {
      slashes.sprite.draw(440, 408, 0, 22, 0);
      const initial = pose();
      calls.length = 0;
      for (let i = 0; i < 24; i++) slashes.sprite.draw(440, 408, 0, 22, 0.1);
      const steady = calls.slice();
      const stablePose = pose();
      calls.length = 0;
      slashes.sprite.draw(448, 415, Math.PI / 2, 33, 0.41);
      const changed = pose();
      slashes.sprite.draw(448, 415, Math.PI / 2, 33, 1);
      const hidden = pose();
      calls.length = 0;
      for (let i = 0; i < 24; i++)
        slashes.sprite.draw(448, 415, Math.PI / 2, 33, 1);
      return {
        initial,
        steady,
        stablePose,
        changed,
        hidden,
        idle: calls.length,
        frames,
      };
    } finally {
      for (const restore of cleanup) restore();
    }
  });
  expect(result.initial).toEqual([true, 0, 440, 408, 0, 1, 1, 0.5, 0.5]);
  expect(result.stablePose).toEqual(result.initial);
  expect(result.changed).toEqual([
    true,
    2,
    448,
    415,
    Math.PI / 2,
    1.5,
    1.5,
    0.5,
    0.5,
  ]);
  expect(result.hidden).toEqual([false, ...result.changed.slice(1)]);
  expect(result.steady).toEqual([]);
  expect(result.idle).toBe(0);
  if (process.env.EMBERWOOD_SLASH_TEXTURE_BASELINE)
    console.log(JSON.stringify(result.frames));
  else
    expect(result.frames).toEqual([
      [0, 0, 48, 48, 2427772540],
      [48, 0, 48, 48, 2190198304],
      [96, 0, 48, 48, 1735530540],
      [144, 0, 48, 48, 3924001224],
      [192, 0, 48, 48, 3407980752],
    ]);
});
