import { expect, test } from "./browser-fixture";

const key = "emberwood:forest-edge:v1";

test("The north shoal shows how many submerged dawns it rests after raking", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("link", { name: /Forest Edge/ }).click();
  await expect(page.getByRole("heading", { name: "Forest Edge", exact: true })).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByText("Progress saved on this device.")).toBeVisible();
  await page.evaluate((key) => {
    const save = JSON.parse(localStorage.getItem(key)!);
    save.day = 4;
    save.minute = 420;
    save.player = { x: 34, y: 5 };
    save.water.pools.north.nursery = true;
    localStorage.setItem(key, JSON.stringify(save));
  }, key);
  const showLandmarks = async () => {
    const group = page.locator("details").filter({ hasText: "River landmarks" });
    if ((await group.getAttribute("open")) === null) {
      await group.locator("summary").click();
    }
  };
  const north = page.getByRole("button", {
    name: "North gravel shoal",
    exact: true,
  });
  const south = page.getByRole("button", {
    name: "South reed point",
    exact: true,
  });
  const pool = () =>
    page.evaluate((key) => {
      const { water, day } = JSON.parse(localStorage.getItem(key)!);
      return { day, ...water.pools.north };
    }, key);
  await page.reload();
  await showLandmarks();
  await expect(north).not.toContainText("No snail refill");

  await page.getByRole("button", { name: /Rake the shoal bare/ }).click();
  await expect(north).toContainText("No snail refill for 2 submerged dawns.");
  await expect(south).not.toContainText("No snail refill");
  expect(await pool()).toMatchObject({
    day: 4,
    stock: 0,
    nursery: false,
    rested: 2,
  });

  await page.getByRole("button", { name: "Cabin", exact: true }).click();
  const dusk = page.getByRole("button", { name: "Wait at the cabin until dusk" });
  const sleep = page.getByRole("button", { name: "Sleep until dawn" });
  await dusk.click({ timeout: 14000 });
  await sleep.click();
  await expect(north).toContainText("No snail refill for 1 submerged dawn.");
  expect(await pool()).toMatchObject({ day: 5, stock: 0, rested: 1 });
  await page.reload();
  await showLandmarks();
  await expect(north).toContainText("No snail refill for 1 submerged dawn.");

  await dusk.click({ timeout: 14000 });
  await sleep.click();
  await expect(north).not.toContainText("No snail refill");
  expect(await pool()).toMatchObject({ day: 6, stock: 0, rested: 0 });
  await dusk.click({ timeout: 14000 });
  await sleep.click();
  expect(await pool()).toMatchObject({ day: 7, stock: 1, rested: 0 });
});
