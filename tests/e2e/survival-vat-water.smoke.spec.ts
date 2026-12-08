import {
  deserializeWorld,
  unpackSparse,
} from "../../src/frontend/src/core/rleSaveCodec";
import { expect, test } from "./browser-fixture";

const slot = "emberwood-survival-1:g6-52";

for (const [water, message] of [
  [1, "Taiping Vat put out the fire. Refill it with a Watering Can."],
  [2, "Taiping Vat put out the fire. Water remaining: 1."],
] as const) {
  test(`Taiping Vat reports what remains after spending 1 of ${water} water`, async ({
    page,
  }) => {
    const readSave = () =>
      page.evaluate(
        (key) => JSON.parse(localStorage.getItem(key) ?? "null"),
        slot,
      );
    const saveNow = async () => {
      await page.locator("#saveFarm").click();
      return readSave();
    };
    const burningCells = (save: Awaited<ReturnType<typeof readSave>>) =>
      [
        ...unpackSparse(deserializeWorld(save.worldGrid).elements ?? [], 3),
      ].filter(([, , embers]) => embers > 0);

    await page.goto("/survival.html");
    await page.locator("#openWorld").click();
    await page.locator("#seedInput").fill("52");
    await page.locator("#createWorld").click();
    const save = await saveNow();
    Object.assign(save.survival, {
      age: 192 * (7 + 0.22) - 3,
      weather: { weatherId: "clear", remainingSec: 90 },
      peacefulNight: true,
      fuel: 0,
    });
    Object.assign(save.hero, { x: 312, y: 264 });
    const restore = async () => {
      await page.goto("/env.json");
      await page.evaluate(
        ([key, data]) => localStorage.setItem(key, JSON.stringify(data)),
        [slot, save],
      );
      await page.goto("/survival.html");
      await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
    };

    // Observe the seeded lightning strike before positioning the test vat.
    await restore();
    let strike: number[] | undefined;
    await expect
      .poll(
        async () => {
          [strike] = burningCells(await saveNow());
          return strike;
        },
        { timeout: 15_000 },
      )
      .toBeDefined();
    if (!strike) throw new Error("Seed 52 did not produce a lightning fire.");
    const [x, y] = strike;
    const vatX = x + 1;
    const key = `${vatX},${y}`;
    const buildKey = y * 50 + vatX;
    expect(save.survival.builds[buildKey]).toBeUndefined();
    save.survival.builds[buildKey] = "jianzhu-0019";
    save.survival.myth.facilitiesByTile = {
      [key]: { id: "taiping_vat", water },
    };

    await restore();
    await expect(page.locator("#message")).toHaveText(message, {
      timeout: 15_000,
    });
    const saved = await readSave();
    expect(burningCells(saved)).toEqual([]);
    expect(saved.survival.myth.facilitiesByTile[key].water).toBe(water - 1);
    await page.reload();
    const restored = await saveNow();
    expect(restored.survival.myth.facilitiesByTile[key].water).toBe(water - 1);
  });
}
