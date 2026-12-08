import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

const slot = "emberwood-survival-1:g6-52";
const kiln = "854";

async function setHeroRow(page: Page, y: number) {
  await page.goto("/env.json");
  await page.evaluate(
    ({ key, id, y }) => {
      const file = JSON.parse(localStorage.getItem(key) ?? "null");
      if (!file) throw new Error("Missing disposable world");
      file.hero.y = y * 16 + 8;
      file.survival.builds[id] = "jianzhu-0015";
      file.survival.facilityStates[id] ??= { hp: 100, stock: {} };
      localStorage.setItem(key, JSON.stringify(file));
    },
    { key: slot, id: kiln, y },
  );
  await page.goto("/survival.html");
  await expect(page.locator("#mapCoordinates")).toHaveText(`5, ${y}`);
}

async function useKiln(page: Page, dy: number) {
  const box = await page.locator("#game").boundingBox();
  if (!box) throw new Error("Missing Survival canvas");
  await page.mouse.click(
    box.x + (176 * box.width) / 384,
    box.y + ((112 + dy) * box.height) / 224,
  );
}

test("A kiln names its use range and opens when the player is one tile away", async ({
  page,
}) => {
  await page.goto("/survival.html");
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await page.locator("#saveFarm").click();

  await setHeroRow(page, 16);
  await useKiln(page, 16);
  const panel = page.locator("#storagePanel");
  await expect(panel).toBeHidden();
  await expect(page.locator("#message")).toHaveText(
    "Move within 1 tile of the Automatic Charcoal Kiln to use it.",
    { timeout: 2500 },
  );

  await setHeroRow(page, 17);
  await useKiln(page, 0);
  await expect(panel).toBeVisible();
  await expect(panel).toContainText("Automatic Charcoal Kiln");
});
