import { expect, test } from "./browser-fixture";

const slot = "emberwood:forest-edge:v1";

test("Fernshade Dagger Caterpillar curls beneath a leaf without entering the save", async ({
  page,
}) => {
  await page.clock.install();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/forest-edge.html");
  const map = page.locator(".forest-map canvas");
  await expect(map).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByText("Progress saved on this device.")).toBeVisible();

  async function visit(minute: number, player = { x: 7, y: 16 }) {
    await page.goto("/env.json");
    const bytes = await page.evaluate(
      ({ slot, minute, player }) => {
        const state = JSON.parse(localStorage.getItem(slot)!);
        const text = JSON.stringify({ ...state, minute, player, night: null });
        localStorage.setItem(slot, text);
        return text;
      },
      { slot, minute, player },
    );
    await page.goto("/forest-edge.html");
    await expect(map).toBeVisible();
    return bytes;
  }

  const paint = () =>
    map.evaluate((node: HTMLCanvasElement) => {
      const ctx = node.getContext("2d")!;
      const same = (x: number, y: number, r: number, g: number, b: number) => {
        const c = ctx.getImageData(x, y, 1, 1).data;
        return c[0] === r && c[1] === g && c[2] === b && c[3] === 255;
      };
      return {
        leaf: same(280, 134, 140, 155, 102),
        tip: same(283, 136, 205, 214, 146)
          ? 283
          : same(282, 136, 205, 214, 146)
            ? 282
            : null,
      };
    });
  await visit(839);
  expect(await paint()).toEqual({ leaf: false, tip: null });
  const bytes = await visit(840);
  await expect.poll(paint).toEqual({ leaf: true, tip: 283 });
  await page.clock.runFor(1200);
  expect(await paint()).toEqual({ leaf: true, tip: 283 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const poses = new Set<number | null>();
  for (let i = 0; i < 32; i++) {
    await page.clock.runFor(125);
    poses.add((await paint()).tip);
  }
  expect([...poses].sort()).toEqual([282, 283]);
  expect(await page.evaluate((key) => localStorage.getItem(key), slot)).toBe(
    bytes,
  );
  await page.emulateMedia({ reducedMotion: "reduce" });
  await visit(892, { x: 17, y: 7 });
  await expect.poll(paint).toEqual({ leaf: true, tip: null });
  await visit(893);
  expect(await paint()).toEqual({ leaf: false, tip: null });
});
