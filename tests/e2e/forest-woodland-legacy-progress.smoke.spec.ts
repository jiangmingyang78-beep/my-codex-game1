import { expect, test } from "./browser-fixture";

test("The woodland legacy follows the actual ungrazed-dawn progress", async ({
  page,
}) => {
  const key = "emberwood:forest-edge:v1";
  await page.goto("/forest-edge.html");
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByText("Progress saved on this device.")).toBeVisible();
  await page.goto("/env.json");
  await page.evaluate((key) => {
    const state = JSON.parse(localStorage.getItem(key)!);
    Object.assign(state, {
      day: 15,
      minute: 420,
      night: null,
      food: 18,
      player: { x: 6, y: 17 },
    });
    state.cuts.fill(0);
    state.water.habitat.growth = 1;
    localStorage.setItem(key, JSON.stringify(state));
  }, key);
  await page.goto("/forest-edge.html");
  const details = page.locator("details").filter({ hasText: "Expedition legacy" });
  await details.locator("summary").click();
  await expect(details).toContainText(
    "North Slope woodland: at least 2 more dawns without deer grazing.",
  );
  const inherit = page.getByRole("button", {
    name: "Leave a landmark and start the next expedition",
  });
  await expect(inherit).toHaveCount(0);
  const sleep = async () => {
    await page.getByRole("button", { name: "Wait at the cabin until dusk" }).click();
    await page.getByRole("button", { name: /Sleep until dawn/ }).click();
  };
  await sleep();
  await expect(details).toContainText(
    "North Slope woodland: at least 1 more dawn without deer grazing.",
  );
  await expect(inherit).toHaveCount(0);
  await sleep();
  await expect(page.locator(".forest-clock")).toContainText("Day 17");
  await inherit.click();
  await expect(page.getByRole("option", { name: "North Slope woodland" })).toHaveCount(1);
  await page.getByRole("button", { name: "Keep current expedition" }).click();
  await expect(page.locator(".forest-clock")).toContainText("Day 17");
  expect(await page.evaluate((key) => {
    const saved = JSON.parse(localStorage.getItem(key)!);
    return [saved.day, saved.water.habitat.growth, saved.water.legacy];
  }, key)).toEqual([17, 3, null]);
});