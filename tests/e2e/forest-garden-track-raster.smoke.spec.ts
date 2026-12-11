import { expect, test } from "./browser-fixture";

test("Forest Edge paints the correct bare-bed marks after real deer visits, dawns and reload", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.install();
  await page.addInitScript(() => {
    const gardenTrace: string[] = [];
    Reflect.set(window, "g120GardenTrace", gardenTrace);
    const rect = CanvasRenderingContext2D.prototype.fillRect;
    CanvasRenderingContext2D.prototype.fillRect = function (x, y, w, h) {
      if (this.canvas.parentElement?.classList.contains("forest-map")) {
        if (this.fillStyle === "#3f3e32" && x === 305 && y === 225)
          gardenTrace.length = 0;
        if (this.fillStyle === "#c1ad7e" && w === 3 && h === 2)
          gardenTrace.push(`${x},${y}`);
      }
      return rect.call(this, x, y, w, h);
    };
  });
  await page.goto("/forest-edge.html");
  const note = page.locator(".forest-log");
  const crops = page.getByText("Crops", { exact: true }).locator("+ dd");
  const read = () =>
    page.evaluate(() => {
      const raw = localStorage.getItem("emberwood:forest-edge:v1");
      if (!raw) throw new Error("Missing disposable Forest Edge checkpoint");
      const state = JSON.parse(raw);
      const expected = Array.from({ length: 6 }, (_, i) => ({
        x: 19 + (i % 3),
        y: 14 + Math.floor(i / 3),
      })).flatMap((cell, i) =>
        i >= state.crops &&
        state.tracks.some(
          (track: { x: number; y: number; kind: string }) =>
            track.kind === "deer" &&
            Math.abs(track.x - cell.x) + Math.abs(track.y - cell.y) <= 2,
        )
          ? [`${cell.x * 16 + 7},${cell.y * 16 + 7}`]
          : [],
      );
      const canvas =
        document.querySelector<HTMLCanvasElement>(".forest-map canvas")!;
      const ctx = canvas.getContext("2d")!;
      return {
        day: state.day,
        minute: state.minute,
        biteAt: state.night?.biteAt as number | undefined,
        tracks: state.tracks,
        expected,
        drawn: [...Reflect.get(window, "g120GardenTrace")],
        pixels: expected.map((p) => {
          const [x, y] = p.split(",").map(Number);
          return Array.from(ctx.getImageData(x + 1, y, 1, 1).data);
        }),
      };
    });
  const cycle = async (day: number) => {
    await page
      .getByRole("button", { name: "Wait at the cabin until dusk" })
      .click();
    const before = await read();
    if (before.biteAt !== undefined) {
      const ticks = Math.max(0, Math.ceil((before.biteAt - before.minute) / 4));
      await page.clock.runFor((ticks + 2) * 800);
    }
    await page.getByRole("button", { name: "Sleep until dawn" }).click();
    await expect(page.getByText(new RegExp(`Day ${day} ·`))).toBeVisible();
  };
  const check = async () => {
    await expect
      .poll(async () => {
        const frame = await read();
        return JSON.stringify(frame.drawn) === JSON.stringify(frame.expected);
      })
      .toBe(true);
    const frame = await read();
    expect(
      frame.pixels.every((rgba) => rgba.join(",") === "193,173,126,255"),
    ).toBe(true);
    return frame;
  };

  await page.getByRole("button", { name: /Clear a forest window/ }).click();
  await expect(note).toContainText("Felled 10 trees");
  await page.getByRole("button", { name: "Garden", exact: true }).click();
  await page.getByRole("button", { name: "Harvest the garden" }).click();
  await expect(crops).toHaveText("0/6");
  await page.getByRole("button", { name: "Cabin", exact: true }).click();
  await cycle(2);
  const second = await check();
  expect(second.expected.length).toBeGreaterThan(0);

  await page.reload();
  await expect(page.getByText(/Day 2 ·/)).toBeVisible();
  expect((await check()).drawn).toEqual(second.drawn);

  await cycle(3);
  expect((await check()).day).toBe(3);
});
