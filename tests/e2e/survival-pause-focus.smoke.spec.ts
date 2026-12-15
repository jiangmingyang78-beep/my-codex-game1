import { expect, test } from "./browser-fixture";

test("Survival toolbar pause moves focus into Resume and gives it back after Enter or Escape", async ({
  page,
}) => {
  await page.goto("/survival.html");
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
  const pause = page.locator("#pause");
  const resume = page.getByRole("button", { name: "Resume Survival" });
  await pause.focus();
  await page.keyboard.press("Enter");
  await expect(resume).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(resume).toBeHidden();
  await expect(pause).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(resume).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(resume).toBeHidden();
  await expect(pause).toBeFocused();
});
