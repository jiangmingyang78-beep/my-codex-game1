import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("Survival keeps its blizzard and enemy telegraph when screen shake is switched off", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.addInitScript(() => {
    const probe = { snow: 0, lastSnow: 0, tells: 0 };
    Reflect.set(window, "survivalWeatherProbe", probe);
    const fillRect = CanvasRenderingContext2D.prototype.fillRect;
    CanvasRenderingContext2D.prototype.fillRect = function (x, y, w, h) {
      if (this.canvas.id === "game") {
        if (
          w === this.canvas.width &&
          h === this.canvas.height &&
          this.fillStyle === "#9bb8e1"
        ) {
          probe.lastSnow = probe.snow;
          probe.snow = 0;
        }
        if (this.fillStyle === "#dcecff" && h === 1 && (w === 4 || w === 5))
          probe.snow++;
      }
      return fillRect.call(this, x, y, w, h);
    };
    const stroke = CanvasRenderingContext2D.prototype.stroke;
    CanvasRenderingContext2D.prototype.stroke = function (
      ...args: Parameters<typeof stroke>
    ) {
      if (this.canvas.id === "game" && this.strokeStyle === "#ff985f")
        probe.tells++;
      return stroke.apply(this, args);
    };
  });

  const survival = page.locator('[data-ocid="title.survival_button"]');
  await page.goto("/");
  await survival.click();
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toContainText("52");
  await page.locator("#saveFarm").click();
  await page.goto("/");
  await page.evaluate(() => {
    const key = Object.keys(localStorage).find(
      (entry) =>
        entry.includes("emberwood-survival-1") && entry.endsWith("-52"),
    );
    if (!key) throw new Error("Survival fixture save is missing");
    const save = JSON.parse(localStorage.getItem(key)!);
    Object.assign(save.hero, { x: 88, y: 264, hp: 6 });
    Object.assign(save.survival, {
      age: 160,
      peacefulNight: false,
      cozyMode: false,
      weather: { weatherId: "blizzard", remainingSec: 100 },
      raid: {
        day: 1,
        stage: "active",
        warning: 3,
        budget: 1,
        remaining: 0,
        retryAt: 0,
      },
      raiders: [
        { id: "frost_crow", x: 136, y: 264, hp: 3, raidApproachReached: true },
      ],
    });
    localStorage.setItem(key, JSON.stringify(save));
    localStorage.setItem("emberwood-auto-attack", "off");
  });
  await survival.click();
  await expect(page.locator("#weatherLabel")).toHaveText(
    "White Abyss Blizzard",
  );
  const shake = page.locator("#shake");
  const motion = page.getByRole("button", { name: "Reduced motion" });
  const read = (key: "lastSnow" | "tells") =>
    page.evaluate(
      (key) => Reflect.get(window, "survivalWeatherProbe")[key] as number,
      key,
    );
  await expect(shake).toHaveAttribute("aria-pressed", "true");
  await expect.poll(() => read("lastSnow")).toBeGreaterThan(30);
  await expect.poll(() => read("tells")).toBeGreaterThan(0);
  const tellsWithShake = await read("tells");
  await shake.click();
  await expect(shake).toHaveAttribute("aria-pressed", "false");
  await expect.poll(() => read("lastSnow")).toBeGreaterThan(30);
  await expect.poll(() => read("tells")).toBeGreaterThan(tellsWithShake);
  const tells = await read("tells");
  await motion.click();
  await expect(motion).toHaveAttribute("aria-pressed", "true");
  await expect.poll(() => read("lastSnow")).toBeLessThanOrEqual(30);
  expect(await read("lastSnow")).toBeGreaterThan(0);
  await expect.poll(() => read("tells")).toBeGreaterThan(tells);
  await page.reload();
  await expect(motion).toHaveAttribute("aria-pressed", "true");
});

for (const flashes of [true, false]) {
  test(`Adventure blizzard lightning stays near the sky edge with flashes ${flashes ? "on" : "off"}`, async ({
    page,
  }) => {
    test.setTimeout(45_000);
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.addInitScript((enabled) => {
      localStorage.setItem(
        "emberwood-torch:feedback:v1",
        JSON.stringify({ heroFlashes: enabled }),
      );
    }, flashes);
    await restore(page, { elapsed: 310, weather: "blizzard" }, false);
    await page.evaluate(() => {
      const stats = { styles: [] as number[], maxBottom: 0, maxWidth: 0 };
      Reflect.set(window, "stormProbe", stats);
      const graphics = Reflect.get(window, "Phaser").GameObjects.Graphics
        .prototype;
      const trackedColors = [0x6c9ecd, 0xdcefff, 0x80a4c6];
      const active = new WeakSet<object>();
      const fillStyle = graphics.fillStyle;
      graphics.fillStyle = function (color: number, alpha: number) {
        active.delete(this);
        if (trackedColors.includes(color)) {
          active.add(this);
          if (!stats.styles.includes(color)) stats.styles.push(color);
        }
        return fillStyle.call(this, color, alpha);
      };
      const fillRect = graphics.fillRect;
      graphics.fillRect = function (
        x: number,
        y: number,
        w: number,
        h: number,
      ) {
        if (active.has(this)) {
          stats.maxBottom = Math.max(stats.maxBottom, y + h);
          stats.maxWidth = Math.max(stats.maxWidth, w);
        }
        return fillRect.call(this, x, y, w, h);
      };
    });
    await button(page, "Continue Game").click();
    const read = () => page.evaluate(() => Reflect.get(window, "stormProbe"));
    const expected = flashes ? [0x6c9ecd, 0xdcefff] : [0x80a4c6];
    await expect
      .poll(async () => (await read()).styles, { timeout: 19_000 })
      .toEqual(expected);
    const stats = await read();
    expect(stats.maxBottom).toBeGreaterThan(0);
    expect(stats.maxBottom).toBeLessThanOrEqual(34);
    expect(stats.maxWidth).toBeLessThanOrEqual(flashes ? 4 : 1);
  });
}
