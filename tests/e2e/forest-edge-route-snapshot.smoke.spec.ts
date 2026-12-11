import { expect, test } from "./browser-fixture";

test("stationary Forest Edge retargets preserve the clock and still start the chosen walk", async ({ page }) => {
  await page.goto("/forest-edge.html");
  await expect(page.getByRole("heading", { name: "Forest Edge", exact: true })).toBeVisible();
  const counts = await page.evaluate(() => {
    const landmarks = document.querySelector('[aria-label="Walk to a landmark"]');
    if (!landmarks) throw new Error("Missing landmark navigation");
    const buttons = [...landmarks.querySelectorAll("button")].filter((entry) =>
      ["Cabin", "Garden", "Lookout", "Berry patch"].includes(entry.textContent?.trim() ?? ""),
    );
    if (buttons.length !== 4) throw new Error("Missing route targets");
    const clone = globalThis.structuredClone;
    let copies = 0;
    globalThis.structuredClone = function (...args) {
      if (args[0]?.water && "minute" in args[0]) copies++;
      return clone(...args);
    };
    try {
      const clock = document.querySelector(".forest-clock")?.textContent;
      for (let i = 0; i < 24; i++) buttons[i % buttons.length].click();
      const garden = buttons.find((entry) => entry.textContent?.trim() === "Garden");
      garden?.click();
      return { copies, unchanged: clock === document.querySelector(".forest-clock")?.textContent };
    } finally {
      globalThis.structuredClone = clone;
    }
  });
  expect(counts).toEqual({ copies: 0, unchanged: true });
  await expect(page.getByRole("button", { name: "Garden", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "Harvest the garden" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Garden", exact: true })).toHaveAttribute("aria-pressed", "false");
  await expect(page.getByText("Progress saved on this device.")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: "Harvest the garden" })).toBeVisible();
});

test("A plan completed beside the stump publishes its harvest and retries the save", async ({ page }) => {
  const key = "emberwood:forest-edge:v1";
  await page.goto("/forest-edge.html");
  await expect(page.getByRole("region", { name: "Expedition map" })).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByText("Progress saved on this device.")).toBeVisible();
  const before = await page.evaluate((key) => {
    const current = JSON.parse(localStorage.getItem(key)!);
    current.player = { x: 12, y: 12 };
    localStorage.setItem(key, JSON.stringify(current));
    return current.wood as number;
  }, key);
  await page.reload();
  await page.evaluate((key) => {
    const source = Storage.prototype.setItem;
    Storage.prototype.setItem = function (name, value) {
      if (name === key) {
        Storage.prototype.setItem = source;
        throw new DOMException("Fixture rejected first save", "QuotaExceededError");
      }
      source.call(this, name, value);
    };
  }, key);
  await page.getByRole("button", { name: /Clear a forest window/ }).click();
  await expect(page.getByText(/Felled 10 trees/)).toBeVisible();
  await expect.poll(() => page.evaluate((key) => JSON.parse(localStorage.getItem(key)!).wood, key)).toBe(before + 10);
  await page.reload();
  await expect(page.getByText(/Felled 10 trees/)).toBeVisible();
});
