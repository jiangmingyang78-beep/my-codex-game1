import { expect, test } from "./browser-fixture";

const slot = "emberwood:forest-edge:v1";
test("Siltbrow Woodcock probes the damp riverbank at dawn", async ({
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
        const snapshot = JSON.stringify(state);
        localStorage.setItem(slot, snapshot);
        return snapshot;
      },
      { slot, minute, player },
    );
    await page.goto("/forest-edge.html");
    await expect(map).toBeVisible();
    return bytes;
  }
  const markings = () =>
    map.evaluate((canvas: HTMLCanvasElement) => {
      const { data } = canvas.getContext("2d")!.getImageData(514, 291, 12, 9);
      const found: number[] = [];
      for (let i = 0; i < data.length; i += 4)
        if (data[i] === 215 && data[i + 1] === 180 && data[i + 2] === 132)
          found.push(i / 4);
      return found;
    });
  await visit(424);
  expect(await markings()).toEqual([]);
  const before = await visit(425);
  await expect.poll(markings).toEqual([43]);
  await page.clock.runFor(900);
  expect(await markings()).toEqual([43]);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const poses = new Set<number>();
  for (let i = 0; i < 27; i++) {
    await page.clock.runFor(125);
    for (const mark of await markings()) poses.add(mark);
  }
  expect([...poses].sort((a, b) => a - b)).toEqual([43, 69]);
  expect(await page.evaluate((key) => localStorage.getItem(key), slot)).toBe(
    before,
  );
  await page.emulateMedia({ reducedMotion: "reduce" });
  await visit(450, { x: 30, y: 18 });
  expect(await markings()).toEqual([]);
  await visit(485);
  expect(await markings()).toEqual([]);
});
