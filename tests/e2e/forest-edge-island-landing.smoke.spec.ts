import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

const key = "emberwood:forest-edge:v1";

async function checkpoint(page: Page, day: number, x: number, y: number) {
  await page.evaluate(
    ({ key, day, x, y }) => {
      const s = JSON.parse(localStorage.getItem(key)!);
      Object.assign(s, { day, minute: 420, player: { x, y }, night: null });
      localStorage.setItem(key, JSON.stringify(s));
    },
    { key, day, x, y },
  );
  await page.reload();
}

test("Forest Edge shows where and when the already-drifting island docks", async ({
  page,
}) => {
  await page.goto("/forest-edge.html");
  await expect(page.getByRole("region", { name: "Expedition map" })).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByText("Progress saved on this device.")).toBeVisible();
  await checkpoint(page, 6, 32, 5);
  await page.getByRole("button", { name: "Loosen the mooring rope" }).click();
  await checkpoint(page, 6, 6, 17);
  await page
    .getByRole("button", { name: "Wait at the cabin until dusk" })
    .click();
  await page.getByRole("button", { name: "Sleep until dawn" }).click();
  await expect(page.getByText(/Day 7 · 07:00/)).toBeVisible();

  const inspect = page.getByRole("button", {
    name: "Inspect the mooring and willow island",
  });
  const wait = page.getByRole("button", {
    name: "Wait on dry land until 12:00",
  });
  await checkpoint(page, 7, 32, 5);
  await inspect.click();
  await expect(
    page.getByText(/drifting toward South reed point. It docks at 12:00/),
  ).toBeVisible();
  await expect(wait).toHaveCount(0);
  await checkpoint(page, 7, 32, 20);
  await inspect.click();
  await expect(page.getByText(/It docks here at 12:00/)).toBeVisible();
  await page.reload();
  await wait.click();
  await expect(page.getByText(/Day 7 · 12:00/)).toBeVisible();
  await expect(
    page.getByText("The willow island has tied up at its new mooring."),
  ).toBeVisible();
  await expect(wait).toHaveCount(0);
  await inspect.click();
  await expect(
    page.getByText("The willow island is tied to this post.", { exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate((key) => {
      const { water, minute } = JSON.parse(localStorage.getItem(key)!);
      return { minute, ...water.nest };
    }, key),
  ).toMatchObject({ minute: 720, berth: "south", bound: true, voyage: null });
});
