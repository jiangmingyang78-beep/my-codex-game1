import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

type Camera = Phaser.Cameras.Scene2D.Camera;

test("Adventure skips repeated follow offsets at rest and reapplies them when needed", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await restore(page, { weather: "clear" }, false);
  await page.evaluate(() => {
    const phaser = Reflect.get(window, "Phaser") as typeof Phaser;
    const prototype = phaser.Cameras.Scene2D.Camera.prototype;
    const original = prototype.setFollowOffset;
    const follow = prototype.startFollow;
    const callLog: { offsets: [number, number][]; camera?: Camera } = {
      offsets: [],
    };
    Reflect.set(window, "cameraCompositionProbe", callLog);
    prototype.setFollowOffset = function (...args) {
      if (this === callLog.camera) {
        callLog.offsets.push([args[0] ?? 0, args[1] ?? args[0] ?? 0]);
      }
      return original.apply(this, args);
    };
    prototype.startFollow = function (...args) {
      callLog.camera = this;
      return follow.apply(this, args);
    };
  });
  await button(page, "Continue Game").click();
  await expect(button(page, "Pause")).toBeVisible();
  await page.waitForFunction(
    () => Reflect.get(window, "cameraCompositionProbe").camera,
  );
  const parked = await page.evaluate(async () => {
    const probe = Reflect.get(window, "cameraCompositionProbe");
    const { camera } = probe;
    probe.offsets.length = 0;
    for (let frame = 0; frame < 24; frame++)
      await new Promise<void>((resolve) => {
        requestAnimationFrame(() => resolve());
      });
    return {
      offset: Math.hypot(camera.followOffset.x, camera.followOffset.y),
      writes: probe.offsets.length,
    };
  });
  expect(parked.offset).toBe(0);
  expect(parked.writes).toBe(0);

  await page.evaluate(() => {
    const probe = Reflect.get(window, "cameraCompositionProbe");
    probe.offsets.length = 0;
    probe.camera.followOffset.set(7, 9);
  });
  await expect
    .poll(() =>
      page.evaluate(
        () => Reflect.get(window, "cameraCompositionProbe").offsets.length,
      ),
    )
    .toBe(1);
  const before = await page.evaluate(() => {
    const probe = Reflect.get(window, "cameraCompositionProbe");
    const { camera } = probe;
    return Math.hypot(camera.followOffset.x, camera.followOffset.y);
  });
  expect(before).toBe(0);

  await page.keyboard.down("d");
  try {
    await expect
      .poll(() =>
        page.evaluate(() => {
          const probe = Reflect.get(window, "cameraCompositionProbe");
          return probe.offsets.some(([x]: [number, number]) => x < 0);
        }),
      )
      .toBe(true);
  } finally {
    await page.keyboard.up("d");
  }
});
