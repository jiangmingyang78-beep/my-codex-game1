import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

const key = "emberwood:forest-edge:v1";
async function checkpoint(page: Page, day: number) {
  await page.evaluate(
    ({ key, day }) => {
      const state = JSON.parse(localStorage.getItem(key)!);
      Object.assign(state, {
        day,
        minute: 420,
        player: { x: 32, y: 5 },
        night: null,
      });
      localStorage.setItem(key, JSON.stringify(state));
    },
    { key, day },
  );
  await page.reload();
}

test("a map click on flooded stones explains the dry bank fallback and the real reopening day", async ({
  page,
}) => {
  await page.goto("/forest-edge.html");
  await expect(page.getByRole("region", { name: "Expedition map" })).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByText("Progress saved on this device.")).toBeVisible();
  const canvas = page.locator(".forest-map canvas");
  const click = async (x: number, y: number) => {
    await canvas.click({ trial: true });
    const b = (await canvas.boundingBox())!;
    await canvas.click({
      position: {
        x: ((x + 0.5) * b.width) / 36,
        y: ((y + 0.5) * b.height) / 22,
      },
    });
  };
  await checkpoint(page, 5);
  await click(33, 5);
  await expect(page.locator(".forest-log")).toHaveText(
    "North gravel shoal is submerged. Stay on the bank; stepping stones reopen on Day 10.",
  );
  await expect(page.getByText(/Day 5 · 07:00/)).toBeVisible();
  await click(35, 3);
  await expect(page.locator(".forest-log")).toHaveText(
    "No route reaches that tile. Try going around along the field path.",
  );
  await checkpoint(page, 10);
  await click(33, 5);
  await expect(page.getByText(/Day 10 · 07:05/)).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(
        (key) => JSON.parse(localStorage.getItem(key)!).player,
        key,
      ),
    )
    .toEqual({ x: 33, y: 5 });
  await expect(page.locator(".forest-log")).not.toContainText("is submerged");
});
