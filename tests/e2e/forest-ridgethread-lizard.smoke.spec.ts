import { expect, test } from "./browser-fixture";
import { expectForestStill } from "./forest-motion";

test("the rock lizard flicks its tail at South ridge, with a still reduced-motion pose", async ({
  page,
}, info) => {
  await page.clock.install();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/forest-edge.html");
  await expect(page.getByRole("region", { name: "Expedition map" })).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByText("Progress saved on this device.")).toBeVisible();
  const checkpoint = async (minute: number) => {
    await page.evaluate((minute) => {
      const slot = "emberwood:forest-edge:v1";
      const save = JSON.parse(localStorage.getItem(slot)!);
      save.minute = minute;
      localStorage.setItem(slot, JSON.stringify(save));
    }, minute);
    await page.reload();
  };
  const read = () =>
    page.locator(".forest-map canvas").evaluate((canvas: HTMLCanvasElement) => {
      const painter = canvas.getContext("2d")!;
      const data = painter.getImageData(467, 290, 12, 8).data;
      let hatch = 0;
      for (let i = 0; i < data.length; i += 4) {
        if (data[i] === 186 && data[i + 1] === 153 && data[i + 2] === 96)
          hatch++;
      }
      return { hatch, pixels: Array.from(data).join(",") };
    });

  await expect.poll(async () => (await read()).hatch).toBe(0);
  await checkpoint(600);
  await expect(page.getByText(/Day 1 · 10:00/)).toBeVisible();
  await expect.poll(async () => (await read()).hatch).toBeGreaterThan(0);
  const still = await read();
  await page
    .locator(".forest-map canvas")
    .screenshot({ path: info.outputPath("south-ridge-lizard.png") });
  await expectForestStill(page, 350, async () => {
    expect(await read()).toEqual(still);
  });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect
    .poll(async () => (await read()).pixels, {
      timeout: 8_000,
      intervals: [100],
    })
    .not.toBe(still.pixels);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await checkpoint(960);
  await expect(page.getByText(/Day 1 · 16:00/)).toBeVisible();
  await expect.poll(async () => (await read()).hatch).toBe(0);
});
