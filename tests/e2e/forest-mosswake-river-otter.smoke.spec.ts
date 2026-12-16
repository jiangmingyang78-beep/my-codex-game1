import { expect, test } from "./browser-fixture";

const slot = "emberwood:forest-edge:v1";
test("Mosswake River Otter swims the return channel and hides near the bank", async ({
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
  async function visit(minute: number, day = 7, player = { x: 7, y: 16 }) {
    await page.goto("/env.json");
    const bytes = await page.evaluate(
      ({ slot, minute, day, player }) => {
        const state = JSON.parse(localStorage.getItem(slot)!);
        Object.assign(state, { minute, day, player });
        const snapshot = JSON.stringify(state);
        localStorage.setItem(slot, snapshot);
        return snapshot;
      },
      { slot, minute, day, player },
    );
    await page.goto("/forest-edge.html");
    await expect(map).toBeVisible();
    return bytes;
  }
  const eyes = () =>
    map.evaluate((canvas: HTMLCanvasElement) => {
      const { data } = canvas.getContext("2d")!.getImageData(544, 273, 16, 12);
      const seen: number[] = [];
      for (let i = 0; i < data.length; i += 4)
        if (data[i] === 227 && data[i + 1] === 203 && data[i + 2] === 145)
          seen.push(544 + ((i / 4) % 16));
      return seen;
    });
  await visit(909);
  expect(await eyes()).toEqual([]);
  const save = await visit(910);
  await expect.poll(eyes).toEqual([554]);
  await page.clock.runFor(900);
  expect(await eyes()).toEqual([554]);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const poses = new Set<number>();
  for (let i = 0; i < 25; i++) {
    await page.clock.runFor(125);
    for (const eye of await eyes()) poses.add(eye);
  }
  expect([...poses].sort()).toEqual([554, 555]);
  expect(await page.evaluate((key) => localStorage.getItem(key), slot)).toBe(
    save,
  );
  await page.emulateMedia({ reducedMotion: "reduce" });
  await visit(930, 4);
  expect(await eyes()).toEqual([]);
  await visit(930, 7, { x: 32, y: 17 });
  expect(await eyes()).toEqual([]);
  await visit(985);
  expect(await eyes()).toEqual([]);
});
