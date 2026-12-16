import { expect, test } from "./browser-fixture";

test("Three Russet-Tip Pine Sawflies signal together on a standing pine", async ({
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

  const visit = async (minute: number, x = 7, y = 16, cut = false) => {
    await page.goto("/env.json");
    const before = await page.evaluate(
      ({ key, minute, x, y, cut }) => {
        const raw = localStorage.getItem(key);
        if (!raw) throw new Error("Expected a disposable Forest Edge save");
        const state = JSON.parse(raw);
        Object.assign(state, { day: 2, minute, player: { x, y }, night: null });
        state.cuts[0] = cut ? 1 : 0;
        const saved = JSON.stringify(state);
        localStorage.setItem(key, saved);
        return saved;
      },
      { key, minute, x, y, cut },
    );
    await page.goto("/forest-edge.html");
    await expect(map).toBeVisible();
    return before;
  };

  const heads = () =>
    map.evaluate((canvas: HTMLCanvasElement) => {
      const width = 15;
      const { data } = canvas
        .getContext("2d")!
        .getImageData(225, 146, width, 4);
      const pixels: string[] = [];
      for (let i = 0; i < data.length; i += 4) {
        if (data[i] !== 196 || data[i + 1] !== 137 || data[i + 2] !== 89)
          continue;
        const x = 225 + ((i / 4) % width);
        const y = 146 + Math.floor(i / 4 / width);
        pixels.push(`${x},${y}`);
      }
      return pixels.sort();
    });

  await visit(549);
  expect(await heads()).toEqual([]);
  const before = await visit(550);
  const still = ["229,147", "234,148", "239,147"];
  await expect.poll(heads).toEqual(still);
  await page.clock.runFor(1100);
  expect(await heads()).toEqual(still);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const feeding = new Set<string>();
  for (let i = 0; i < 7; i++) {
    await page.clock.runFor(250);
    const pixels = await heads();
    expect(pixels).toHaveLength(3);
    feeding.add(pixels.join(";"));
  }
  expect(feeding.size).toBeGreaterThanOrEqual(3);
  expect(await page.evaluate((id) => localStorage.getItem(id), key)).toBe(
    before,
  );

  const near = await visit(595, 16, 10);
  const raised = ["229,146", "234,147", "239,146"];
  await page.clock.runFor(375);
  await expect.poll(heads).toEqual(raised);
  await page.clock.runFor(750);
  expect(await heads()).toEqual(raised);
  expect(await page.evaluate((id) => localStorage.getItem(id), key)).toBe(near);
  await map.screenshot({ path: info.outputPath("russet-tip-sawflies.png") });

  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(heads).toEqual(still);
  await visit(624);
  await expect.poll(heads).toEqual(still);
  await visit(624, 7, 16, true);
  expect(await heads()).toEqual([]);
  await visit(625);
  expect(await heads()).toEqual([]);
});
