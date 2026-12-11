import {
  deserializeWorld,
  packSparse,
  serializeWorld,
} from "../../src/frontend/src/core/rleSaveCodec";
import { expect, test } from "./browser-fixture";

test("warm-season blizzard delays the shelter thaw; clear weather melts once", async ({
  page,
}) => {
  const slot = "emberwood-survival-1:g6-52";
  const cell = "856";
  const tile = "6,17";
  const read = () =>
    page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), slot);
  await page.goto("/survival.html");
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
  await page.locator("#saveFarm").click();
  const fixture = await read();
  fixture.survival.age = 6 * 192 + 32;
  fixture.survival.peacefulNight = true;
  fixture.survival.builds[cell] = "jianzhu-0018";
  fixture.survival.myth.facilitiesByTile = {
    [tile]: {
      id: "kamakura_dome",
      embersUntilAgeSec: fixture.survival.age + 60,
    },
  };
  const grid = deserializeWorld(fixture.worldGrid);
  grid.terrain = packSparse([[6, 17, 6]]);
  const enter = async (weatherId: string) => {
    await page.goto("/env.json");
    fixture.survival.weather = { weatherId, remainingSec: 90 };
    await page.evaluate(
      ([key, data]) => localStorage.setItem(key, JSON.stringify(data)),
      [slot, serializeWorld(fixture, grid)],
    );
    await page.goto("/survival.html");
    await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
  };

  await enter("blizzard");
  const box = (await page.locator("#game").boundingBox())!;
  await page.mouse.move(
    box.x + (208 * box.width) / 384,
    box.y + (128 * box.height) / 224,
  );
  await page.keyboard.press("F1");
  const details = page.getByRole("complementary", { name: "World details" });
  await expect(details).toContainText("Kamakura Snow Shelter");
  await expect(details).toContainText("Thaws when the blizzard ends");
  await page.keyboard.press("Escape");
  await page.locator("#saveFarm").click();
  expect((await read()).survival.myth.facilitiesByTile[tile]?.id).toBe(
    "kamakura_dome",
  );

  const coal = "cailiao-0003";
  const totalCoal = (world: Awaited<ReturnType<typeof read>>["survival"]) =>
    (world.stock[coal] ?? 0) + (world.groundItems[cell]?.items[coal] ?? 0);
  const finalCount = totalCoal(fixture.survival) + 1;
  await enter("clear");
  await expect(page.locator("#message")).toContainText("The Kamakura melted");
  await expect
    .poll(async () => totalCoal((await read()).survival))
    .toBe(finalCount);
  const melted = (await read()).survival;
  expect(melted.builds[cell]).toBeUndefined();
  expect(melted.myth.facilitiesByTile?.[tile]).toBeUndefined();
  await page.reload();
  await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
  await page.locator("#saveFarm").click();
  const restored = (await read()).survival;
  expect(restored.builds[cell]).toBeUndefined();
  expect(totalCoal(restored)).toBe(finalCount);
});
