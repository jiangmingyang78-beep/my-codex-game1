import { type Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

type Scenario = "daytime" | "sleep" | "raid" | "raidDawn" | "raidReward" | "bread" | "healing";

async function campAtNight(
  page: Page,
  scenario: Scenario,
  sleepHealth?: number,
  restCorner = false,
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
  await page.evaluate(({ key, scenario, sleepHealth, restCorner }) => {
    const file = JSON.parse(localStorage.getItem(key) ?? "null");
    const { survival } = file;
    file.hero.hp =
      sleepHealth ?? (scenario === "bread" ? 6 : scenario === "healing" ? 2 : 3);
    survival.hunger = 80;
    if (restCorner) survival.campProjects.restCorner = { wheat: 4, wool: 2 };
    survival.peacefulNight = false;
    survival.cozyMode = false;
    survival.age = scenario === "daytime" ? 30 : scenario === "raidDawn" ? 190 : 160;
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
    if (scenario === "raidReward") {
      Object.assign(survival.raid, { day: 1, stage: "repelled", budget: 3, remaining: 0 });
      survival.stock["cailiao-0027"] = 4;
    }
    survival.stock["cailiao-0006"] = scenario === "healing" ? 2 : 1;
    localStorage.setItem(key, JSON.stringify(file));
  }, { key, scenario, sleepHealth, restCorner });
  await title().click();
  await expect(page.locator("#openPack")).toBeVisible();
  const message = page.locator("#message");
  const read = () => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "null"), key);
  const clickNearby = async (dx: number) => {
    const box = await page.locator("#game").boundingBox();
    if (!box) throw new Error("Survival canvas is missing");
    await page.mouse.click(box.x + ((192 + dx) * box.width) / 384, box.y + box.height / 2);
  };
  const inspectBed = async () => {
    const box = await page.locator("#game").boundingBox();
    if (!box) throw new Error("Survival canvas is missing");
    await page.mouse.move(
      box.x + (176 * box.width) / 384,
      box.y + box.height / 2,
    );
    await page.keyboard.press("F1");
    return page.getByRole("complementary", { name: "World details" });
  };
  return { clickNearby, inspectBed, message, read };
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
  const { clickNearby, inspectBed, message, read } = await campAtNight(page, "sleep");
  await expect((await inspectBed()).getByText("Available until dawn")).toBeVisible();
  await page.keyboard.press("Escape");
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
  const { clickNearby, inspectBed, message, read } = await campAtNight(page, "raid");
  const status = "Raid in progress. Defeat the raiders before sleeping.";
  await expect((await inspectBed()).getByText(status, { exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await clickNearby(-16);
  await expect(message).toHaveText("Raid in progress. Defeat the raiders before sleeping.");
  expect((await read()).survival.winterDay).toBe(1);
});

test("Dawn reports an unfinished raid without granting Ember Dust", async ({ page }) => {
  await page.clock.install();
  const { message, read } = await campAtNight(page, "raidDawn");
  await page.clock.runFor(2_500);
  await expect(message).toHaveText("The raid ended at dawn. No Ember Dust earned.");
  const { survival } = await read();
  expect(survival.winterDay).toBe(2);
  expect(survival.stock["cailiao-0027"] ?? 0).toBe(0);
  expect(survival.raid.day).toBeGreaterThan(2);
});

test("A repelled raid previews Ember Dust and credits it automatically at dawn", async ({ page }) => {
  const { clickNearby, message, read } = await campAtNight(page, "raidReward");
  const forecast = page.locator("#forecastText");
  await expect(forecast).toHaveText("Raid repelled · +2 Ember Dust at dawn (automatic)");
  expect((await read()).survival.stock["cailiao-0027"]).toBe(4);
  await clickNearby(-16);
  await expect(message).toContainText("Raid repelled! Dawn reward: 2 Ember Dust.");
  await expect(forecast).not.toContainText("Ember Dust at dawn");
  await page.reload();
  await expect(page.locator("#survivalDay")).toHaveText("Day 2");
  expect((await read()).survival.stock["cailiao-0027"]).toBe(6);
});

test("The lit campfire tells the player exactly what baking lacks", async ({ page }) => {
  const { clickNearby, message, read } = await campAtNight(page, "bread");
  await clickNearby(16);
  await expect(message).toHaveText("Need Wheat ×1 to bake Bread. Open the Technology tree for campfire options.");
  expect((await read()).survival.stock["cailiao-0006"]).toBe(1);
});

test("A critically injured survivor can recover at the lit hearth while carrying baking supplies", async ({ page }) => {
  const { clickNearby, message, read } = await campAtNight(page, "healing");
  const hearts = page.locator("#hearts");
  await expect(hearts.locator(".heart")).toHaveCount(6);
  await hearts.evaluate((node) => Reflect.set(window, "hearthHeartNodes", [...node.children]));
  await clickNearby(16);
  await expect(message).toHaveText("Life has been restored by the bonfire.");
  const healed = await read();
  expect(healed.hero.hp).toBe(6);
  await expect(hearts).toHaveAttribute("aria-label", "6 / 6");
  expect(await hearts.evaluate((node) => {
    const original = Reflect.get(window, "hearthHeartNodes");
    return [...node.children].every((heart, index) =>
      heart === original[index] &&
      (heart as HTMLElement).style.getPropertyValue("--fill") === "100%",
    );
  })).toBe(true);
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

test("Bed inspection shows a daytime countdown before the player tries to sleep", async ({ page }) => {
  const { clickNearby, inspectBed, message, read } = await campAtNight(page, "daytime");
  const hint = /^You can sleep when night begins in \d+ s\.$/;
  await expect((await inspectBed()).getByText(hint)).toBeVisible();
  await page.keyboard.press("Escape");
  await clickNearby(-16);
  await expect(message).toHaveText(hint);
  expect((await read()).survival.winterDay).toBe(1);
});


for (const built of [false, true]) {
  test(`Bed inspection and real sleep agree with Rest Corner built=${built}`, async ({ page }) => {
    const { clickNearby, message, read } = await campAtNight(page, "sleep", 3, built);
    const canvas = await page.locator("#game").boundingBox();
    if (!canvas) throw new Error("Missing Survival canvas");
    await page.mouse.move(canvas.x + (176 * canvas.width) / 384, canvas.y + canvas.height / 2);
    await page.keyboard.press("F1");
    const details = page.getByRole("complementary", { name: "World details" });
    await expect(details.getByRole("heading", { name: /bed/i })).toBeVisible();
    if (built) await expect(details).toContainText("Up to 4 less Fullness used when sleeping.");
    else await expect(details.getByText("Rest Corner", { exact: true })).toHaveCount(0);
    await page.keyboard.press("Escape");
    await clickNearby(-16);
    await expect(message).toHaveText(`Slept until dawn. Health +2 · Fullness −${built ? 6 : 10}.`);
    const save = await read();
    expect(save.survival.winterDay).toBe(2);
    expect(save.hero.hp).toBe(5);
  });
}
