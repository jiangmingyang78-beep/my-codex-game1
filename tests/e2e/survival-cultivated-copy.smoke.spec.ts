import { expect, test } from "./browser-fixture";

const garden = [
  { id: "snow_berry_bush", name: "Snowberry Bush", x: 4, y: 15 },
  { id: "tundra_grass", name: "Tundra Toughgrass", x: 5, y: 15 },
  { id: "frost_herb_cluster", name: "Snow Herb Cluster", x: 6, y: 15 },
  { id: "mire_reed", name: "Ice Bog Reed", x: 4, y: 17 },
  { id: "glow_cap", name: "Frost Fungus", x: 6, y: 17 },
];

test("Cultivated plants use clear names in the inspect panel and hand feedback", async ({
  page,
}) => {
  await page.goto("/survival.html");
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  const coords = page.locator("#mapCoordinates");
  await expect(coords).toHaveText("5, 16");
  await page.locator("#saveFarm").click();
  await page.goto("/env.json");
  const slot = "emberwood-survival-1:g6-52";
  const before = await page.evaluate(({ garden, slot }) => {
    const state = JSON.parse(localStorage.getItem(slot)!);
    state.survival.weather = { weatherId: "clear", remainingSec: 90 };
    state.survival.plants = garden.map(({ id, x, y }) => [id, x, y, 1, 0, 1]);
    localStorage.setItem(slot, JSON.stringify(state));
    return state.survival.stock;
  }, { garden, slot });

  await page.goto("/survival.html");
  await expect(coords).toHaveText("5, 16");
  const canvas = page.locator("#game");
  const box = (await canvas.boundingBox())!;
  for (const { x, y, name } of garden) {
    await page.mouse.move(
      box.x + box.width * (192 + (x - 5) * 16) / 384,
      box.y + box.height * (112 + (y - 16) * 16) / 224,
    );
    await page.keyboard.press("F1");
    const details = page.getByRole("complementary", { name: "World details" });
    await expect(details.getByRole("heading", { name, exact: true })).toBeVisible();
    await page.keyboard.press("Escape");
    await page.keyboard.down("e");
    try {
      await expect(page.locator("#message")).toHaveText(name + " is still growing.");
    } finally {
      await page.keyboard.up("e");
    }
  }
  await page.locator("#saveFarm").click();
  const after = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!).survival, slot);
  expect(after.stock).toEqual(before);
  for (const { id, x, y } of garden) {
    const plants = after.plants.filter((plant: [string, number, number]) => plant[1] === x && plant[2] === y);
    expect(plants.map((plant: unknown[]) => plant.slice(0, 4))).toEqual([[id, x, y, 1]]);
  }
});
