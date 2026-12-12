import { expect, test } from "./browser-fixture";

test("Survival loads an exposed camper, recovers at the fire and shows the forecast cold wave", async ({ page }) => {
  test.setTimeout(60_000);
  await page.clock.install();
  await page.goto("/");
  const start = page.locator('[data-ocid="title.survival_button"]');
  await start.click();
  await page.locator("#saveFarm").click();
  await page.goto("/");
  await page.evaluate(() => {
    const key = Object.keys(localStorage).find((id) => id.includes("emberwood-survival-1"))!;
    const data = JSON.parse(localStorage.getItem(key)!);
    data.survival.age = 3 * (120 + 72) + 1;
    data.survival.fuel = 120;
    data.survival.survivalCondition = {
      wetness: 90, temperature: 18, sanity: 12, tier: 3, warmCharge: 0, coldCharge: 0,
    };
    data.survival.stock["cailiao-0042"] = 1;
    Object.assign(data.hero, { x: 88, y: 264 });
    localStorage.setItem(key, JSON.stringify(data));
  });
  await start.click();
  await expect(page.locator("#survivalSeason")).toHaveText("Deep winter");
  await expect(page.locator("#survivalForecast")).toContainText("Cold wave (Day 4)");
  await expect(page.locator("#weatherLabel")).toContainText(/Cold wave|Blizzard/);
  await page.clock.runFor(8_000);
  await expect.poll(async () => {
    const value = await page.locator("#survivalVitals").textContent();
    return Number(value?.match(/Wetness (\d+)%/)?.[1] ?? 100);
  }).toBeLessThan(80);
  await expect.poll(async () => {
    const value = await page.locator("#survivalVitals").textContent();
    return Number(value?.match(/Temperature (\d+)%/)?.[1] ?? 0);
  }).toBeGreaterThan(25);
  await expect(page.locator("#survivalMindLayer")).not.toHaveAttribute("data-sanity-tier", "3");
  await expect.poll(async () => {
    const value = await page.locator("#thermalItems").textContent();
    return Number(value?.match(/Warm Stone (\d+)%/)?.[1] ?? 0);
  }).toBeGreaterThan(0);
});

test("Adventure HUD shows the first raid two days ahead from the seeded simulation", async ({ page }) => {
  await page.goto("/");
  await page.locator('[data-ocid="title.adventure_button"]').click();
  await page.getByRole("button", { name: "New Game", exact: true }).click();
  const condition = page.getByLabel("Survival condition");
  await expect(condition).toContainText("Mild season");
  await expect(condition).toContainText("Wetness 0%");
  await expect(condition).toContainText("In 2 days · Camp raid (Day 3)");
  await expect(condition).toContainText("Refuel the hearth");
});
