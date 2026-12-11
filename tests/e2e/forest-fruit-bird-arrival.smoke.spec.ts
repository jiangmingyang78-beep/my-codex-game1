import { expect, test } from "./browser-fixture";

test("Forest Edge reports fruit birds in flight, at their destination, and after departure", async ({ page }) => {
  const key = "emberwood:forest-edge:v1";
  await page.goto("/forest-edge.html");
  await expect(page.getByRole("region", { name: "Expedition map" })).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByText("Progress saved on this device.")).toBeVisible();
  const restore = async (minute: number) => {
    await page.evaluate(({ key, minute }) => {
      const state = JSON.parse(localStorage.getItem(key)!);
      state.day = 2;
      state.minute = minute;
      state.player = { x: 29, y: 12 };
      state.night = null;
      state.water.habitat.flight = { day: 2, side: "south" };
      state.water.habitat.ripeOn = 4;
      localStorage.setItem(key, JSON.stringify(state));
    }, { key, minute });
    await page.reload();
    await expect(page.getByRole("region", { name: "Expedition map" })).toBeVisible();
  };
  const read = () => page.evaluate((key) => {
    const state = JSON.parse(localStorage.getItem(key)!);
    return { patch: state.water.habitat.patches.south, note: state.water.notes["berry-flight"] };
  }, key);
  const signs = page.getByRole("button", { name: "Read the berries and bird signs" });
  const log = page.locator(".forest-log");
  await restore(595);
  await signs.click();
  await expect(log).toHaveText("No ripe fruit remains on these branches.");
  await page.keyboard.press("ArrowLeft");
  await signs.click();
  await expect(log).toHaveText("The birds are flying toward South Hollow.");
  expect((await read()).patch).toBeUndefined();

  await restore(635);
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByText(/^Day 2 · 10:40/)).toBeVisible();
  await signs.click();
  await expect(log).toHaveText("The birds have reached South Hollow.");
  expect(await read()).toMatchObject({
    patch: { day: 2, stage: "seed" },
    note: { at: { x: 29, y: 17 }, day: 2, minute: 640 },
  });

  await restore(805);
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByText(/^Day 2 · 13:30/)).toBeVisible();
  await signs.click();
  await expect(log).toHaveText("The birds visited South Hollow earlier today.");
  await page.reload();
  await expect(log).toHaveText("The birds visited South Hollow earlier today.");
  expect(await read()).toMatchObject({
    patch: { day: 2, stage: "seed" },
    note: { at: { x: 29, y: 17 }, day: 2, minute: 810 },
  });
});
