import { expect, test } from "./browser-fixture";

const slot = "emberwood:forest-edge:v1";

test("Ashmoss Jumping Slug only curls when approached at dusk", async ({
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
    const saved = await page.evaluate(
      ({ slot, minute, player }) => {
        const state = JSON.parse(localStorage.getItem(slot)!);
        const bytes = JSON.stringify({ ...state, minute, player });
        localStorage.setItem(slot, bytes);
        return bytes;
      },
      { slot, minute, player },
    );
    await page.goto("/forest-edge.html");
    await expect(map).toBeVisible();
    return saved;
  }
  const markings = () =>
    map.evaluate((canvas: HTMLCanvasElement) => {
      const { data } = canvas.getContext("2d")!.getImageData(132, 120, 9, 5);
      const found: number[] = [];
      for (let i = 0; i < data.length; i += 4) {
        if (data[i] === 147 && data[i + 1] === 181 && data[i + 2] === 162)
          found.push(i / 4);
      }
      return found;
    });
  await visit(1029);
  expect(await markings()).toEqual([]);
  const saved = await visit(1030, { x: 12, y: 7 });
  await expect.poll(markings).toEqual([15]);
  await page.clock.runFor(950);
  expect(await markings()).toEqual([15]);
  await page.emulateMedia({ reducedMotion: "no-preference" });

  const poses = new Set<number>();
  for (let i = 0; i < 24; i++) {
    await page.clock.runFor(125);
    for (const mark of await markings()) poses.add(mark);
  }
  expect([...poses].sort((a, b) => a - b)).toEqual([5, 15]);
  expect(await page.evaluate((key) => localStorage.getItem(key), slot)).toBe(
    saved,
  );
  await visit(1030);
  await page.clock.runFor(2000);
  expect(await markings()).toEqual([15]);
  await visit(1050, { x: 8, y: 9 });
  expect(await markings()).toEqual([]);
  await visit(1075);
  expect(await markings()).toEqual([]);
});
