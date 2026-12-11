import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

const key = "emberwood:forest-edge:v1";

async function restore(page: Page, day: number) {
  await page.evaluate(
    ({ key, day }) => {
      const state = JSON.parse(localStorage.getItem(key)!);
      state.day = day;
      state.minute = 420;
      state.player = { x: 30, y: 20 };
      state.night = null;
      localStorage.setItem(key, JSON.stringify(state));
    },
    { key, day },
  );
  await page.reload();
  await expect(page.getByText(new RegExp(`^Day ${day} · 07:00`))).toBeVisible();
}

async function crownRow(page: Page) {
  return page.locator(".forest-map canvas").evaluate((node: HTMLCanvasElement) => {
    const pixels = node.getContext("2d")!.getImageData(544, 296, 17, 17).data;
    for (let i = 0; i < pixels.length; i += 4) {
      if (pixels[i] === 177 && pixels[i + 1] === 80 && pixels[i + 2] === 61)
        return Math.floor(i / 4 / 17);
    }
    return -1;
  });
}

test("Siltcrown Crane watches and probes at low water, without changing the save", async ({ page }) => {
  await page.goto("/forest-edge.html");
  await expect(page.getByRole("region", { name: "Expedition map" })).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByText("Progress saved on this device.")).toBeVisible();
  await restore(page, 4);
  const source = await page.evaluate((key) => localStorage.getItem(key), key);
  const seen = new Set<number>();
  await expect.poll(async () => {
    seen.add(await crownRow(page));
    return seen.has(1) && seen.has(11);
  }, { timeout: 8_000, intervals: [100, 120, 160, 250] }).toBe(true);
  expect(await page.evaluate((key) => localStorage.getItem(key), key)).toBe(source);

  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(() => crownRow(page)).toBe(1);
  // Hold for a full probing cycle to catch any animation with reduced motion.
  const rows = await page.locator(".forest-map canvas").evaluate(async (node: HTMLCanvasElement) => {
    const ctx = node.getContext("2d")!;
    const seen = new Set<number>();
    for (let j = 0; j <= 25; j++) {
      const pixels = ctx.getImageData(544, 296, 17, 17).data;
      for (let i = 0; i < pixels.length; i += 4) {
        if (pixels[i] === 177 && pixels[i + 1] === 80 && pixels[i + 2] === 61)
          seen.add(Math.floor(i / 4 / 17));
      }
      await new Promise((done) => setTimeout(done, 200));
    }
    return [...seen];
  });
  expect(rows).toEqual([1]);
  await restore(page, 7);
  expect(await crownRow(page)).toBe(-1);
});
