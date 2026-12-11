import { expect, test } from "./browser-fixture";

const key = "emberwood:forest-edge:v1";

test("Only the richer split channel draws a bird during the exact feeding window", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => {
    const sites = { west: "422,239", east: "454,303", main: "502,255" };
    const seen = new Set<string>();
    let drewDrift = false;
    const fillRect = CanvasRenderingContext2D.prototype.fillRect;
    CanvasRenderingContext2D.prototype.fillRect = function (x, y, w, h) {
      const forest =
        this.canvas.parentElement?.classList.contains("forest-map");
      if (forest && this.fillStyle === "#6d6450" && x === 413 && y === 247)
        drewDrift = true;
      if (forest && this.fillStyle === "#edd8a6" && w === 7 && h === 2) {
        for (const [site, xy] of Object.entries(sites))
          if (xy === `${x},${y}`) seen.add(site);
      }
      return fillRect.call(this, x, y, w, h);
    };
    Reflect.set(window, "readBayBirds", () => (drewDrift ? [...seen] : null));
  });
  await page.goto("/forest-edge.html");
  await expect(page.getByRole("region", { name: "Expedition map" })).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByText("Progress saved on this device.")).toBeVisible();
  const readBirds = () =>
    page.evaluate(() => Reflect.get(window, "readBayBirds")());
  const checkpoint = async (minute: number) => {
    await page.evaluate(
      ({ key, minute }) => {
        const state = JSON.parse(localStorage.getItem(key)!);
        Object.assign(state, {
          day: 10,
          minute,
          player: { x: 26, y: 15 },
          night: null,
        });
        Object.assign(state.water.bay, {
          laid: 7,
          shape: "split",
          valve: "gather",
          load: 3,
        });
        localStorage.setItem(key, JSON.stringify(state));
      },
      { key, minute },
    );
    await page.reload();
    await expect(
      page.getByRole("heading", { name: "Forest Edge" }),
    ).toBeVisible();
    await expect(page.locator(".forest-map canvas")).toBeVisible();
  };
  for (const [minute, expected] of [
    [449, []],
    [450, ["west"]],
    [845, ["west"]],
    [846, []],
  ] as const) {
    await checkpoint(minute);
    await expect.poll(readBirds).toEqual(expected);
  }
  await checkpoint(450);
  await page
    .getByRole("button", { name: "Inspect the drift line and animal signs" })
    .click();
  await expect(page.locator(".forest-log")).toContainText(
    "Birds feed along the shore",
  );
  const collect = page.getByRole("button", {
    name: "Collect return-flow food · 2 food",
  });
  await collect.click();
  await expect(page.locator(".forest-log")).toHaveText(
    "You gathered 2 food along the drift line.",
  );
  await page.reload();
  await expect(collect).toHaveCount(0);
  await expect.poll(readBirds).toEqual([]);
});
