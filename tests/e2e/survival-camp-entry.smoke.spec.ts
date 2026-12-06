import { expect, test } from "./browser-fixture";

test("Survival identifies camp management and research on the same button", async ({
  page,
}) => {
  test.setTimeout(55_000);
  await page.goto("/");
  await page.locator('[data-ocid="title.survival_button"]').click();
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toContainText("52");

  const entry = page.locator("#openTech");
  const panel = page.locator("#techDialog");
  await expect(entry).toBeVisible();
  await entry.click();
  await expect(panel).toBeVisible();
  await expect(panel.locator("#hearthControls [data-fuel]")).toHaveCount(2);
  await expect(
    panel.locator("#campProjectList [data-project]").first(),
  ).toBeVisible();
  await expect(
    panel.locator("#techTree [data-research]").first(),
  ).toBeVisible();
  await panel.locator("#closeTech").click();
  await expect(entry).toBeFocused();

  await page.keyboard.press("t");
  await expect(panel).toBeVisible();
  await page.keyboard.press("t");
  await expect(panel).toBeHidden();
  await expect(entry).toBeFocused();
  await expect(entry).toHaveAccessibleName(
    /^T Camp · Technology tree 0 \/ \d+$/,
    { timeout: 2500 },
  );
});
