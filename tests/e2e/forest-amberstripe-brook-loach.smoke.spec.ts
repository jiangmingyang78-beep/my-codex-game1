import { expect, test } from "./browser-fixture";

const slot = "emberwood:forest-edge:v1";
test("Amberstripe Brook Loach glides along the stream bank and rests in reduced motion", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.install();
  await page.goto("/forest-edge.html");
  const map = page.locator(".forest-map canvas");
  await expect(map).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await page.clock.runFor(1100);
  await expect(page.getByText("Progress saved on this device.")).toBeVisible();

  async function visit(minute: number, player = { x: 7, y: 16 }) {
    await page.goto("/env.json");
    const bytes = await page.evaluate(
      ({ slot, minute, player }) => {
        const state = JSON.parse(localStorage.getItem(slot)!);
        Object.assign(state, { minute, player });
        const bytes = JSON.stringify(state);
        localStorage.setItem(slot, bytes);
        return bytes;
      },
      { slot, minute, player },
    );
    await page.goto("/forest-edge.html");
    await expect(map).toBeVisible();
    return bytes;
  }
  const eyes = () =>
    map.evaluate((canvas: HTMLCanvasElement) => {
      const data = canvas.getContext("2d")!.getImageData(543, 149, 23, 7).data;
      const points: number[] = [];
      for (let i = 0; i < data.length; i += 4)
        if (data[i] === 215 && data[i + 1] === 184 && data[i + 2] === 144)
          points.push(543 + ((i / 4) % 23));
      return points;
    });
  await visit(969);
  expect(await eyes()).toEqual([]);
  const bytes = await visit(970);
  await expect.poll(eyes).toEqual([554]);
  await page.clock.runFor(1000);
  expect(await eyes()).toEqual([554]);
  expect(await page.evaluate((key) => localStorage.getItem(key), slot)).toBe(
    bytes,
  );
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const seen = new Set<number>();
  for (let i = 0; i < 24; i++) {
    await page.clock.runFor(125);
    for (const x of await eyes()) seen.add(x);
  }
  expect([...seen].sort((a, b) => a - b)).toEqual([554, 555, 556, 557, 558]);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await visit(1010, { x: 32, y: 9 });
  expect(await eyes()).toEqual([]);
  await visit(1043);
  expect(await eyes()).toEqual([]);
});
