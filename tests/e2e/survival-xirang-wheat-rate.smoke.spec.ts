import { expect, test } from "./browser-fixture";

test("Winter wheat inspection uses the actual Xirang soil growth floor", async ({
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
    const slot = Object.keys(localStorage).find((k) =>
      /^emberwood-survival-1:g\d+-52$/.test(k),
    );
    if (!slot) throw new Error("Missing disposable world.");
    const file = JSON.parse(localStorage.getItem(slot) ?? "null");
    const state = file.survival;
    state.age = 4 * 192 + 20;
    state.winterDay = 5;
    state.dawnWeatherShift = 0;
    state.weather = { weatherId: "clear", remainingSec: 70 };
    state.peacefulNight = true;
    state.plots["804"] = { crop: "zuowu-0001", growth: 0, water: 35 };
    state.plots["803"] = { crop: "zuowu-0001", growth: 0, water: 35 };
    state.myth.xirangTiles = { "4,16": true };
    localStorage.setItem(slot, JSON.stringify(file));
    return slot;
  });
  await page.goto("/survival.html");
  await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
  const canvas = await page.locator("#game").boundingBox();
  if (!canvas) throw new Error("Missing Survival canvas.");
  const details = page.getByRole("complementary", { name: "World details" });
  const row = (label: string) =>
    details
      .locator("dt", { hasText: new RegExp(`^${label}$`) })
      .locator("xpath=following-sibling::dd[1]");
  async function inspect(offset: number) {
    await page.mouse.move(
      canvas.x + (offset * canvas.width) / 384,
      canvas.y + canvas.height / 2,
    );
    await page.keyboard.press("F1");
    await expect(details).toContainText("Wheat Plant");
    await expect(row("Weather")).toHaveText(/Clear Breeze ×0\.55$/);
    const time = Number(
      (await row("Growth remaining").innerText()).match(/^~(\d+) s/)?.[1],
    );
    return time;
  }
  const treated = await inspect(176);
  await expect(row("Xirang soil")).toHaveText("Winter growth floor ×0.75");
  expect(treated).toBeLessThanOrEqual(25);
  await page.keyboard.press("Escape");
  const untreated = await inspect(160);
  await expect(row("Xirang soil")).toHaveCount(0);
  expect(untreated).toBeGreaterThan(treated);
  await page.keyboard.press("Escape");
  await page.locator("#saveFarm").click();
  const values = await page.evaluate(
    (key) => JSON.parse(localStorage.getItem(key) ?? "null").survival,
    key,
  );
  expect(values.age).toBeGreaterThan(4 * 192 + 20);
  expect(values.plots["804"].growth).toBeGreaterThan(0);
  expect(values.plots["804"].growth / values.plots["803"].growth).toBeCloseTo(
    0.75 / 0.55,
    5,
  );
});
