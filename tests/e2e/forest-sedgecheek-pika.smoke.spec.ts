import { expect, test } from "./browser-fixture";

test("The Sedgecheek Pika carries sedge to a rock, stays still with reduced motion, and hides up close", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.install();
  await page.goto("/forest-edge.html");
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByText("Progress saved on this device.")).toBeVisible();
  const slot = "emberwood:forest-edge:v1";
  const map = page.locator(".forest-map canvas");
  const place = async (minute: number, x: number) => {
    await page.evaluate(
      ({ minute, x, slot }) => {
        const state = JSON.parse(localStorage.getItem(slot)!);
        Object.assign(state, { minute, player: { x, y: 5 }, night: null });
        localStorage.setItem(slot, JSON.stringify(state));
      },
      { minute, x, slot },
    );
    await page.reload();
    await expect.poll(() => map.evaluate((canvas: HTMLCanvasElement) =>
      canvas.getContext("2d")!.getImageData(360, 80, 1, 1).data[3],
    )).toBe(255);
  };
  const read = () =>
    map.evaluate((canvas: HTMLCanvasElement) => {
      const width = 23;
      const pixels = canvas.getContext("2d")!.getImageData(360, 80, width, 11).data;
      const fur: number[] = [];
      const hay: number[] = [];
      for (let i = 0; i < pixels.length; i += 4) {
        const [r, g, b] = pixels.slice(i, i + 3);
        if (r === 228 && g === 184 && b === 134) fur.push(i / 4);
        if (r === 198 && g === 189 && b === 102) hay.push(i / 4);
      }
      return { fur, hay };
    });

  await place(459, 17);
  expect(await read()).toEqual({ fur: [], hay: [] });
  await place(460, 17);
  await expect.poll(async () => (await read()).hay.length).toBeGreaterThan(0);
  const rest = await read();
  expect(rest.fur.length).toBeGreaterThan(0);
  const before = await page.evaluate((key) => localStorage.getItem(key), slot);
  await page.clock.runFor(1200);
  expect(await read()).toEqual(rest);

  await page.emulateMedia({ reducedMotion: "no-preference" });
  const visited = new Set<string>();
  let sawReturn = false;
  for (let i = 0; i < 15; i++) {
    await page.clock.runFor(500);
    const { fur, hay } = await read();
    expect(fur.length).toBeGreaterThan(0);
    if (!hay.length) sawReturn = true;
    visited.add(fur.join(","));
  }
  expect(visited.size).toBeGreaterThan(3);
  expect(sawReturn).toBe(true);
  expect(await page.evaluate((key) => localStorage.getItem(key), slot)).toBe(before);

  await page.emulateMedia({ reducedMotion: "reduce" });
  await place(550, 22);
  expect(await read()).toEqual({ fur: [], hay: [] });
  await place(620, 17);
  expect(await read()).toEqual({ fur: [], hay: [] });
});
