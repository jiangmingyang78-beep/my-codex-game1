import { expect, test } from "./browser-fixture";

test("Switching back to Wood reuses the authored blueprint option list", async ({ page }) => {
  await page.goto("/survival.html");
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
  const slots = page.locator("#quickSlots");
  await slots.getByRole("button", { name: /Wood/ }).click();
  const menu = page.locator("#blueprint");
  const choices = () => menu.locator("option").evaluateAll((rows) =>
    rows.map((entry) => (entry as HTMLOptionElement).value),
  );
  const originalOptions = await choices();
  expect(originalOptions).toContain("fence");

  const scanned = await page.evaluate(() => {
    const select = (label: string) => {
      const slot = [...document.querySelectorAll<HTMLButtonElement>("#quickSlots button")]
        .find((entry) => entry.getAttribute("aria-label")?.includes(label));
      if (!slot) throw new Error(`Missing ${label} quick slot`);
      slot.click();
    };
    const entries = Object.entries;
    let scans = 0;
    Object.entries = function (value) {
      if (value?.floor?.cost && value?.fence?.cost && value?.torii_ward?.cost)
        scans++;
      return entries(value);
    };
    try {
      for (let i = 0; i < 24; i++) {
        select("Hand");
        select("Wood");
      }
    } finally {
      Object.entries = entries;
    }
    return scans;
  });
  expect(scanned).toBe(0);
  expect(await choices()).toEqual(originalOptions);
  await page.locator("#blueprintBtn").click();
  await page.locator("#blueprintList").getByRole("option", { name: "Fence", exact: true }).click();
  await expect(menu).toHaveValue("fence");
  await slots.getByRole("button", { name: /Hand/ }).click();
  await expect(page.locator("#buildControls")).toBeHidden();
  await slots.getByRole("button", { name: /Wood/ }).click();
  expect(await choices()).toEqual(originalOptions);
  await expect(menu).toHaveValue("fence");
});
