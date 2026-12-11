import { writeFile } from "node:fs/promises";
import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

const slot = "emberwood:forest-edge:v1";

async function enter(page: Page, high: boolean) {
  await page.evaluate(
    ({ slot, high }) => {
      const raw = localStorage.getItem(slot);
      if (!raw) throw new Error("Missing disposable Forest Edge save");
      const checkpoint = JSON.parse(raw);
      checkpoint.day = high ? 7 : 4;
      checkpoint.minute = 420;
      checkpoint.player = high ? { x: 26, y: 13 } : { x: 30, y: 20 };
      checkpoint.night = null;
      Object.assign(checkpoint.water.chamber, {
        visit: null,
        known: true,
        rope: high,
      });
      localStorage.setItem(slot, JSON.stringify(checkpoint));
    },
    { slot, high },
  );
  await page.reload();
  await expect(page.getByRole("region", { name: "Expedition map" })).toBeVisible();
  await page.keyboard.press("e");
  await expect(
    page.getByText(
      high ? "Underriver Cavern · High shelf" : "Underriver Cavern · Mud floor",
    ),
  ).toBeVisible();
}

test("cavern waves animate without recalculating the static colors on every frame", async ({
  page,
}, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => {
    const probe = { active: false, paints: 0, picks: 0 };
    Reflect.set(window, "cavernPaintProbe", probe);
    const rect = CanvasRenderingContext2D.prototype.fillRect;
    CanvasRenderingContext2D.prototype.fillRect = function (...args) {
      if (
        probe.active &&
        this.canvas.matches(".forest-map canvas") &&
        this.fillStyle === "#182622" &&
        args[2] === this.canvas.width &&
        args[3] === this.canvas.height
      ) {
        probe.paints++;
        if (probe.paints === 13) probe.active = false;
      }
      return rect.apply(this, args);
    };
    const multiply = Math.imul;
    Math.imul = (a, b) => {
      if (probe.active && probe.paints > 0 && a === 6 && b === 1686049)
        probe.picks++;
      return multiply(a, b);
    };
  });
  await page.goto("/forest-edge.html");
  await expect(page.getByRole("region", { name: "Expedition map" })).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByText("Progress saved on this device.")).toBeVisible();
  await enter(page, false);
  const canvas = page.locator(".forest-map canvas");
  async function capture(name: string) {
    const png = await canvas.evaluate(
      (node: HTMLCanvasElement) => node.toDataURL("image/png").split(",")[1],
    );
    const bytes = Buffer.from(png, "base64");
    await writeFile(info.outputPath(`${name}.png`), bytes);
    return bytes;
  }
  await expect
    .poll(() =>
      canvas.evaluate(
        (node: HTMLCanvasElement) =>
          node.getContext("2d")?.getImageData(168, 233, 1, 1).data[0],
      ),
    )
    .toBe(116);
  const still = await capture("cavern-low");

  await page.evaluate(() => {
    Reflect.get(window, "cavernPaintProbe").active = true;
  });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const read = () =>
    page.evaluate(() => Reflect.get(window, "cavernPaintProbe"));
  await expect.poll(async () => (await read()).paints).toBe(13);
  const picks = (await read()).picks;
  expect(picks).toBe(process.env.FOREST_CAVERN_LEGACY === "1" ? 4320 : 0);
  await expect
    .poll(async () =>
      canvas.evaluate(
        (node: HTMLCanvasElement) => node.toDataURL("image/png").split(",")[1],
      ),
    )
    .not.toBe(still.toString("base64"));

  await page.emulateMedia({ reducedMotion: "reduce" });
  await enter(page, true);
  await expect
    .poll(() =>
      canvas.evaluate(
        (node: HTMLCanvasElement) =>
          node.getContext("2d")?.getImageData(0, 0, 1, 1).data[0],
      ),
    )
    .toBe(24);
  await expect
    .poll(() =>
      canvas.evaluate(
        (node: HTMLCanvasElement) =>
          node.getContext("2d")?.getImageData(168, 233, 1, 1).data[0],
      ),
    )
    .not.toBe(116);
  expect((await capture("cavern-high")).equals(still)).toBe(false);
});
