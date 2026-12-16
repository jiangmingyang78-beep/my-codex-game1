import { expect, test } from "./browser-fixture";

const slot = "emberwood:forest-edge:v1";

test("Shoal inspection guides you from the bank to gathering range", async ({
  page,
}) => {
  await page.goto("/forest-edge.html");
  await expect(
    page.getByRole("region", { name: "Expedition map" }),
  ).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByText("Progress saved on this device.")).toBeVisible();
  await page.evaluate((key) => {
    const state = JSON.parse(localStorage.getItem(key)!);
    Object.assign(state, {
      day: 3,
      minute: 480,
      player: { x: 32, y: 5 },
      night: null,
    });
    state.water.notes = {};
    Object.assign(state.water.pools.north, { stock: 2, used: 0 });
    localStorage.setItem(key, JSON.stringify(state));
  }, slot);
  await page.reload();
  const saved = () =>
    page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), slot);
  const inspect = page.getByRole("button", {
    name: "Check the shoal waterline",
  });
  const collect = page.getByRole("button", { name: /Gather snails gently/ });
  const log = page.locator(".forest-log");
  const walkHint = /Move closer to the snail bed to gather\./;
  const before = await saved();
  await expect(collect).toHaveCount(0);
  await inspect.click();
  await expect(log).toHaveText(walkHint);
  const inspected = await saved();
  expect(inspected.food).toBe(before.food);
  expect(inspected.minute).toBe(480);
  expect(inspected.water.pools.north).toEqual(before.water.pools.north);
  expect(inspected.water.notes["shoal-north"].label).not.toMatch(walkHint);

  await page.keyboard.press("ArrowRight");
  await expect(page.getByText(/Day 3.*08:05/)).toBeVisible();
  await expect(collect).toBeVisible();
  await inspect.click();
  await expect(log).not.toHaveText(walkHint);
  await collect.click();
  await expect(log).toHaveText(/You took two portions/);
  const gathered = await saved();
  expect(gathered.food).toBe(before.food + 2);
  expect(gathered.water.pools.north).toMatchObject({ stock: 1, used: 3 });
  await page.keyboard.press("ArrowLeft");
  await inspect.click();
  await expect(log).toHaveText(/Already gathered today/);
  await expect(log).not.toHaveText(walkHint);
});
