import { expect, test } from "./browser-fixture";

test("Woodworking distinguishes a missing, distant and usable Research Table", async ({
  page,
}) => {
  const title = page.locator('[data-ocid="title.survival_button"]');
  const open = page.locator("#openTech");
  const close = page.locator("#closeTech");
  const workshop = page.locator('button[data-research="workshop"]');
  const herbalism = page.locator('button[data-research="herbalism"]');
  const checkBlocked = async (message: string) => {
    await expect(workshop).toBeDisabled();
    await expect(workshop).toHaveText(message, { timeout: 2500 });
    await expect(herbalism).toHaveText("Research required: Woodworking");
  };
  await page.goto("/");
  await title.click();
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#survivalPreset").selectOption("standard");
  await page.locator("#createWorld").click();
  await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");

  await open.click();
  await checkBlocked("Build a Research Table first");
  await close.click();
  await page.locator("#saveFarm").click();
  await page.goto("/");
  const key = await page.evaluate(() => {
    const key = Object.keys(localStorage).find(
      (entry) =>
        entry.startsWith("emberwood-survival-1") && entry.endsWith("-52"),
    );
    if (!key) throw new Error("Missing temporary Survival save");
    const file = JSON.parse(localStorage.getItem(key)!);
    file.survival.builds["15,16"] = "jianzhu-0008";
    localStorage.setItem(key, JSON.stringify(file));
    return key;
  });
  await title.click();
  await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
  await open.click();
  await checkBlocked("Move closer to the Research Table");
  await close.click();

  await page.goto("/");
  await page.evaluate((key) => {
    const file = JSON.parse(localStorage.getItem(key)!);
    file.survival.builds["6,17"] = "jianzhu-0008";
    Object.assign(file.survival.stock, {
      "cailiao-0001": 2,
      "cailiao-0002": 1,
      "cailiao-0014": 1,
      "cailiao-0008": 0,
    });
    localStorage.setItem(key, JSON.stringify(file));
  }, key);
  await title.click();
  await open.click();
  await expect(workshop).toHaveText("Research");
  await expect(workshop).toBeEnabled();
  await workshop.click();
  await expect(workshop).toHaveText("Researched");
  await expect(herbalism).toBeDisabled();
  await expect(herbalism).toHaveText("Need Silverleaf Leaves ×1 · Quartz ×1");
  const saved = await page.evaluate(
    (key) => JSON.parse(localStorage.getItem(key)!).survival,
    key,
  );
  expect(
    saved.research.filter((id: string) => id === "keji-0001"),
  ).toHaveLength(1);
  expect(saved.stock["cailiao-0001"] ?? 0).toBe(0);
  expect(saved.stock["cailiao-0002"] ?? 0).toBe(0);
  await page.reload();
  await open.click();
  await expect(workshop).toHaveText("Researched");
});
