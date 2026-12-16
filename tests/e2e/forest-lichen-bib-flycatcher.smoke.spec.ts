import { expect, test } from "./browser-fixture";

const key = "emberwood:forest-edge:v1";
const url = "/forest-edge.html";

test("Lichen-Bib Flycatcher leaves its perch and returns without touching the save", async ({
  page,
}, info) => {
  const map = page.locator(".forest-map canvas");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.install();
  await page.goto(url);
  await expect(map).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await page.clock.runFor(1_100);
  await expect(page.getByText("Progress saved on this device.")).toBeVisible();

  const visit = async (minute: number, x = 7, y = 16) => {
    await page.goto("/env.json");
    const saved = await page.evaluate(
      ({ key, minute, x, y }) => {
        const raw = localStorage.getItem(key);
        if (!raw) throw new Error("Missing disposable Forest Edge save");
        const state = JSON.parse(raw);
        Object.assign(state, { day: 2, minute, player: { x, y }, night: null });
        const next = JSON.stringify(state);
        localStorage.setItem(key, next);
        return next;
      },
      { key, minute, x, y },
    );
    await page.goto(url);
    await expect(map).toBeVisible();
    return saved;
  };

  const eyes = () =>
    map.evaluate((canvas: HTMLCanvasElement) => {
      const left = 503;
      const top = 94;
      const width = 28;
      const { data } = canvas
        .getContext("2d")!
        .getImageData(left, top, width, 12);
      const points: number[][] = [];
      for (let i = 0; i < data.length; i += 4) {
        if (data[i] === 202 && data[i + 1] === 148 && data[i + 2] === 81)
          points.push([
            left + ((i / 4) % width),
            top + Math.floor(i / 4 / width),
          ]);
      }
      return points;
    });

  await visit(724);
  expect(await eyes()).toEqual([]);
  const saved = await visit(725);
  const resting = [[507, 104]];
  await expect.poll(eyes).toEqual(resting);
  await page.clock.runFor(1_200);
  expect(await eyes()).toEqual(resting);
  await map.screenshot({ path: info.outputPath("lichen-bib-perch.png") });

  await page.emulateMedia({ reducedMotion: "no-preference" });
  const positions: number[][] = [];
  for (let i = 0; i < 28; i++) {
    await page.clock.runFor(200);
    const frame = await eyes();
    expect(frame).toHaveLength(1);
    positions.push(frame[0]);
  }
  expect(Math.max(...positions.map(([x]) => x))).toBeGreaterThanOrEqual(520);
  expect(Math.min(...positions.map(([, y]) => y))).toBeLessThanOrEqual(98);
  const airborne = positions.findIndex(([x]) => x >= 520);
  expect(positions.slice(airborne + 1)).toContainEqual(resting[0]);
  expect(await page.evaluate((id) => localStorage.getItem(id), key)).toBe(
    saved,
  );

  await page.emulateMedia({ reducedMotion: "reduce" });
  await visit(799);
  await expect.poll(eyes).toEqual(resting);
  await visit(799, 31, 10);
  expect(await eyes()).toEqual([]);
  await visit(800);
  expect(await eyes()).toEqual([]);
});
