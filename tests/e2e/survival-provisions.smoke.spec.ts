import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

type Scenario = "heal" | "food" | "warm" | "warmExtended" | "drinks" | "sanity" | "unneeded" | "empty";

async function restoreSupplies(page: Page, scenario: Scenario) {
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
  await page.evaluate(({ key, scenario }) => {
    const file = JSON.parse(localStorage.getItem(key) ?? "null");
    const { survival } = file;
    file.hero.hp = scenario === "heal" || scenario === "empty" ? 5 : 6;
    survival.hunger = scenario === "food" ? 98 : 70;
    survival.cozyMode = scenario === "unneeded";
    survival.peacefulNight = true;
    survival.age = 10;
    survival.warmUntil = scenario === "warmExtended" || scenario === "drinks" ? 0 : 200;
    survival.temperature = 100;
    survival.shivering = false;
    survival.fuel = 90;
    survival.weather = { weatherId: "clear", remainingSec: 100 };
    survival.stock["zhiliao-0001"] = scenario === "empty" ? 0 : 1;
    survival.stock["shiwu-0004"] = 1;
    survival.stock["shiwu-0015"] = 1;
    survival.stock["zhiliao-0005"] = 1;
    if (scenario === "sanity") {
      survival.survivalCondition.sanity = 87;
      survival.stock["shiwu-0019"] = 2;
    }
    if (scenario === "drinks") {
      survival.stock["shiwu-0011"] = 1;
      survival.stock["shiwu-0019"] = 1;
    }
    survival.quickbar[2] = "zhiliao-0001";
    localStorage.setItem(key, JSON.stringify(file));
  }, { key, scenario });
  await title().click();
  await expect(page.locator("#openPack")).toBeVisible();
  const read = () => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "null"), key);
  const useFieldBandage = async () => {
    await page.locator('#quickSlots [data-quick-slot="2"]').click();
    await page.locator("#game").click({ button: "right" });
  };
  return { read, useFieldBandage };
}

test("The pack previews only the missing Health and field healing saves the consumed item", async ({
  page,
}) => {
  const { read, useFieldBandage } = await restoreSupplies(page, "heal");
  const bandage = page.locator('#packStock [data-use="bandage"]');
  await page.locator("#openPack").click();
  await expect(bandage).toHaveAccessibleName("Use Bandage, Heal 1 Health");
  await expect(bandage).toHaveAttribute("title", "Heal 1 Health");
  expect((await read()).survival.stock["zhiliao-0001"]).toBe(1);
  await page.locator("#closePack").click();
  await useFieldBandage();
  await expect(page.locator("#message")).toHaveText("Used Bandage. Health +1.");
  expect((await read()).hero.hp).toBe(6);
  expect((await read()).survival.stock["zhiliao-0001"]).toBe(0);
  await page.reload();
  await expect(page.locator("#openPack")).toBeVisible();
  expect((await read()).survival.stock["zhiliao-0001"]).toBe(0);
});

test("Food receipts report Fullness actually restored at the cap", async ({ page }) => {
  const { read } = await restoreSupplies(page, "food");
  await page.locator("#openPack").click();
  const bandage = page.locator('#packStock [data-use="bandage"]');
  await expect(bandage).toHaveAccessibleName("Use Bandage");
  await expect(bandage).toHaveAttribute("title", "Health is already full.");
  await expect(bandage).toHaveAttribute("aria-disabled", "true");
  await bandage.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#packStatus")).toHaveText("Health is already full.");
  expect((await read()).survival.stock["zhiliao-0001"]).toBe(1);
  await page.locator('#packStock [data-use="berry"]').click();
  await expect(page.locator("#packStatus")).toHaveText("Ate Wild Berries. Fullness +2.");
  expect((await read()).survival.hunger).toBe(100);
  expect((await read()).survival.stock["shiwu-0004"]).toBe(0);
});

test("Shorter hot food keeps the stronger existing cold resistance after reload", async ({ page }) => {
  test.setTimeout(90_000);
  const { read } = await restoreSupplies(page, "warm");
  await page.locator("#openPack").click();
  await page.locator('#packStock [data-use="roastIcefish"]').click();
  const saved = await read();
  await expect(page.locator("#packStatus")).toContainText(`Cold resistance unchanged (${Math.ceil(saved.survival.warmUntil - saved.survival.age)} s left)`);
  expect(saved.survival.warmUntil).toBe(200);
  expect(saved.survival.stock["shiwu-0015"]).toBe(0);
  await page.locator("#closePack").click();
  await page.reload();
  await expect(page.locator("#openPack")).toBeVisible();
  expect((await read()).survival.warmUntil).toBe(200);
});

test("A hot meal reports the actual cold resistance when it starts a new timer", async ({ page }) => {
  test.setTimeout(90_000);
  const { read } = await restoreSupplies(page, "warmExtended");
  await page.locator("#openPack").click();
  await page.locator('#packStock [data-use="roastIcefish"]').click();
  await expect(page.locator("#packStatus")).toContainText("Cold resistance 20 s.");
  const { survival } = await read();
  expect(survival.warmUntil - survival.age).toBeCloseTo(20, 6);
  expect(survival.stock["shiwu-0015"]).toBe(0);
});

test("Unneeded warm medicine is unavailable and explains refusal without consuming it", async ({ page }) => {
  const { read } = await restoreSupplies(page, "unneeded");
  await page.locator("#openPack").click();
  const medicine = page.locator('#packStock [data-use="driedHerb"]');
  await expect(medicine).toHaveAttribute("aria-disabled", "true");
  await medicine.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#packStatus")).toHaveText(
    /^No recovery\. Cold resistance won't extend \(\d+ s left\)\.$/,
  );
  const reason = await page.locator("#packStatus").textContent();
  await expect(medicine).toHaveAttribute("title", reason ?? "");
  expect((await read()).survival.stock["zhiliao-0005"]).toBe(1);
  expect((await read()).survival.warmUntil).toBe(200);
});

test("An empty field provision reports its shortage without changing the save", async ({ page }) => {
  const { read, useFieldBandage } = await restoreSupplies(page, "empty");
  await useFieldBandage();
  await expect(page.locator("#message")).toHaveText("No Bandage left.");
  expect((await read()).survival.stock["zhiliao-0001"]).toBe(0);
  expect((await read()).hero.hp).toBe(5);
});

test("Teas use drink wording and keep their authored Fullness and cold resistance", async ({
  page,
}) => {
  const { read } = await restoreSupplies(page, "drinks");
  await page.locator("#openPack").click();
  for (const { id, stock, name, fullness, seconds } of [
    {
      id: "pineTea",
      stock: "shiwu-0011",
      name: "Pine Needle Tea",
      fullness: 10,
      seconds: 55,
    },
    {
      id: "winterleafInfusion",
      stock: "shiwu-0019",
      name: "Winterleaf Infusion",
      fullness: 14,
      seconds: 75,
    },
  ]) {
    const before = (await read()).survival;
    const drink = page.locator(`#packStock [data-use="${id}"]`);
    await expect(drink).toHaveAccessibleName(new RegExp(`^Drink ${name},`));
    await drink.click();
    const receipt = page.locator("#packStatus");
    await expect(receipt).toContainText(`Drank ${name}. Fullness +${fullness}`);
    await expect(receipt).toContainText(`Cold resistance ${seconds} s`);
    const after = (await read()).survival;
    expect(after.stock[stock]).toBe(0);
    // Loading the fixture and opening the pack consume a fraction of a Fullness point.
    expect(Math.ceil(after.hunger) - Math.ceil(before.hunger)).toBe(fullness);
    expect(after.warmUntil - after.age).toBeCloseTo(seconds, 4);
  }
  await page.locator("#closePack").click();
  await page.reload();
  await expect(page.locator("#openPack")).toBeVisible();
  const survival = (await read()).survival;
  expect(survival.stock["shiwu-0011"]).toBe(0);
  expect(survival.stock["shiwu-0019"]).toBe(0);
  expect(survival.warmUntil).toBeGreaterThan(survival.age);
});

test("A Winterleaf Infusion previews only the Sanity its drink will restore", async ({
  page,
}) => {
  const { read } = await restoreSupplies(page, "sanity");
  await page.locator("#openPack").click();
  const drink = page.locator('#packStock [data-use="winterleafInfusion"]');
  await expect(drink).toHaveAccessibleName(/Restore [1-9]\d? Sanity/);
  const preview = Number(
    /Restore (\d+) Sanity/.exec((await drink.getAttribute("title")) ?? "")?.[1],
  );
  expect(preview).toBeGreaterThan(0);
  expect(preview).toBeLessThan(20);
  expect((await read()).survival.stock["shiwu-0019"]).toBe(2);
  await drink.click();
  await expect(page.locator("#packStatus")).toContainText(`Sanity +${preview}`);
  await expect(drink).not.toHaveAccessibleName(/Sanity/);
  const saved = (await read()).survival;
  expect(saved.survivalCondition.sanity).toBe(100);
  expect(saved.stock["shiwu-0019"]).toBe(1);
  await page.locator("#closePack").click();
  await page.reload();
  await expect(page.locator("#openPack")).toBeVisible();
  expect((await read()).survival.survivalCondition.sanity).toBe(100);
});
