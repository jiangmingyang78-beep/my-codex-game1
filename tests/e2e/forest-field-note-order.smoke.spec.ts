import { expect, test } from "./browser-fixture";

const slot = "emberwood:forest-edge:v1";

test("Walking keeps field map order; refreshing an existing note moves it first", async ({
  page,
}) => {
  await page.clock.install();
  await page.goto("/forest-edge.html");
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByText("Progress saved on this device.")).toBeVisible();
  await page.goto("/env.json");
  await page.evaluate((key) => {
    const state = JSON.parse(localStorage.getItem(key)!);
    state.player = { x: 25, y: 16 };
    state.minute = 520;
    state.water.notes = {
      weir: { day: 1, minute: 481, label: "Reed Weir", at: { x: 27, y: 16 } },
      "wind-witness": {
        day: 1,
        minute: 510,
        label: "Wind witness",
        at: { x: 28, y: 7 },
      },
      "cabin-log": {
        day: 1,
        minute: 510,
        label: "Cabin log",
        at: { x: 6, y: 17 },
      },
    };
    localStorage.setItem(key, JSON.stringify(state));
  }, slot);
  await page.goto("/forest-edge.html");
  const maps = page.getByText("Hand-drawn maps", { exact: true });
  await maps.click();
  const rows = page
    .getByRole("navigation", { name: "Walk to a field note" })
    .getByRole("button");
  const order = () =>
    rows.evaluateAll((buttons) =>
      buttons.map((button) => button.firstChild?.textContent?.trim()),
    );
  expect(await order()).toEqual(["Wind witness", "Cabin log", "Reed Weir"]);
  const weir = rows.filter({ hasText: "Reed Weir" });
  await weir.evaluate((node) => Reflect.set(window, "originalWeirMap", node));
  await page.keyboard.press("ArrowRight");
  await expect(page.locator(".forest-clock")).toContainText("08:45");
  expect(await order()).toEqual(["Wind witness", "Cabin log", "Reed Weir"]);
  await page.getByRole("button", { name: "Inspect the reed weir" }).click();
  expect(await order()).toEqual(["Reed Weir", "Wind witness", "Cabin log"]);
  await expect(weir.locator("small")).toContainText("08:45");
  expect(
    await weir.evaluate(
      (node) => node === Reflect.get(window, "originalWeirMap"),
    ),
  ).toBe(true);
  await page.reload();
  await maps.click();
  expect(await order()).toEqual(["Reed Weir", "Wind witness", "Cabin log"]);
});
