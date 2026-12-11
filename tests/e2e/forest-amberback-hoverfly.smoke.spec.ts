import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

const slot = "emberwood:forest-edge:v1";

function amberPixels(page: Page) {
  return page.locator(".forest-map canvas").evaluate((canvas) => {
    const context = (canvas as HTMLCanvasElement).getContext("2d");
    if (!context) throw new Error("Missing Forest Edge canvas");
    const originX = 374;
    const originY = 132;
    const width = 23;
    const pixels = context.getImageData(originX, originY, width, 17).data;
    const points: string[] = [];
    for (let i = 0; i < pixels.length; i += 4) {
      if (
        pixels[i] === 245 &&
        pixels[i + 1] === 183 &&
        pixels[i + 2] === 102 &&
        pixels[i + 3] === 255
      ) {
        const x = originX + ((i / 4) % width);
        const y = originY + Math.floor(i / 4 / width);
        points.push(`${x},${y}`);
      }
    }
    return points.join(";");
  });
}

test("Amberback Hoverfly appears over the sprouting berry patch by day only", async ({
  page,
}, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/forest-edge.html");
  const amber = () => amberPixels(page);
  await expect(page.getByText(/Berries dormant/)).toBeVisible();
  expect(await amber()).toBe("");

  await page.getByRole("button", { name: /Clear a forest window/ }).click();
  await expect(page.getByText(/Felled 10 trees/)).toBeVisible();
  await page.getByRole("button", { name: "Cabin", exact: true }).click();
  const wait = page.getByRole("button", {
    name: "Wait at the cabin until dusk",
  });
  const sleep = page.getByRole("button", { name: "Sleep until dawn" });
  await wait.click();
  await sleep.click();
  await expect(page.getByText(/Berries sprouting/)).toBeVisible();
  const still = "383,139;384,139";
  await expect.poll(amber).toBe(still);
  await page.locator(".forest-map canvas").screenshot({
    path: info.outputPath("amberback-at-berry-patch.png"),
  });
  expect(await amber()).toBe(still);

  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect.poll(amber, { intervals: [60, 80, 120] }).not.toBe(still);
  expect(await amber()).not.toBe("");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(amber).toBe(still);
  await page.reload();
  await expect.poll(amber).toBe(still);

  const saved = await page.evaluate((key) => localStorage.getItem(key), slot);
  expect(saved).not.toBeNull();
  expect(saved).not.toMatch(/hoverfly|amberback/i);
  await wait.click();
  await expect(page.getByText(/Day 2 · .* · Night/)).toBeVisible();
  await expect.poll(amber).toBe("");
});
