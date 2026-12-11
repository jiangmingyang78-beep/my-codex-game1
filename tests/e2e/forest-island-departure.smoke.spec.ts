import { expect, test } from "./browser-fixture";

test("The mooring log forecasts the next actual departure after today's dawn", async ({
  page,
}) => {
  const saveKey = "emberwood:forest-edge:v1";
  await page.goto("/forest-edge.html");
  await expect(page.getByRole("region", { name: "Expedition map" })).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByText("Progress saved on this device.")).toBeVisible();
  await page.evaluate((key) => {
    const save = JSON.parse(localStorage.getItem(key)!);
    Object.assign(save, { day: 7, minute: 480, player: { x: 32, y: 5 } });
    localStorage.setItem(key, JSON.stringify(save));
  }, saveKey);
  await page.reload();
  await page.getByRole("button", { name: "Loosen the mooring rope" }).click();
  const log = page.locator(".forest-log");
  const forecast = "The island will drift south at dawn on Day 14.";
  await expect(log).toHaveText(forecast);
  await page.reload();
  await page
    .getByRole("button", { name: "Inspect the mooring and willow island" })
    .click();
  await expect(log).toHaveText(forecast);
  await page
    .getByRole("button", { name: "Tie the island to this mooring" })
    .click();
  await expect(log).toHaveText("The island will stay at this mooring.");
  await page
    .getByRole("button", { name: "Inspect the mooring and willow island" })
    .click();
  await expect(log).toHaveText("The willow island is tied to this post.");
});
