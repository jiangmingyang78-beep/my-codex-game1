import { createHash } from "node:crypto";
import { expect, test } from "./browser-fixture";

test("The four completed hearth fixtures paint the same rectangles from a real seed 52 save", async ({
  page,
}) => {
  await page.goto("/survival.html");
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
  await page.locator("#saveFarm").click();
  await page.goto("/env.json");
  await page.evaluate(() => {
    const slot = Object.keys(localStorage).find((key) =>
      /^emberwood-survival-1:g\d+-52$/.test(key),
    );
    if (!slot) throw new Error("Missing test world checkpoint");
    const save = JSON.parse(localStorage.getItem(slot) ?? "null");
    save.survival.campProjects = {
      windHearth: { stone: 6, wood: 2 },
      kiln: { stone: 5, clay: 2 },
      dryingRack: { wood: 4, fiber: 2 },
      watchPyre: { wood: 6, copper: 2, ember_dust: 1 },
      stoker: { iron: 3, coal: 3, ember_dust: 2 },
    };
    localStorage.setItem(slot, JSON.stringify(save));
  });
  await page.addInitScript(() => {
    const colors = new Set([
      "#51494b",
      "#bcad99",
      "#5f4945",
      "#a67454",
      "#b88e71",
      "#302c32",
      "#745640",
      "#c1a079",
      "#879c68",
      "#b5bd83",
      "#545667",
      "#bc986d",
      "#b38b60",
    ]);
    const calls = new Set<string>();
    Reflect.set(window, "g119HearthPaint", calls);
    const fillRect = CanvasRenderingContext2D.prototype.fillRect;
    CanvasRenderingContext2D.prototype.fillRect = function (x, y, w, h) {
      if (
        this.canvas.id === "game" &&
        x >= 65 &&
        x <= 132 &&
        y >= 250 &&
        y <= 278 &&
        colors.has(String(this.fillStyle))
      )
        calls.add([this.fillStyle, x, y, w, h].join(":"));
      return fillRect.call(this, x, y, w, h);
    };
  });
  await page.goto("/survival.html?renderer=canvas");
  await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
  const traced = () =>
    page.evaluate(() => [...Reflect.get(window, "g119HearthPaint")]);
  await expect
    .poll(traced, { timeout: 10_000 })
    .toEqual(
      expect.arrayContaining([
        "#51494b:97:262:5:3",
        "#5f4945:84:258:12:8",
        "#745640:117:254:2:13",
        "#b38b60:98:261:5:2",
      ]),
    );
  const rectangles = await traced();
  expect(rectangles).toHaveLength(30);
  console.log(
    `fixture-rectangles ${createHash("sha256").update(JSON.stringify(rectangles)).digest("hex")}`,
  );
});
