import { expect, test } from "./browser-fixture";

const slot = "emberwood:forest-edge:v1";

test("Emberbib Stickleback guards a fixed reed nest and fans on rising water", async ({
  page,
}) => {
  await page.clock.install();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/forest-edge.html");
  const map = page.locator(".forest-map canvas");
  await expect(map).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByText("Progress saved on this device.")).toBeVisible();

  async function visit(day: number, minute: number, player = { x: 7, y: 16 }) {
    await page.goto("/env.json");
    const bytes = await page.evaluate(
      ({ slot, day, minute, player }) => {
        const state = JSON.parse(localStorage.getItem(slot) ?? "{}");
        const text = JSON.stringify({
          ...state,
          day,
          minute,
          player,
          night: null,
        });
        localStorage.setItem(slot, text);
        return text;
      },
      { slot, day, minute, player },
    );
    await page.goto("/forest-edge.html");
    await expect(map).toBeVisible();
    return bytes;
  }
  const sample = () =>
    map.evaluate((node: HTMLCanvasElement) => {
      const g = node.getContext("2d")!;
      const same = (x: number, y: number, r: number, g1: number, b: number) => {
        const p = g.getImageData(x, y, 1, 1).data;
        return p[0] === r && p[1] === g1 && p[2] === b;
      };
      return {
        nest: same(542, 282, 147, 126, 83),
        belly: same(535, 279, 180, 103, 88),
        fin: same(534, 281, 143, 165, 133)
          ? 534
          : same(533, 281, 143, 165, 133)
            ? 533
            : null,
      };
    });
  await visit(1, 899);
  expect(await sample()).toEqual({ nest: false, belly: false, fin: null });
  const bytes = await visit(1, 900);
  await expect.poll(sample).toEqual({ nest: true, belly: true, fin: 534 });
  await page.clock.runFor(1500);
  expect(await sample()).toEqual({ nest: true, belly: true, fin: 534 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const fins = new Set<number | null>();
  for (let i = 0; i < 24; i++) {
    await page.clock.runFor(125);
    const pose = await sample();
    expect(pose).toMatchObject({ nest: true, belly: true });
    fins.add(pose.fin);
  }
  expect([...fins].sort()).toEqual([533, 534]);
  expect(await page.evaluate((key) => localStorage.getItem(key), slot)).toBe(
    bytes,
  );
  await visit(2, 919, { x: 31, y: 17 });
  await expect.poll(sample).toEqual({ nest: true, belly: false, fin: null });
  await visit(2, 950);
  expect(await sample()).toEqual({ nest: false, belly: false, fin: null });
  await visit(3, 919);
  expect(await sample()).toEqual({ nest: false, belly: false, fin: null });
});
