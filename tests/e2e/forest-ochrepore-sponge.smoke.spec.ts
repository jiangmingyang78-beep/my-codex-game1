import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";
import { freezeBeforeLoad } from "./fixture-clock";

const slot = "emberwood:forest-edge:v1";
const cave = (page: Page) => page.locator(".forest-map canvas");
const save = (page: Page) =>
  page.evaluate((key) => localStorage.getItem(key), slot);
const art = (page: Page) =>
  cave(page).evaluate((node: HTMLCanvasElement) => {
    const g = node.getContext("2d");
    if (!g) throw new Error("Missing Forest Edge canvas");
    const rgba = (x: number, y: number) =>
      Array.from(g.getImageData(x, y, 1, 1).data);
    const sample = (x: number, y: number, r: number, g: number, b: number) => {
      const rgb = rgba(x, y);
      return rgb[0] === r && rgb[1] === g && rgb[2] === b;
    };
    return {
      sponge: sample(335, 198, 166, 139, 78),
      pore: sample(335, 199, 62, 58, 48),
      current: [
        sample(336, 197, 111, 164, 145),
        sample(335, 196, 111, 164, 145),
        sample(334, 195, 111, 164, 145),
        sample(333, 194, 111, 164, 145),
      ].findIndex(Boolean),
    };
  });

async function visit(page: Page, high: boolean) {
  await page.evaluate(
    ({ slot, high }) => {
      const data = JSON.parse(localStorage.getItem(slot) ?? "null");
      data.day = high ? 7 : 4;
      data.minute = 420;
      data.player = high ? { x: 26, y: 13 } : { x: 30, y: 20 };
      data.night = null;
      Object.assign(data.water.chamber, {
        visit: null,
        known: true,
        rope: high,
      });
      localStorage.setItem(slot, JSON.stringify(data));
    },
    { slot, high },
  );
  await page.goto("/forest-edge.html");
  await expect(
    page.getByRole("region", { name: "Expedition map" }),
  ).toBeVisible();
  await page.keyboard.press("e");
  await expect(
    page.getByText(
      high ? "Underriver Cavern · High shelf" : "Underriver Cavern · Mud floor",
    ),
  ).toBeVisible();
}

test("high-water caves show the attached sponge and current without writing saves", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/forest-edge.html");
  await expect(
    page.getByRole("region", { name: "Expedition map" }),
  ).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByText("Progress saved on this device.")).toBeVisible();
  await freezeBeforeLoad(page);
  await visit(page, false);
  expect(await art(page)).toEqual({ sponge: false, pore: false, current: -1 });
  await page.goto("/env.json");
  await visit(page, true);
  await expect
    .poll(() => art(page))
    .toEqual({ sponge: true, pore: true, current: -1 });
  await page.clock.runFor(750);
  expect(await art(page)).toEqual({ sponge: true, pore: true, current: -1 });
  const bytes = await save(page);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  // Sample every 125 ms render step. Each 250 ms pixel then has a sample
  // inside its phase even if the last animation frame missed the boundary.
  const seen = new Set<number>();
  for (let i = 0; i < 38; i++) {
    await page.clock.runFor(125);
    const draw = await art(page);
    expect(draw).toMatchObject({ sponge: true, pore: true });
    if (draw.current !== -1) seen.add(draw.current);
  }
  expect(seen.size).toBe(4);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect
    .poll(() => art(page))
    .toEqual({ sponge: true, pore: true, current: -1 });
  expect(await save(page)).toBe(bytes);
});
