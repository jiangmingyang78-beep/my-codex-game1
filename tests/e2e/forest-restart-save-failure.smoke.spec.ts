import { expect, test } from "./browser-fixture";

const slot = "emberwood:forest-edge:v1";

test("Forest Edge keeps playing after a restart save failure and resets only on retry", async ({
  page,
}) => {
  await page.goto("/forest-edge.html");
  await expect(page.getByRole("region", { name: "Expedition map" })).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  const clock = page.locator(".forest-clock");
  await expect(clock).toContainText("Day 1 · 08:05");
  await expect(page.getByText("Progress saved on this device.")).toBeVisible();
  const read = () => page.evaluate((key) => localStorage.getItem(key), slot);
  const original = await read();
  expect(original).not.toBeNull();

  await page.evaluate((key) => {
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function (name, json) {
      if (name === key) throw new DOMException("Fixture", "QuotaExceededError");
      set.call(this, name, json);
    };
  }, slot);
  const restart = page.getByRole("button", { name: "Restart", exact: true });
  const confirm = page.getByRole("button", { name: "Restart expedition" });
  await restart.click();
  await confirm.click();
  await expect(
    page.getByText(
      "Could not save a new expedition. Your current expedition is still open.",
    ),
  ).toBeVisible();
  await expect(clock).toContainText("Day 1 · 08:05");
  expect(await read()).toBe(original);

  await page.reload();
  await expect(clock).toContainText("Day 1 · 08:05");
  await restart.click();
  await confirm.click();
  await expect(clock).toContainText("Day 1 · 08:00");
  await expect(page.getByText("Progress saved on this device.")).toBeVisible();
  expect(await read()).not.toBe(original);
  await page.reload();
  await expect(clock).toContainText("Day 1 · 08:00");
});
