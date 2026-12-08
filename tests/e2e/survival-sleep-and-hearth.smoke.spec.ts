import { type Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

type Scenario = "sleep" | "raid" | "raidDawn" | "bread" | "healing";

async function campAtNight(
  page: Page,
  scenario: Scenario,
  sleepHealth?: number,
) {
  const title = () => page.locator('[data-ocid="title.survival_button"]');
  await page.goto("/");
  await title().click();
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toContainText("52");
  await page.locator("#saveFarm").click();
  const key = await page.evaluate(() => {
    const key = Object.keys(localStorage).find(
      (entry) => entry.includes("emberwood-survival-1") && entry.endsWith("-52"),
    );
    if (!key) throw new Error("Missing temporary Survival save");
    return key;
  });
  await page.goto("/");
  await page.evaluate(({ key, scenario, sleepHealth }) => {
    const file = JSON.parse(localStorage.getItem(key) ?? "null");
    const { survival } = file;
    file.hero.hp =
      sleepHealth ?? (scenario === "bread" ? 6 : scenario === "healing" ? 2 : 3);
    survival.hunger = 80;
    survival.peacefulNight = false;
    survival.cozyMode = false;
    survival.age = scenario === "raidDawn" ? 190 : 160;
    survival.winterDay = 1;
    survival.dawnWeatherShift = 0;
    survival.fuel = 90;
    survival.weather = { weatherId: "clear", remainingSec: 100 };
    survival.builds["804"] = "jianzhu-0007";
    survival.plots["755"] = {
      contentId: "sheshi-0005", crop: "zuowu-0001", growth: 7, water: 5,
    };
    const activeRaid = scenario === "raid" || scenario === "raidDawn";
    survival.raid.day = activeRaid ? 1 : 2;
    if (activeRaid) {
      Object.assign(survival.raid, { stage: "active", budget: 2, remaining: 2, retryAt: 300 });
    }
    survival.stock["cailiao-0006"] = scenario === "healing" ? 2 : 1;
    localStorage.setItem(key, JSON.stringify(file));
  }, { key, scenario, sleepHealth });
  await title().click();
  await expect(page.locator("#openPack")).toBeVisible();
  const message = page.locator("#message");
  const read = () => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "null"), key);
  const clickNearby = async (dx: number) => {
    const box = await page.locator("#game").boundingBox();
    if (!box) throw new Error("Survival canvas is missing");
    await page.mouse.click(box.x + ((192 + dx) * box.width) / 384, box.y + box.height / 2);
  };
  return { clickNearby, message, read };
}

test("Sleeping advances nighttime soil moisture without growing wheat in the dark", async ({ page }) => {
  const { clickNearby, read } = await campAtNight(page, "sleep");
  const before = await read();
  await clickNearby(-16);
  await expect.poll(async () => (await read()).survival.winterDay).toBe(2);
  const after = await read();
  expect(after.survival.plots["755"]).toMatchObject({ water: 0, growth: 7 });
  expect(after.survival.weather.remainingSec).toBeLessThan(before.survival.weather.remainingSec);
});

test("Sleeping reports actual health restored and fullness used", async ({ page }) => {
  const { clickNearby, message, read } = await campAtNight(page, "sleep");
  await clickNearby(-16);
  await expect(message).toHaveText("Slept until dawn. Health +2 · Fullness −10.");
  expect((await read()).hero.hp).toBe(5);
});

for (const { hp, feedback } of [
  { hp: 6, feedback: "Health already full" },
  { hp: 5.9, feedback: "Health +0.1" },
  { hp: 5.99, feedback: "Health +0.01" },
  { hp: 5.999, feedback: "Health gain <0.01" },
]) {
  test(`Sleep gives readable capped healing feedback from ${hp} Health`, async ({
    page,
  }) => {
    const { clickNearby, message, read } = await campAtNight(page, "sleep", hp);
    expect((await read()).hero.hp).toBe(hp);
    await clickNearby(-16);
    await expect(message).toHaveText(
      `Slept until dawn. ${feedback} · Fullness −10.`,
    );
    const saved = await read();
    expect(saved.hero.hp).toBe(6);
    expect(saved.survival.winterDay).toBe(2);
    expect(saved.survival.hunger).toBeGreaterThan(69);
    expect(saved.survival.hunger).toBeLessThanOrEqual(70);
  });
}

test("A raid explicitly blocks sleep until the raiders are defeated", async ({ page }) => {
  const { clickNearby, message, read } = await campAtNight(page, "raid");
  await clickNearby(-16);
  await expect(message).toHaveText("Raid in progress. Defeat the raiders before sleeping.");
  expect((await read()).survival.winterDay).toBe(1);
});

test("Dawn reports an unfinished raid without granting Ember Dust", async ({ page }) => {
  const { message, read } = await campAtNight(page, "raidDawn");
  await expect(message).toHaveText("The raid ended at dawn. No Ember Dust earned.");
  const { survival } = await read();
  expect(survival.winterDay).toBe(2);
  expect(survival.stock["cailiao-0027"] ?? 0).toBe(0);
  expect(survival.raid.day).toBeGreaterThan(2);
});

test("The lit campfire tells the player exactly what baking lacks", async ({ page }) => {
  const { clickNearby, message, read } = await campAtNight(page, "bread");
  await clickNearby(16);
  await expect(message).toHaveText("Need Wheat ×1 to bake Bread. Open the Technology tree for campfire options.");
  expect((await read()).survival.stock["cailiao-0006"]).toBe(1);
});

test("A critically injured survivor can recover at the lit hearth while carrying baking supplies", async ({ page }) => {
  const { clickNearby, message, read } = await campAtNight(page, "healing");
  await clickNearby(16);
  await expect(message).toHaveText("Life has been restored by the bonfire.");
  const healed = await read();
  expect(healed.hero.hp).toBe(6);
  expect(healed.survival.hunger).toBeGreaterThan(65);
  expect(healed.survival.hunger).toBeLessThanOrEqual(68);
  expect(healed.survival.stock["cailiao-0006"]).toBe(2);
  await clickNearby(16);
  await expect.poll(async () => (await read()).survival.stock["cailiao-0006"]).toBe(0);
});

test("The Survival HUD names the current day and advances its label at dawn", async ({ page }) => {
  const { clickNearby } = await campAtNight(page, "sleep");
  const day = page.locator("#survivalDay");
  await expect(day).toHaveText("Day 1");
  await clickNearby(-16);
  await expect(day).toHaveText("Day 2");
});
