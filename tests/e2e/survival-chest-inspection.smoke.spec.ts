import { expect, test } from "./browser-fixture";

test("Survival F1 shows the chest's occupied item types before opening it", async ({
  page,
}) => {
  await page.goto("/survival.html");
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
  await page.locator("#saveFarm").click();
  await page.goto("/env.json");
  const key = await page.evaluate(() => {
    const key = Object.keys(localStorage).find((id) =>
      /^emberwood-survival-1:g\d+-52$/.test(id),
    );
    if (!key) throw new Error("Missing disposable seed 52 checkpoint");
    const doc = JSON.parse(localStorage.getItem(key) ?? "null");
    doc.survival.builds["804"] = "jianzhu-0012";
    doc.survival.facilityStates["804"] = {
      hp: 37,
      direction: "input",
      stock: { "cailiao-0001": 4, "cailiao-0002": 2 },
    };
    doc.survival.stock["cailiao-0001"] = 5;
    localStorage.setItem(key, JSON.stringify(doc));
    return key;
  });
  await page.goto("/survival.html");
  const details = page.getByRole("complementary", { name: "World details" });
  const types = details
    .getByText("Item types", { exact: true })
    .locator("xpath=following-sibling::dd[1]");
  const chestPoint = async () => {
    const box = await page.locator("#game").boundingBox();
    if (!box) throw new Error("Missing Survival canvas");
    return { x: box.x + (176 * box.width) / 384, y: box.y + box.height / 2 };
  };
  const hoverChest = async () => {
    const { x, y } = await chestPoint();
    await page.mouse.move(x, y);
  };
  const openChest = async () => {
    const { x, y } = await chestPoint();
    await page.mouse.click(x, y);
    await expect(page.locator("#storagePanel")).toBeVisible();
  };
  const closeChest = async () => {
    await page.locator("#closePack").click();
    // The asynchronous dialog close event restores the playable phase.
    await expect(page.locator("#openPack")).toBeFocused();
  };
  const assertTypes = async (count: number) => {
    await hoverChest();
    await page.keyboard.press("F1");
    await expect(
      details.getByRole("heading", { name: /chest/i }),
    ).toBeVisible();
    await expect(details).toContainText("37 / 40");
    await expect(types).toHaveText(`${count} / 12 · Up to 99 each`);
    await expect(page.locator("#storagePanel")).toBeHidden();
    await page.keyboard.press("Escape");
    await expect(details).toBeHidden();
  };
  await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
  await assertTypes(2);

  // Adding Wood to an existing stack does not occupy another item type.
  await openChest();
  await page
    .locator('#packStackSlots button[data-lookup-item="wood"]')
    .click({ modifiers: ["Shift"] });
  await expect(
    page.locator('#storageSlots [data-storage-item="wood"]'),
  ).toHaveText(/Wood ×9/);
  await closeChest();
  await assertTypes(2);

  await openChest();
  await page.locator('#storageSlots [data-storage-item="stone"]').click();
  await closeChest();
  await assertTypes(1);

  await page.reload();
  await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
  await assertTypes(1);
  await openChest();
  await page.locator('#storageSlots [data-storage-item="wood"]').click();
  await closeChest();
  await assertTypes(0);
  const stock = await page.evaluate((key) => {
    const saved = JSON.parse(localStorage.getItem(key) ?? "null").survival;
    return {
      chest: saved.facilityStates["804"].stock,
      wood: saved.stock["cailiao-0001"],
    };
  }, key);
  expect(stock).toEqual({ chest: {}, wood: 9 });
});
