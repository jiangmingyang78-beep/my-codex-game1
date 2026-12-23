import { expect, test } from "./browser-fixture";
import { expectForestStill } from "./forest-motion";

test("A distant rock reveals the ground beetle at dusk, with a steady reduced-motion pose", async ({
  page,
}, info) => {
  await page.clock.install();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/forest-edge.html");
  await expect(page.getByRole("region", { name: "Expedition map" })).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByText("Progress saved on this device.")).toBeVisible();
  const slot = "emberwood:forest-edge:v1";
  const setup = async (minute: number, x: number) => {
    await page.evaluate(
      ({ minute, x, slot }) => {
        const state = JSON.parse(localStorage.getItem(slot)!);
        Object.assign(state, { minute, player: { x, y: 4 }, night: null });
        localStorage.setItem(slot, JSON.stringify(state));
      },
      { minute, x, slot },
    );
    await page.reload();
  };
  const map = page.locator(".forest-map canvas");
  const glint = () =>
    map.evaluate((canvas: HTMLCanvasElement) => {
      const { data } = canvas.getContext("2d")!.getImageData(197, 77, 7, 1);
      return Array.from({ length: 7 }, (_, i) => i).filter(
        (i) =>
          data[i * 4] === 134 &&
          data[i * 4 + 1] === 161 &&
          data[i * 4 + 2] === 132,
      );
    });
  expect(await glint()).toEqual([]);
  await setup(960, 9);
  await expect.poll(glint).toEqual([1, 2]);
  await map.screenshot({
    path: info.outputPath("flintgreen-ground-beetle.png"),
  });
  await expectForestStill(page, 600, async () => {
    expect(await glint()).toEqual([1, 2]);
  });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect.poll(glint, { timeout: 9_000 }).toEqual([3, 4]);

  await page.emulateMedia({ reducedMotion: "reduce" });
  await setup(960, 11);
  expect(await glint()).toEqual([]);
  await setup(1080, 9);
  expect(await glint()).toEqual([]);
  expect(
    await page.evaluate((key) => localStorage.getItem(key), slot),
  ).not.toMatch(/flintgreen|beetle/i);
});
