import { launchSurvival } from "./launch";
import { expect, test } from "./browser-fixture";

const seed = "42";
// The generated south circle for seed 42; the hero starts one tile east.
const site = "shade_circle@0,4";
const enemyKey = `${site}:1`;

test("the Shadowed Stone Circle names its lynx and only triggers once", async ({
  page,
}, info) => {
  await page.clock.install();
  await page.addInitScript(() => {
    const observed = new WeakSet<HTMLCanvasElement>();
    const draw = CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage = new Proxy(draw, {
      apply(target, ctx: CanvasRenderingContext2D, args) {
        const source = args[0];
        const result = Reflect.apply(target, ctx, args);
        if (
          ctx.canvas.id === "game" &&
          source instanceof HTMLCanvasElement &&
          source.width === 18 &&
          source.height === 18 &&
          !observed.has(source)
        ) {
          observed.add(source);
          const pixels = source
            .getContext("2d")
            ?.getImageData(0, 0, 18, 18).data;
          let opaque = 0;
          let greenEye = false;
          for (let i = 0; pixels && i < pixels.length; i += 4) {
            if (!pixels[i + 3]) continue;
            opaque++;
            if (pixels[i] < 160 && pixels[i + 1] > 220 && pixels[i + 2] > 150)
              greenEye = true;
          }
          if (greenEye && opaque > 105) {
            ctx.canvas.dataset.lynxSilhouette = String(opaque);
          }
        }
        return result;
      },
    });
  });
  const enterSurvival = () =>
    launchSurvival(page);
  await page.goto("/");
  await enterSurvival();
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill(seed);
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toContainText(seed);
  await page.locator("#saveFarm").click();
  await page.goto("/");
  const key = await page.evaluate((seed) => {
    const key = Object.keys(localStorage).find(
      (entry) =>
        entry.includes("emberwood-survival-1") && entry.endsWith(`-${seed}`),
    );
    if (!key) throw new Error("Missing seed 42 checkpoint");
    const save = JSON.parse(localStorage.getItem(key)!);
    save.hero.x = 16 * 16 + 8;
    save.hero.y = 152 * 16 + 8;
    localStorage.setItem(key, JSON.stringify(save));
    localStorage.setItem("emberwood-auto-attack", "off");
    return key;
  }, seed);
  const readSave = () =>
    page.evaluate(
      (key) => JSON.parse(localStorage.getItem(key)!).survival,
      key,
    );
  const engage = async () => {
    await page.locator("#landmarkTarget").selectOption(site);
    await page.locator("#saveFarm").focus();
    await expect(page.locator("#mapCoordinates")).toHaveText("16, 152");
    await page.keyboard.press("e");
    // After navigation, the first frame sets the time origin. The next
    // frame consumes the buffered interaction before the enemy update.
    await page.clock.runFor(32);
  };

  await enterSurvival();
  await expect(
    page.locator(`#landmarkTarget option[value="${site}"]`),
  ).toHaveText("Shadowed Stone Circle · 15, 152");
  expect((await readSave()).encounterEnemies?.[enemyKey]).toBeUndefined();
  await expect(page.locator("#game")).not.toHaveAttribute(
    "data-lynx-silhouette",
    /.+/,
  );
  // Let discovery finish before freezing time. Keep both interactions and
  // the intervening screenshot independent of the runner's rendering speed.
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  await engage();
  await expect(page.locator("#message")).toHaveText(
    "A Shadow Lynx emerges from the stone circle.",
  );
  await expect(page.locator("#game")).toHaveAttribute(
    "data-lynx-silhouette",
    /.+/,
  );
  const after = await readSave();
  expect(after.encounterProgress.spent).toEqual([site]);
  expect(Object.keys(after.encounterEnemies)).toEqual([enemyKey]);
  expect(after.encounterEnemies[enemyKey].hp).toBeGreaterThan(0);
  expect(after.groundItems["15,152"].items["cailiao-0035"]).toBe(2);
  await page
    .locator("#game")
    .screenshot({ path: info.outputPath("stone-circle.png") });

  await page.goto("/");
  // Restore the same adjacent tile without changing the saved encounter.
  await page.evaluate((key) => {
    const save = JSON.parse(localStorage.getItem(key)!);
    save.hero.x = 16 * 16 + 8;
    save.hero.y = 152 * 16 + 8;
    localStorage.setItem(key, JSON.stringify(save));
  }, key);
  await enterSurvival();
  await engage();
  await expect(page.locator("#message")).toHaveText(/already[^.]*explor/i);
  await page.locator("#saveFarm").click();
  const afterReload = await readSave();
  expect(afterReload.encounterProgress.spent).toEqual([site]);
  expect(Object.keys(afterReload.encounterEnemies)).toEqual([enemyKey]);
  const spore = "cailiao-0035";
  expect(
    (afterReload.groundItems["15,152"]?.items[spore] ?? 0) +
      (afterReload.stock[spore] ?? 0),
  ).toBe(2);
});
