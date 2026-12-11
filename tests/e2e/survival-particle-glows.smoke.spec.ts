import { expect, test } from "./browser-fixture";

test("Survival draws additive ember sprites when the campfire is fueled", async ({
  page,
}) => {
  await page.clock.install();
  await page.goto("/survival.html?renderer=canvas");
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
  await page.locator("#saveFarm").click();
  await page.goto("/env.json");
  await page.evaluate(() => {
    const key = Object.keys(localStorage).find((id) =>
      /^emberwood-survival-1:g\d+-52$/.test(id),
    );
    if (!key) throw new Error("Missing test world");
    const save = JSON.parse(localStorage.getItem(key)!);
    save.survival.fuel = 40;
    save.survival.weather = { weatherId: "clear", remainingSec: 90 };
    localStorage.setItem(key, JSON.stringify(save));
  });
  await page.addInitScript(() => {
    const original = CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage = new Proxy(original, {
      apply(fn, ctx: CanvasRenderingContext2D, args: unknown[]) {
        const sprite = args[0];
        if (
          ctx.canvas.id === "game" &&
          ctx.globalCompositeOperation === "lighter" &&
          ctx.globalAlpha > 0 &&
          ctx.imageSmoothingEnabled &&
          sprite instanceof HTMLCanvasElement &&
          sprite.width === 32 &&
          sprite.height === 32 &&
          args.length === 5
        ) {
          Reflect.set(
            window,
            "particleGlows",
            (Reflect.get(window, "particleGlows") ?? 0) + 1,
          );
        }
        return Reflect.apply(fn, ctx, args);
      },
    });
  });
  await page.goto("/survival.html?renderer=canvas");
  await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
  await page.clock.runFor(650);
  const glows = await page.evaluate(
    () => Reflect.get(window, "particleGlows") ?? 0,
  );
  expect(glows).toBeGreaterThan(0);
});
