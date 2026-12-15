import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("Adventure polls number keys without an array callback on stable frames", async ({
  page,
}) => {
  await restore(page, {
    hero: { hunger: 35, invulnerableSec: 40 },
    inventory: { berry: 3, ration: 3 },
  });
  await expect(button(page, /Quick slot 1: .+, quantity 3/)).toBeEnabled();
  const scans = await page.evaluate(async () => {
    const original = Array.prototype.findIndex;
    let scans = 0;
    Array.prototype.findIndex = function (...args) {
      if (
        this.length === 9 &&
        this[0]?.keyCode === 49 &&
        this[8]?.keyCode === 57
      )
        scans++;
      return original.apply(this, args);
    };
    try {
      for (let i = 0; i < 24; i++)
        await new Promise<void>((resolve) =>
          requestAnimationFrame(() => resolve()),
        );
      return scans;
    } finally {
      Array.prototype.findIndex = original;
    }
  });
  expect(scans).toBe(0);
});

test("Adventure still uses both simultaneous slots once, lowest first", async ({
  page,
}) => {
  await restore(page, {
    hero: { hunger: 35, invulnerableSec: 40 },
    inventory: { berry: 3, ration: 3 },
  });
  const first = (quantity: number) =>
    button(page, new RegExp(`Quick slot 1: .+, quantity ${quantity}`));
  const second = (quantity: number) =>
    button(page, new RegExp(`Quick slot 2: .+, quantity ${quantity}`));
  await expect(first(3)).toBeEnabled();
  await expect(second(3)).toBeEnabled();
  await page.evaluate(() => {
    const keyboard = Reflect.get(window, "Phaser").Input.Keyboard as {
      JustDown(key: { keyCode: number }): boolean;
    };
    const justDown = keyboard.JustDown;
    const consumed: number[] = [];
    Reflect.set(window, "testQuickSlotEdges", consumed);
    keyboard.JustDown = (key) => {
      const pressed = justDown(key);
      if (pressed && (key.keyCode === 49 || key.keyCode === 50))
        consumed.push(key.keyCode);
      return pressed;
    };
    Reflect.set(window, "testQuickSlotCleanup", () => {
      keyboard.JustDown = justDown;
    });
    for (const [key, keyCode] of [["2", 50], ["1", 49]] as const)
      window.dispatchEvent(
        new KeyboardEvent("keydown", {
          key,
          keyCode,
          code: `Digit${key}`,
          bubbles: true,
        }),
      );
  });
  try {
    await expect(first(2)).toBeEnabled();
    await expect(second(2)).toBeEnabled();
    expect(
      await page.evaluate(() => Reflect.get(window, "testQuickSlotEdges")),
    ).toEqual([49, 50]);
    await expect(first(1)).toHaveCount(0);
    await expect(second(1)).toHaveCount(0);
  } finally {
    for (const key of ["1", "2"]) await page.keyboard.up(key);
    await page.evaluate(() => Reflect.get(window, "testQuickSlotCleanup")());
  }
});