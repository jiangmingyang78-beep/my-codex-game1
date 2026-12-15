import { expect, test } from "./browser-fixture";

const slot = "emberwood:forest-edge:v1";

test("Forest fence and ripe forage paint at their original tile centers after reload", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => {
    const seen = { fence: [] as number[][], buds: [] as number[][] };
    Reflect.set(window, "gardenCenters", seen);
    const rect = CanvasRenderingContext2D.prototype.fillRect;
    CanvasRenderingContext2D.prototype.fillRect = function (x, y, w, h) {
      if (this.canvas.parentElement?.classList.contains("forest-map")) {
        if (this.fillStyle === "#3f3e32" && x === 305 && y === 225) {
          seen.fence.length = 0;
          seen.buds.length = 0;
        }
        if (this.fillStyle === "#856442" && w === 3 && h === 12)
          seen.fence.push([x, y]);
        if (
          w === 2 &&
          h === 2 &&
          (this.fillStyle === "#c9cf90" || this.fillStyle === "#cb746b")
        )
          seen.buds.push([x, y]);
      }
      return rect.call(this, x, y, w, h);
    };
  });
  await page.goto("/forest-edge.html");
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByText("Progress saved on this device.")).toBeVisible();
  const sample = () =>
    page.evaluate(() => Reflect.get(window, "gardenCenters"));
  expect(await sample()).toEqual({ fence: [], buds: [] });

  await page.goto("/env.json");
  await page.evaluate((slot) => {
    const save = JSON.parse(localStorage.getItem(slot)!);
    save.fence = true;
    save.plants.fern = { age: 1, ready: 1 };
    save.plants.berry = { age: 2, ready: 1 };
    localStorage.setItem(slot, JSON.stringify(save));
  }, slot);
  await page.goto("/forest-edge.html");
  await expect.poll(sample).toEqual({
    fence: [
      [294, 207],
      [310, 207],
      [326, 207],
      [342, 207],
      [358, 207],
    ],
    buds: [
      [290, 131],
      [293, 132],
      [296, 133],
      [299, 131],
      [370, 147],
      [373, 148],
      [376, 149],
      [379, 147],
      [382, 148],
    ],
  });
});
