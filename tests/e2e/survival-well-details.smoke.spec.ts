import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

const slot = "emberwood-survival-1:g6-52";

async function inspectWell(page: Page, restored: boolean) {
  await page.goto("/survival.html");
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await page.locator("#saveFarm").click();
  await page.goto("/env.json");
  await page.evaluate(
    ({ key, restored }) => {
      const raw = localStorage.getItem(key);
      if (!raw) throw new Error("Missing seed 52 checkpoint");
      const data = JSON.parse(raw);
      Object.assign(data.hero, { x: 152, y: 216 });
      data.survival.stock["cailiao-0005"] = 0;
      if (restored) data.survival.campProjects.wellhead = { wood: 6, stone: 5 };
      localStorage.setItem(key, JSON.stringify(data));
    },
    { key: slot, restored },
  );
  await page.goto("/survival.html");
  await expect(page.locator("#mapCoordinates")).toHaveText("9, 13");
  const canvas = await page.locator("#game").boundingBox();
  if (!canvas) throw new Error("Missing Survival canvas");
  const at = {
    x: canvas.x + (208 * canvas.width) / 384,
    y: canvas.y + canvas.height / 2,
  };
  await page.mouse.move(at.x, at.y);
  await page.keyboard.press("F1");
  const details = page.getByRole("complementary", { name: "World details" });
  await expect(details.getByRole("heading", { name: /well/i })).toBeVisible();
  const can = page.locator("#quickSlots").getByRole("button", {
    name: /Watering Can/i,
  });
  const water = () =>
    page.evaluate((key) => {
      const raw = localStorage.getItem(key);
      if (!raw) throw new Error("Missing refill checkpoint");
      return JSON.parse(raw).survival.stock["cailiao-0005"] ?? 0;
    }, slot);
  return { details, at, can, water };
}

test("The original well explains how to fill a can before restoration", async ({
  page,
}) => {
  const { details, at, can, water } = await inspectWell(page, false);
  await expect(details).toContainText(
    "Use the Watering Can on this well.",
  );
  await expect(details).toContainText("Complete Restore the Well in Camp.");
  await page.keyboard.press("Escape");
  await can.click();
  expect(await water()).toBe(0);
  await page.mouse.click(at.x, at.y);
  await expect.poll(water).toBe(6);
  await page.reload();
  expect(await water()).toBe(6);
});

test("The restored well explains when the equipped can fills automatically", async ({
  page,
}) => {
  const { details, can, water } = await inspectWell(page, true);
  await expect(details).toContainText(
    "Within 2 tiles with the Watering Can equipped",
  );
  expect(await water()).toBe(0);
  await page.keyboard.press("Escape");
  await can.click();
  await expect.poll(water).toBe(6);
});
