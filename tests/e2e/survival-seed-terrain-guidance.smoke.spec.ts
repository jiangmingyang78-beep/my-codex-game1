import { expect, test } from "./browser-fixture";

const slot = "emberwood-survival-1:g6-52";
const cone = "cailiao-0028";

test("A Frostpine Cone distinguishes tilled ground from an occupied tile", async ({
  page,
}) => {
  test.setTimeout(105_000);
  await page.goto("/survival.html");
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  const coords = page.locator("#mapCoordinates");
  await expect(coords).toHaveText("5, 16");
  await page.locator("#saveFarm").click();

  await page.goto("/env.json");
  await page.evaluate(({ slot, cone }) => {
    const checkpoint = JSON.parse(localStorage.getItem(slot)!);
    const { survival } = checkpoint;
    survival.stock[cone] = 2;
    survival.quickbar[1] = cone;
    survival.plots["804"] = { crop: null, water: 0, growth: 0 };
    survival.plants.push(["snow_berry_bush", 4, 15, 0]);
    localStorage.setItem(slot, JSON.stringify(checkpoint));
  }, { slot, cone });
  await page.goto("/survival.html");
  await expect(coords).toHaveText("5, 16");
  const seed = page.locator("#quickSlots").getByRole("button", { name: /Frostpine Cone/ });
  await seed.click();
  await expect(seed).toHaveAttribute("aria-pressed", "true");
  const canvas = page.locator("#game");
  const click = async (dx: number, dy: number) => {
    const frame = (await canvas.boundingBox())!;
    await page.mouse.click(
      frame.x + ((192 + dx * 16) * frame.width) / 384,
      frame.y + ((112 + dy * 16) * frame.height) / 224,
      { button: "right" },
    );
  };
  const log = page.locator("#message");
  await click(-1, 0);
  await expect(log).toHaveText("Plant Frostpine Cone on snow, grass, or soil.");
  await click(0, -1); // The starter berry spot is reserved.
  await expect(log).toHaveText("Choose an empty tile for planting.");
  await click(-1, -1);
  await expect(log).toHaveText("A plant already grows here. Choose an empty tile.");
  await expect(seed).toHaveAccessibleName(/×2/);

  await page.locator("#saveFarm").click();
  const read = () => page.evaluate((key) => JSON.parse(localStorage.getItem(key)!).survival, slot);
  const before = await read();
  expect(before.stock[cone]).toBe(2);
  expect(before.plots["804"].crop).toBeNull();
  expect(before.plants).toContainEqual(
    expect.arrayContaining(["snow_berry_bush", 4, 15]),
  );

  await click(0, 1);
  await expect(seed).toHaveAccessibleName(/×1/);
  await page.locator("#saveFarm").click();
  const planted = await read();
  expect(planted.stock[cone]).toBe(1);
  expect(planted.plants.filter((row: unknown[]) =>
    row[0] === "frost_pine" && row[1] === 5 && row[2] === 17,
  )).toHaveLength(1);

  await page.goto("/survival.html");
  await expect(coords).toHaveText("5, 16");
  await expect(seed).toHaveAccessibleName(/×1/);
  await page.locator("#saveFarm").click();
  const restored = await read();
  expect(restored.stock[cone]).toBe(1);
  for (const [id, x, y] of [
    ["snow_berry_bush", 4, 15],
    ["frost_pine", 5, 17],
  ] as const) {
    expect(
      restored.plants.filter((row: unknown[]) =>
        row[0] === id && row[1] === x && row[2] === y && row[3] === 0,
      ),
    ).toHaveLength(1);
  }
});
