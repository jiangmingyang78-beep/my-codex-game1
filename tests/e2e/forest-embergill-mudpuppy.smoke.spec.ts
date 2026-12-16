import { expect, test } from "./browser-fixture";

const slot = "emberwood:forest-edge:v1";

test("Embergill Mudpuppy breathes near a submerged rock in the high-water cavern", async ({
  page,
}) => {
  await page.clock.install();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/forest-edge.html");
  const canvas = page.locator(".forest-map canvas");
  await expect(canvas).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByText("Progress saved on this device.")).toBeVisible();

  async function enter(high: boolean) {
    await page.goto("/env.json");
    await page.evaluate(
      ({ slot, high }) => {
        const state = JSON.parse(localStorage.getItem(slot)!);
        state.day = high ? 7 : 4;
        state.minute = 420;
        state.player = high ? { x: 26, y: 13 } : { x: 30, y: 20 };
        state.night = null;
        Object.assign(state.water.chamber, {
          visit: null,
          known: true,
          rope: high,
        });
        localStorage.setItem(slot, JSON.stringify(state));
      },
      { slot, high },
    );
    await page.goto("/forest-edge.html");
    await expect(canvas).toBeVisible();
    await page.keyboard.press("e");
    await expect(
      page.getByText(
        high
          ? "Underriver Cavern · High shelf"
          : "Underriver Cavern · Mud floor",
      ),
    ).toBeVisible();
  }

  const paint = () =>
    canvas.evaluate((el: HTMLCanvasElement) => {
      const ctx = el.getContext("2d")!;
      const same = (x: number, y: number, r: number, g: number, b: number) => {
        const p = ctx.getImageData(x, y, 1, 1).data;
        return p[0] === r && p[1] === g && p[2] === b && p[3] === 255;
      };
      return {
        rock: same(385, 187, 81, 98, 86),
        gill: same(391, 180, 191, 131, 121)
          ? 391
          : same(390, 180, 191, 131, 121)
            ? 390
            : null,
      };
    });
  await enter(false);
  expect(await paint()).toEqual({ rock: false, gill: null });
  await enter(true);
  await expect.poll(paint).toEqual({ rock: true, gill: 391 });
  await page.clock.runFor(1800);
  expect(await paint()).toEqual({ rock: true, gill: 391 });
  const save = () => page.evaluate((key) => localStorage.getItem(key), slot);
  const before = await save();
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const poses = new Set<number | null>();
  for (let i = 0; i < 40; i++) {
    await page.clock.runFor(125);
    const draw = await paint();
    expect(draw.rock).toBe(true);
    poses.add(draw.gill);
  }
  expect([...poses].sort()).toEqual([390, 391]);
  expect(await save()).toBe(before);

  await page.goto("/env.json");
  await page.evaluate((key) => {
    const state = JSON.parse(localStorage.getItem(key)!);
    state.water.chamber.visit.at = { x: 24, y: 9 };
    localStorage.setItem(key, JSON.stringify(state));
  }, slot);
  await page.goto("/forest-edge.html");
  await expect(page.getByText("Underriver Cavern · High shelf")).toBeVisible();
  await expect.poll(paint).toEqual({ rock: true, gill: null });
});
