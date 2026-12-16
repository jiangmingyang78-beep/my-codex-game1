import { expect, test } from "./browser-fixture";

const slot = "emberwood:forest-edge:v1";
test("Berrybreast Purple Finch reaches from a berry twig and rests in reduced motion", async ({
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
  const bills = () =>
    map.evaluate((surface: HTMLCanvasElement) => {
      const data = surface
        .getContext("2d")!
        .getImageData(370, 140, 17, 11).data;
      const pixels: number[] = [];
      for (let i = 0; i < data.length; i += 4)
        if (data[i] === 225 && data[i + 1] === 188 && data[i + 2] === 124)
          pixels.push(370 + ((i / 4) % 17));
      return pixels;
    });
  await visit(619);
  expect(await bills()).toEqual([]);
  const bytes = await visit(620);
  await expect.poll(bills).toEqual([379]);
  await page.clock.runFor(1000);
  expect(await bills()).toEqual([379]);
  expect(await page.evaluate((key) => localStorage.getItem(key), slot)).toBe(
    bytes,
  );
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const poses = new Set<number>();
  for (let i = 0; i < 24; i++) {
    await page.clock.runFor(125);
    for (const p of await bills()) poses.add(p);
  }
  expect([...poses].sort()).toEqual([379, 381]);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await visit(650, { x: 22, y: 8 });
  expect(await bills()).toEqual([]);
  await visit(680);
  expect(await bills()).toEqual([]);
});
