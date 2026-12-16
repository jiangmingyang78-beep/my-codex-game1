import { expect, test } from "./browser-fixture";

const key = "emberwood-survival-1:g6-52";
const plants = [
  {
    dx: -1,
    id: "snow_berry_bush",
    stage: 1,
    stump: false,
    label: "Young Snowberry Bush",
  },
  {
    dx: 0,
    id: "snow_berry_bush",
    stage: 2,
    stump: false,
    label: "Snowberry Bush",
  },
  {
    dx: 1,
    id: "dushuo_peach",
    stage: 2,
    stump: true,
    label: "Dushuo Peach stump",
  },
];

test("Survival hover names a young plant, mature plant and stump clearly", async ({
  page,
}) => {
  await page.goto("/survival.html");
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
  await page.locator("#saveFarm").click();
  await page.goto("/env.json");
  await page.evaluate(
    ({ key, plants }) => {
      const save = JSON.parse(localStorage.getItem(key)!);
      save.survival.plants = plants.map(({ dx, id, stage, stump }) => [
        id,
        5 + dx,
        15,
        stage,
        0,
        1,
        stump,
      ]);
      save.survival.weather = { weatherId: "clear", remainingSec: 90 };
      localStorage.setItem(key, JSON.stringify(save));
    },
    { key, plants },
  );
  await page.addInitScript(() => {
    const fillText = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (...args) {
      if (this.canvas.id === "game" && this.textAlign === "left")
        Reflect.set(window, "mostRecentTileLabel", args[0]);
      return fillText.apply(this, args);
    };
  });
  await page.goto("/survival.html");
  await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
  const box = await page.locator("#game").boundingBox();
  if (!box) throw new Error("Missing Survival canvas");
  for (const { dx, label } of plants) {
    await page.mouse.move(
      box.x + (box.width * (192 + dx * 16)) / 384,
      box.y + (box.height * 96) / 224,
    );
    await expect
      .poll(() =>
        page.evaluate(() => Reflect.get(window, "mostRecentTileLabel")),
      )
      .toBe(label);
  }
});
