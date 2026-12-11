import { expect, test } from "./browser-fixture";

test("Grain Mill F1 reports missing wheat and warns when the running batch cannot fit locally", async ({
  page,
}) => {
  await page.goto("/survival.html");
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toContainText("52");
  await page.locator("#saveFarm").click();
  await page.goto("/env.json");
  const slot = "emberwood-survival-1:g6-52";
  await page.evaluate((key) => {
    const save = JSON.parse(localStorage.getItem(key)!);
    const { survival } = save;
    survival.peacefulNight = true;
    survival.builds["856"] = "jianzhu-0016";
    survival.facilityStates["856"] = { hp: 80, progress: 0, stock: {} };
    localStorage.setItem(key, JSON.stringify(save));
  }, slot);
  const inspect = async () => {
    await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
    const canvas = (await page.locator("#game").boundingBox())!;
    await page.mouse.move(
      canvas.x + (208 * canvas.width) / 384,
      canvas.y + (128 * canvas.height) / 224,
    );
    await page.keyboard.press("F1");
    const details = page.getByRole("complementary", { name: "World details" });
    await expect(details).toContainText("Grain Mill");
    return details;
  };

  await page.goto("/survival.html");
  await expect(await inspect()).toContainText("Need Wheat ×1");
  await page.keyboard.press("Escape");
  await page.goto("/env.json");
  await page.evaluate((key) => {
    const save = JSON.parse(localStorage.getItem(key)!);
    save.survival.facilityStates["856"].stock = {
      "cailiao-0004": 98,
      "cailiao-0006": 1,
    };
    localStorage.setItem(key, JSON.stringify(save));
  }, slot);
  await page.goto("/survival.html");
  await expect(await inspect()).toContainText(
    "Processing · Room for 1 of 2 in this machine",
  );
  await expect(
    page.getByRole("complementary", { name: "World details" }),
  ).toContainText("Output blocked · Collect at machine", { timeout: 20000 });
  await page.keyboard.press("Escape");
  await page.locator("#saveFarm").click();
  const after = await page.evaluate(
    (key) =>
      JSON.parse(localStorage.getItem(key)!).survival.facilityStates["856"],
    slot,
  );
  expect(after.stock).toEqual({ "cailiao-0004": 98 });
  expect(after.job).toBe("ready");
});
