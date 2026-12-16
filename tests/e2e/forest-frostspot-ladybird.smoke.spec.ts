import { expect, test } from "./browser-fixture";

const slot = "emberwood:forest-edge:v1";
test("Frostspot Ladybird climbs a pine, with a static pose in reduced motion", async ({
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
  const spots = () =>
    map.evaluate((canvas: HTMLCanvasElement) => {
      const data = canvas.getContext("2d")!.getImageData(132, 91, 10, 9).data;
      const pixels: number[] = [];
      for (let n = 0; n < data.length; n += 4)
        if (data[n] === 227 && data[n + 1] === 189 && data[n + 2] === 144)
          pixels.push(n / 4);
      return pixels;
    });
  await visit(789);
  expect(await spots()).toEqual([]);
  const bytes = await visit(790);
  await expect.poll(spots).toEqual([53, 65]);
  await page.clock.runFor(1100);
  expect(await spots()).toEqual([53, 65]);
  expect(await page.evaluate((key) => localStorage.getItem(key), slot)).toBe(
    bytes,
  );

  await page.emulateMedia({ reducedMotion: "no-preference" });
  const poses = new Set<string>();
  for (let n = 0; n < 18; n++) {
    await page.clock.runFor(125);
    poses.add((await spots()).join());
  }
  expect([...poses].sort()).toEqual(["33,45", "43,55", "53,65"]);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await visit(840, { x: 8, y: 7 });
  expect(await spots()).toEqual([]);
  await visit(872);
  expect(await spots()).toEqual([]);
});
