import { expect, test } from "./browser-fixture";

test("a sacred rope reveals the converted cedar ward radius and is spent only once", async ({
  page,
}) => {
  const title = page.locator('[data-ocid="title.survival_button"]');
  await page.goto("/");
  await title.click();
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
  await page.locator("#saveFarm").click();
  await page.goto("/");
  const slot = await page.evaluate(() => {
    const key = Object.keys(localStorage).find((id) =>
      /^emberwood-survival-1:g\d+-52$/.test(id),
    );
    if (!key) throw new Error("Seed 52 fixture was not saved");
    const checkpoint = JSON.parse(localStorage.getItem(key) ?? "null");
    checkpoint.hero = { x: 8 * 16 + 8, y: 15 * 16 + 8, hp: 6, dx: 1, dy: 0 };
    checkpoint.survival.plants = [["frost_pine", 9, 15, 2]];
    checkpoint.survival.stock["cailiao-0054"] = 2;
    checkpoint.survival.quickbar[1] = "cailiao-0054";
    localStorage.setItem(key, JSON.stringify(checkpoint));
    return key;
  });
  await title.click();
  await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
  await page.mouse.move(0, 0);
  await page.getByRole("button", { name: "2 · Shimenawa Rope ×2" }).click();
  await page.keyboard.press("e");
  const message = page.locator("#message");
  await expect(message).toHaveText(
    "Used 1 Shimenawa Rope. Shinboku Cedar wards a 5-tile radius.",
  );
  await expect(
    page.getByRole("button", { name: "2 · Shimenawa Rope ×1" }),
  ).toBeVisible();
  await page.keyboard.press("e");
  await expect(message).toHaveText(
    "Shinboku Cedar has no offering to exchange right now.",
  );
  await page.goto("/");
  await title.click();
  await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
  await page.locator("#saveFarm").click();
  const saved = await page.evaluate(
    (key) => JSON.parse(localStorage.getItem(key) ?? "null").survival,
    slot,
  );
  expect(saved.plants).toEqual(
    expect.arrayContaining([expect.arrayContaining(["shinboku_cedar", 9, 15])]),
  );
  expect(saved.stock["cailiao-0054"]).toBe(1);
});
