import { expect, test } from "./browser-fixture";

test("Rimewhisk Marmot basks by South Ridge without changing the expedition", async ({
  page,
}) => {
  const key = "emberwood:forest-edge:v1";
  const map = page.locator(".forest-map canvas");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.install();
  await page.goto("/forest-edge.html");
  await expect(map).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await page.clock.runFor(1100);
  await expect(page.getByText("Progress saved on this device.")).toBeVisible();

  async function show(minute: number, near = false) {
    await page.goto("/env.json");
    const saved = await page.evaluate(
      ({ key, minute, near }) => {
        const raw = localStorage.getItem(key);
        if (!raw) throw new Error("Expected disposable expedition");
        const state = JSON.parse(raw);
        Object.assign(state, {
          day: 2,
          minute,
          night: null,
          player: { x: near ? 27 : 24, y: 18 },
        });
        const next = JSON.stringify(state);
        localStorage.setItem(key, next);
        return next;
      },
      { key, minute, near },
    );
    await page.goto("/forest-edge.html");
    await expect(map).toBeVisible();
    return saved;
  }

  const paleCheek = () =>
    map.evaluate((canvas: HTMLCanvasElement) => {
      const width = 13;
      const { data } = canvas
        .getContext("2d")!
        .getImageData(450, 290, width, 9);
      const marks: number[] = [];
      for (let i = 0; i < data.length; i += 4) {
        if (data[i] === 226 && data[i + 1] === 191 && data[i + 2] === 155)
          marks.push(i / 4);
      }
      return marks;
    });

  await show(729);
  expect(await paleCheek()).toEqual([]);
  const saved = await show(730);
  const low = await paleCheek();
  expect(low).toHaveLength(4);
  await page.clock.runFor(1750);
  expect(await paleCheek()).toEqual(low);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const poses = new Set<string>();
  for (let i = 0; i < 32; i++) {
    await page.clock.runFor(125);
    const spots = await paleCheek();
    expect(spots).toHaveLength(4);
    poses.add(JSON.stringify(spots));
  }
  expect(poses.size).toBe(2);
  expect(await page.evaluate((id) => localStorage.getItem(id), key)).toBe(
    saved,
  );

  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(paleCheek).toEqual(low);
  await show(809);
  expect(await paleCheek()).toEqual(low);
  await show(809, true);
  expect(await paleCheek()).toEqual([]);
  await show(810);
  expect(await paleCheek()).toEqual([]);
});
