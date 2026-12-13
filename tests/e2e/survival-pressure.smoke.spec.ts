import { expect, test } from "./browser-fixture";

test("Survival loads an exposed camper, recovers at the fire and shows the forecast cold wave", async ({ page }) => {
  test.setTimeout(90_000);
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
  // The simulation caps elapsed time per frame, so slower runners need more wall time.
  await expect.poll(async () => {
    const [vitals, tier, items] = await Promise.all([
      page.locator("#survivalVitals").textContent(),
      page.locator("#survivalMindLayer").getAttribute("data-sanity-tier"),
      page.locator("#thermalItems").textContent(),
    ]);
    return {
      drier: Number(vitals?.match(/Wetness (\d+)%/)?.[1] ?? 100) < 80,
      warmer: Number(vitals?.match(/Temperature (\d+)%/)?.[1] ?? 0) > 25,
      recovered: tier !== null && tier !== "3",
      stoneCharged: Number(items?.match(/Warm Stone (\d+)%/)?.[1] ?? 0) > 0,
    };
  }, { timeout: 30_000 }).toEqual({
    drier: true, warmer: true, recovered: true, stoneCharged: true,
  });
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
