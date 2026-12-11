import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

const saveKey = "emberwood:forest-edge:v1";
async function checkpoint(page: Page, day: number, x: number, y: number) {
  await page.evaluate(
    ({ key, day, x, y }) => {
      const state = JSON.parse(localStorage.getItem(key)!);
      Object.assign(state, { day, minute: 420, player: { x, y }, night: null });
      localStorage.setItem(key, JSON.stringify(state));
    },
    { key: saveKey, day, x, y },
  );
  await page.reload();
}

async function dawn(page: Page, day: number) {
  await page
    .getByRole("button", { name: "Wait at the cabin until dusk" })
    .click();
  await page.getByRole("button", { name: "Sleep until dawn" }).click();
  await expect(page.getByText(new RegExp(`Day ${day} · 07:00`))).toBeVisible();
}

test("the reed weir shows absolute return-flow dates without changing deposited drift", async ({
  page,
}) => {
  await page.goto("/forest-edge.html");
  await expect(page.getByRole("region", { name: "Expedition map" })).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByText("Progress saved on this device.")).toBeVisible();
  const inspect = page.getByRole("button", { name: "Inspect the reed weir" });
  const checkBay = (laid: number, shape: string, valve: string) =>
    expect
      .poll(() =>
        page.evaluate((key) => {
          const bay = JSON.parse(localStorage.getItem(key)!).water.bay;
          return { laid: bay.laid, shape: bay.shape, valve: bay.valve };
        }, saveKey),
      )
      .toEqual({ laid, shape, valve });

  await checkpoint(page, 6, 27, 16);
  await inspect.click();
  await expect(page.getByText(/Day 7 at dawn: The intact weir/)).toBeVisible();
  await checkpoint(page, 6, 6, 17);
  await dawn(page, 7);
  await checkBay(7, "gather", "gather");

  await checkpoint(page, 7, 27, 16);
  await page.getByRole("button", { name: "Open two gaps in the weir" }).click();
  await expect(
    page.getByText(/feed both side channels.*at dawn on Day 14/),
  ).toBeVisible();
  await checkBay(7, "gather", "split");
  await page.reload();
  await inspect.click();
  await expect(
    page.getByText(/Day 14 at dawn: Two gaps will split drift/),
  ).toBeVisible();

  await checkpoint(page, 7, 6, 17);
  for (let day = 8; day <= 14; day++) await dawn(page, day);
  await checkBay(14, "split", "split");
  await checkpoint(page, 14, 27, 16);
  await page
    .getByRole("button", { name: "Close both gaps in the weir" })
    .click();
  await expect(
    page.getByText(/concentrate drift in the Backbay.*at dawn on Day 21/),
  ).toBeVisible();
  await checkBay(14, "split", "gather");
  await page.reload();
  await inspect.click();
  await expect(page.getByText(/Day 21 at dawn: The intact weir/)).toBeVisible();

  await checkpoint(page, 14, 6, 17);
  for (let day = 15; day <= 21; day++) await dawn(page, day);
  await checkBay(21, "gather", "gather");
});
