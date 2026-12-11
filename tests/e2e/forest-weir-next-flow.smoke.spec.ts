import { expect, test } from "./browser-fixture";

const key = "emberwood:forest-edge:v1";

test("Reed Weir previews which banks get the next return flow before changing it", async ({
  page,
}) => {
  await page.goto("/forest-edge.html");
  await expect(page.getByRole("region", { name: "Expedition map" })).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByText("Progress saved on this device.")).toBeVisible();
  await page.evaluate((key) => {
    const state = JSON.parse(localStorage.getItem(key)!);
    Object.assign(state, {
      day: 8,
      minute: 540,
      night: null,
      player: { x: 27, y: 16 },
    });
    Object.assign(state.water.bay, {
      valve: "gather",
      shape: "gather",
      laid: 7,
      load: 5,
    });
    localStorage.setItem(key, JSON.stringify(state));
  }, key);
  await page.reload();
  const open = page.getByRole("button", {
    name: "Open two gaps in the weir · Next flow to the side channels",
    exact: true,
  });
  const close = page.getByRole("button", {
    name: "Close both gaps in the weir · Next flow to the Backbay",
    exact: true,
  });
  await expect(open).toBeVisible();
  await open.click();
  await expect(close).toBeVisible();
  const read = () =>
    page.evaluate(
      (key) => JSON.parse(localStorage.getItem(key)!).water.bay,
      key,
    );
  expect(await read()).toMatchObject({
    valve: "split",
    shape: "gather",
    load: 5,
  });
  await page.reload();
  await expect(close).toBeVisible();
  await close.click();
  expect(await read()).toMatchObject({
    valve: "gather",
    shape: "gather",
    load: 5,
  });
});
