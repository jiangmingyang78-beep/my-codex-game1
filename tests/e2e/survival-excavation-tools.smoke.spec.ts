import { expect, test } from "./browser-fixture";

test("Buried Waystation lists both tools and accepts a carried Vajra Rod", async ({
  page,
}) => {
  test.setTimeout(110_000);
  const title = page.locator('[data-ocid="title.survival_button"]');
  const message = page.locator("#message");
  const site = "buried_waystation@0,-2";
  const marker = page.locator(`#landmarkTarget option[value="${site}"]`);
  await page.addInitScript(() => {
    const saved = { cue: false, excavated: false };
    Reflect.set(window, "testWaystationAppearance", saved);
    const text = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (...args) {
      if (
        this.canvas.id === "game" &&
        args[0] === "E" &&
        args[1] === 424 &&
        args[2] === -838
      )
        saved.cue = true;
      return text.apply(this, args);
    };
    const rect = CanvasRenderingContext2D.prototype.fillRect;
    CanvasRenderingContext2D.prototype.fillRect = function (
      x,
      y,
      width,
      height,
    ) {
      if (
        this.canvas.id === "game" &&
        this.fillStyle === "#686265" &&
        x >= 418 &&
        x <= 430 &&
        y >= -836 &&
        y <= -822 &&
        width === 2 &&
        height === 2
      )
        saved.excavated = true;
      return rect.call(this, x, y, width, height);
    };
  });
  await page.goto("/");
  await title.click();
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("42");
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toContainText("42");
  await page.locator("#saveFarm").click();
  await page.goto("/");
  const key = await page.evaluate(() => {
    const slot = Object.keys(localStorage).find((k) =>
      /^emberwood-survival-1:g\d+-42$/.test(k),
    )!;
    const save = JSON.parse(localStorage.getItem(slot)!);
    Object.assign(save.hero, { x: 26 * 16 + 8, y: -52 * 16 + 8 });
    save.survival.stock["gongju-0007"] = 0;
    save.survival.stock["gongju-0008"] = 0;
    save.survival.quickbar.fill(null);
    localStorage.setItem(slot, JSON.stringify(save));
    return slot;
  });
  const enter = async () => {
    await title.click();
    await expect(marker).toHaveText("Buried Waystation · 26, -52");
  };
  const read = () =>
    page.evaluate((slot) => {
      const { survival } = JSON.parse(localStorage.getItem(slot)!);
      return {
        dug: survival.encounterProgress.spent.includes(
          "buried_waystation@0,-2",
        ),
        resin: survival.stock["cailiao-0026"] ?? 0,
        pickaxe: survival.stock["gongju-0007"] ?? 0,
        rod: survival.stock["gongju-0008"] ?? 0,
      };
    }, key);

  const appearance = () =>
    page.evaluate(() => Reflect.get(window, "testWaystationAppearance"));
  await enter();
  await expect.poll(appearance).toEqual({ cue: true, excavated: false });
  await page.keyboard.press("e");
  await expect(message).toHaveText(
    "Excavation requires a Copper Pickaxe or Vajra Rod. Research Copperworking to craft the pickaxe.",
  );
  const before = await read();
  expect(before).toMatchObject({ dug: false, pickaxe: 0, rod: 0 });
  await page.goto("/");
  await page.evaluate((slot) => {
    const save = JSON.parse(localStorage.getItem(slot)!);
    save.survival.stock["gongju-0008"] = 1;
    localStorage.setItem(slot, JSON.stringify(save));
  }, key);
  await enter();
  await page.keyboard.press("e");
  await expect(message).toContainText("The trail tally is still legible.");
  const after = { dug: true, resin: before.resin + 2, pickaxe: 0, rod: 1 };
  await expect.poll(read, { timeout: 12_000 }).toEqual(after);
  await page.goto("/");
  await enter();
  await page.keyboard.press("e");
  await expect(message).toHaveText("Already explored: Buried Waystation.");
  await expect.poll(appearance).toEqual({ cue: false, excavated: true });
  expect(await read()).toEqual(after);
});
