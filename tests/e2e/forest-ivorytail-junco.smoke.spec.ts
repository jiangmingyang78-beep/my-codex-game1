import { expect, test } from "./browser-fixture";

const slot = "emberwood:forest-edge:v1";
const url = "/forest-edge.html";

test("Ivorytail Junco hops in its morning patch and stays still with reduced motion", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.install();
  await page.goto(url);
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
    await page.goto(url);
    await expect(map).toBeVisible();
    return bytes;
  }

  const tail = () =>
    map.evaluate((canvas: HTMLCanvasElement) => {
      const data = canvas.getContext("2d")!.getImageData(338, 285, 15, 13).data;
      const points: number[] = [];
      for (let i = 0; i < data.length; i += 4) {
        if (data[i] === 232 && data[i + 1] === 224 && data[i + 2] === 207)
          points.push(i / 4);
      }
      return points;
    });
  await visit(477);
  expect(await tail()).toEqual([]);
  const bytes = await visit(478);
  await expect.poll(tail).toEqual([120, 121, 136, 137]);
  await page.clock.runFor(950);
  expect(await tail()).toEqual([120, 121, 136, 137]);
  expect(await page.evaluate((key) => localStorage.getItem(key), slot)).toBe(
    bytes,
  );

  await page.emulateMedia({ reducedMotion: "no-preference" });
  const poses = new Set<string>();
  for (let n = 0; n < 20; n++) {
    await page.clock.runFor(125);
    poses.add((await tail()).join());
  }
  expect([...poses].sort()).toEqual(["106,107,122,123", "120,121,136,137"]);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await visit(500, { x: 21, y: 15 });
  expect(await tail()).toEqual([]);
  await visit(560);
  expect(await tail()).toEqual([]);
});
