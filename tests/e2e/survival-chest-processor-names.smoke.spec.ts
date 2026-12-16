import { expect, test } from "./browser-fixture";

const slot = "emberwood-survival-1:g6-52";

test("Survival F1 identifies linked processor types before opening a chest", async ({
  page,
}) => {
  await page.goto("/survival.html");
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
  await page.locator("#saveFarm").click();
  await page.goto("/env.json");
  await page.evaluate((key) => {
    const state = JSON.parse(localStorage.getItem(key)!);
    Object.assign(state.survival.builds, {
      "804": "jianzhu-0012",
      "803": "jianzhu-0001",
      "802": "jianzhu-0015",
      "853": "jianzhu-0015",
      "753": "jianzhu-0017",
    });
    for (const id of ["802", "853", "753"]) {
      state.survival.facilityStates[id] = { hp: 0, progress: 0, stock: {} };
    }
    state.survival.facilityStates["804"] = {
      hp: 40,
      direction: "output",
      stock: { "cailiao-0001": 2 },
    };
    localStorage.setItem(key, JSON.stringify(state));
  }, slot);
  const details = page.getByRole("complementary", { name: "World details" });
  const row = (label: string) =>
    details
      .getByText(label, { exact: true })
      .locator("xpath=following-sibling::dd[1]");
  async function inspect() {
    await page.goto("/survival.html");
    await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
    const box = await page.locator("#game").boundingBox();
    if (!box) throw new Error("Missing Survival canvas");
    await page.mouse.move(
      box.x + (176 * box.width) / 384,
      box.y + box.height / 2,
    );
    await page.keyboard.press("F1");
    await expect(
      details.getByRole("heading", { name: /chest/i }),
    ).toBeVisible();
    await expect(page.locator("#storagePanel")).toBeHidden();
  }
  const savedChest = () =>
    page.evaluate((key) => {
      const { survival } = JSON.parse(localStorage.getItem(key)!);
      const chest = survival.facilityStates["804"];
      return { stock: chest.stock, direction: chest.direction };
    }, slot);
  const before = await savedChest();
  await inspect();
  await expect(row("Linked processors")).toHaveText("3");
  await expect(row("Processor types")).toHaveText(
    "Camp Kitchen · Automatic Charcoal Kiln ×2",
    { timeout: 2000 },
  );
  expect(await savedChest()).toEqual(before);

  await page.goto("/env.json");
  await page.evaluate((key) => {
    const state = JSON.parse(localStorage.getItem(key)!);
    Reflect.deleteProperty(state.survival.builds, "803");
    localStorage.setItem(key, JSON.stringify(state));
  }, slot);
  await inspect();
  await expect(row("Linked processors")).toHaveText("0");
  await expect(row("Processor types")).toHaveCount(0);
  await expect(row("Automation role")).toContainText("Output only");
});
