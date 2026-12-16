import { freezeBeforeLoad } from "./fixture-clock";
import { launchSurvival } from "./launch";
import type { Page } from "@playwright/test";
import { expect } from "./browser-fixture";

// The version 8 save records canonical catalog IDs, not runtime aliases.
export const lootItems = [
  "shiwu-0014",
  "cailiao-0039",
  "cailiao-0040",
  "cailiao-0041",
];

export async function atIceFishingHole(page: Page, freezeCast = false) {
  await launchSurvival(page);
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toContainText("52");
  await page.locator("#saveFarm").click();
  const key = await page.evaluate(() => {
    const key = Object.keys(localStorage).find(
      (entry) =>
        entry.includes("emberwood-survival-1") && entry.endsWith("-52"),
    );
    if (!key) throw new Error("Missing temporary Survival save");
    return key;
  });
  if (freezeCast) await freezeBeforeLoad(page);
  else await page.goto("/env.json");
  await page.evaluate((key) => {
    const save = JSON.parse(localStorage.getItem(key) ?? "null");
    save.survival.iceFishingLayout = {
      spots: [{ x: 4, y: 16, dx: -1, dy: 0 }],
    };
    localStorage.setItem(key, JSON.stringify(save));
  }, key);

  const action = page.locator("#iceFishingAction");
  const message = page.locator("#message");
  const enter = async (frozen = false) => {
    await launchSurvival(page);
    if (frozen) {
      await expect.poll(async () => {
        await page.clock.runFor(64);
        return action.getAttribute("data-phase");
      }).toBe("idle");
    }
    await expect(action).toHaveAttribute("data-phase", "idle");
    await expect(action).toBeVisible();
  };
  const stock = () =>
    page.evaluate(
      ({ key, lootItems }) => {
        const { survival } = JSON.parse(localStorage.getItem(key) ?? "null");
        return lootItems.map((item) => survival.stock[item] ?? 0);
      },
      { key, lootItems },
    );
  await enter(freezeCast);
  return { action, message, enter, key, stock };
}
