import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

async function startAdventure(page: Page) {
  await page.goto("/");
  await page.locator('[data-ocid="title.adventure_button"]').click();
  await page.getByRole("button", { name: "New Game", exact: true }).click();
  await expect(page.getByText(/^Objective:/).first()).toBeVisible();
  return page.locator("canvas[data-test-webgl=ready]").first();
}

test("Adventure keeps an integer viewport, falls back on small screens, and restores the title", async ({
  page,
}) => {
  test.setTimeout(60_000);
  const canvas = await startAdventure(page);
  for (const [width, height, displayWidth, displayHeight] of [
    [800, 450, 800, 450],
    [1200, 675, 1200, 675],
    [1001, 613, 800, 450],
    [320, 220, 320, 180],
  ]) {
    await page.setViewportSize({ width, height });
    await expect
      .poll(() =>
        canvas.evaluate((element) => {
          const node = element as HTMLCanvasElement;
          const box = node.getBoundingClientRect();
          return [
            node.width,
            node.height,
            Math.round(box.width),
            Math.round(box.height),
            Math.floor(box.x),
            Math.floor(box.y),
          ];
        }),
      )
      .toEqual([
        400,
        225,
        displayWidth,
        displayHeight,
        Math.floor((width - displayWidth) / 2),
        Math.floor((height - displayHeight) / 2),
      ]);
  }
  await page.setViewportSize({ width: 1001, height: 613 });
  await page.getByRole("button", { name: "Pause", exact: true }).click();
  await page
    .getByRole("button", { name: "Return to title", exact: true })
    .click();
  await expect
    .poll(() =>
      canvas.evaluate((element) => {
        const node = element as HTMLCanvasElement;
        return [node.width, node.height];
      }),
    )
    .toEqual([1001, 613]);
  await page.locator('[data-ocid="title.adventure_button"]').click();
  await page.locator('[data-ocid="title.eternal_button"]').click();
  await expect(
    page.getByRole("region", { name: "Eternal Mode loadout" }),
  ).toBeVisible();
  await expect
    .poll(() =>
      canvas.evaluate((element) => {
        const node = element as HTMLCanvasElement;
        return [node.width, node.height];
      }),
    )
    .toEqual([1001, 613]);
});

test.describe("High-density and reduced-motion viewport", () => {
  test.use({ deviceScaleFactor: 2, reducedMotion: "reduce" });
  test("Keeps the native raster at 400 by 225 on a 2x density display", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 800, height: 450 });
    const canvas = await startAdventure(page);
    await expect
      .poll(() =>
        canvas.evaluate((element) => {
          const node = element as HTMLCanvasElement;
          const box = node.getBoundingClientRect();
          return [
            node.width,
            node.height,
            box.width,
            box.height,
            devicePixelRatio,
          ];
        }),
      )
      .toEqual([400, 225, 800, 450, 2]);
    await expect(page.locator('[data-ocid="game.error_state"]')).toBeHidden();
  });
});
