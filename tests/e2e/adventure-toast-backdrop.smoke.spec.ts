import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";
test("merging loot preserves the existing toast background and updated count", async ({
  page,
}) => {
  await restore(page, { elapsed: 30, weather: "clear" }, false);
  await page.evaluate(() => {
    const sys = Reflect.get(window, "Phaser").Scenes.Systems.prototype;
    const savedStep = sys.step;
    sys.step = function (...args: unknown[]) {
      if (this.settings.key === "Toast" && this.scene.manager)
        Reflect.set(window, "g209ToastManager", this.scene.manager);
      return savedStep.apply(this, args);
    };
  });
  await button(page, "Continue Game").click();
  await expect
    .poll(() => page.evaluate(() => !!Reflect.get(window, "g209ToastManager")))
    .toBe(true);
  const result = await page.evaluate(() => {
    const manager = Reflect.get(window, "g209ToastManager");
    const first = manager.loot("g209-probe", "Wood", 1);
    const { bg } = first;
    if (!bg.commandBuffer.length)
      throw new Error("No real Phaser toast commands");
    const original = JSON.stringify(bg.commandBuffer);
    const originalClear = bg.clear;
    let resets = 0;
    bg.clear = function () {
      resets++;
      return originalClear.call(this);
    };
    let same = true;
    for (let i = 0; i < 8; i++) {
      const current = manager.loot("g209-probe", "Wood", 1);
      same &&=
        current.bg === bg && JSON.stringify(bg.commandBuffer) === original;
    }
    bg.clear = originalClear;
    return {
      resets,
      same,
      label: first.textObj.text,
      width: first.width,
      height: first.height,
    };
  });
  expect(result).toMatchObject({ resets: 0, same: true, label: "Wood +9" });
});
