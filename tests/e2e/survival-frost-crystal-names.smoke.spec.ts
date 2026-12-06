import { expect, test } from "./browser-fixture";

test("Survival distinguishes Raw Frost Crystal ore from the chargeable Frost Crystal", async ({
  page,
}) => {
  test.setTimeout(85_000);
  await page.goto("/survival.html");
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await page.locator("#saveFarm").click();
  await page.goto("/env.json");
  const id = await page.evaluate(() => {
    const key = Object.keys(localStorage).find(
      (name) => name.includes("emberwood-survival-1") && name.endsWith("-52"),
    )!;
    const f = JSON.parse(localStorage.getItem(key)!);
    Object.assign(f.survival.stock, { "cailiao-0012": 2, "cailiao-0043": 1 });
    f.survival.packSlots = [];
    localStorage.setItem(key, JSON.stringify(f));
    return key;
  });
  await page.goto("/survival.html");
  await expect(page.locator("#thermalItems")).toContainText(
    /Frost Crystal \d+%/,
    { timeout: 15_000 },
  );
  await page.locator("#openPack").click();
  const cells = page.locator("#packStackSlots");
  await expect(
    cells.getByRole("button", { name: "Raw Frost Crystal ×2", exact: true }),
  ).toBeVisible();
  await expect(
    cells.getByRole("button", { name: "Frost Crystal ×1", exact: true }),
  ).toBeVisible();
  await page.locator("#closePack").click();
  await page.locator("#saveFarm").click();
  const saved = await page.evaluate(
    (key) => JSON.parse(localStorage.getItem(key)!).survival.stock,
    id,
  );
  expect(saved["cailiao-0012"]).toBe(2);
  expect(saved["cailiao-0043"]).toBe(1);
});
