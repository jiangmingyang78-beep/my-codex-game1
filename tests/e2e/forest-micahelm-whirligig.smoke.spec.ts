import { expect, test } from "./browser-fixture";

test("Micahelm Whirligigs circle an open Forest Edge pool without entering the save", async ({
  page,
}, info) => {
  const key = "emberwood:forest-edge:v1";
  const map = page.locator(".forest-map canvas");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.install();
  await page.goto("/forest-edge.html");
  await expect(map).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await page.clock.runFor(1100);
  await expect(page.getByText("Progress saved on this device.")).toBeVisible();

  async function show(minute: number, day = 2, near = false) {
    await page.goto("/env.json");
    const saved = await page.evaluate(
      ({ key, minute, day, near }) => {
        const raw = localStorage.getItem(key);
        if (!raw) throw new Error("Expected a disposable expedition");
        const state = JSON.parse(raw);
        Object.assign(state, {
          day,
          minute,
          night: null,
          player: { x: near ? 32 : 28, y: 16 },
        });
        const next = JSON.stringify(state);
        localStorage.setItem(key, next);
        return next;
      },
      { key, minute, day, near },
    );
    await page.goto("/forest-edge.html");
    await expect(map).toBeVisible();
    return saved;
  }

  const appearance = () =>
    map.evaluate((canvas: HTMLCanvasElement) => {
      const width = 30;
      const { data } = canvas
        .getContext("2d")!
        .getImageData(537, 253, width, 22);
      const heads: string[] = [];
      let wake = 0;
      for (let i = 0; i < data.length; i += 4) {
        const x = 537 + ((i / 4) % width);
        const y = 253 + Math.floor(i / 4 / width);
        if (data[i] === 178 && data[i + 1] === 182 && data[i + 2] === 161)
          heads.push(`${x},${y}`);
        if (data[i] === 99 && data[i + 1] === 152 && data[i + 2] === 142)
          wake++;
      }
      return { heads, wake };
    });

  await show(854);
  expect((await appearance()).heads).toEqual([]);
  const saved = await show(855);
  const still = { heads: ["545,259", "559,263"], wake: 0 };
  await expect.poll(appearance).toEqual(still);
  await page.clock.runFor(1000);
  expect(await appearance()).toEqual(still);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const positions = new Set<string>();
  let hasWake = false;
  for (let i = 0; i < 17; i++) {
    await page.clock.runFor(125);
    const { heads, wake } = await appearance();
    expect(heads).toHaveLength(2);
    positions.add(heads.join(";"));
    hasWake ||= wake > 0;
  }
  expect(positions.size).toBe(8);
  expect(hasWake).toBe(true);
  expect(await page.evaluate((id) => localStorage.getItem(id), key)).toBe(
    saved,
  );
  await map.screenshot({ path: info.outputPath("micahelm-whirligigs.png") });

  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(appearance).toEqual(still);
  await show(904);
  await expect.poll(appearance).toEqual(still);
  await show(904, 2, true);
  expect((await appearance()).heads).toEqual([]);
  await show(904, 3);
  expect((await appearance()).heads).toEqual([]);
  await show(905);
  expect((await appearance()).heads).toEqual([]);
});
