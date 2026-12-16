import { expect, test } from "./browser-fixture";

const key = "emberwood:forest-edge:v1";
const url = "/forest-edge.html";

test("a tarnstripe snake suns by the rock, watches, and slips out of view", async ({
  page,
}, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.install();
  await page.goto(url);
  const map = page.locator(".forest-map canvas");
  await expect(map).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await page.clock.runFor(1100);
  await expect(page.getByText("Progress saved on this device.")).toBeVisible();

  const visit = async (minute: number, player = { x: 7, y: 16 }) => {
    await page.goto("/env.json");
    const bytes = await page.evaluate(
      ({ key, minute, player }) => {
        const saved = localStorage.getItem(key);
        if (!saved) throw new Error("Missing temporary Forest Edge save");
        const state = JSON.parse(saved);
        Object.assign(state, { minute, player });
        const bytes = JSON.stringify(state);
        localStorage.setItem(key, bytes);
        return bytes;
      },
      { key, minute, player },
    );
    await page.goto(url);
    await expect(map).toBeVisible();
    return bytes;
  };
  const samples = () =>
    map.evaluate((canvas: HTMLCanvasElement) => {
      const left = 510;
      const top = 235;
      const width = 20;
      const data = canvas
        .getContext("2d")!
        .getImageData(left, top, width, 8).data;
      const eyes: number[][] = [];
      let tongue = 0;
      for (let i = 0; i < data.length; i += 4) {
        if (data[i] === 225 && data[i + 1] === 181 && data[i + 2] === 105)
          eyes.push([
            left + ((i / 4) % width),
            top + Math.floor(i / 4 / width),
          ]);
        if (data[i] === 176 && data[i + 1] === 133 && data[i + 2] === 115)
          tongue++;
      }
      return { eyes, tongue };
    });

  await visit(759);
  expect((await samples()).eyes).toEqual([]);
  const bytes = await visit(760);
  const rest = { eyes: [[526, 238]], tongue: 0 };
  await expect.poll(samples).toEqual(rest);
  await page.clock.runFor(900);
  expect(await samples()).toEqual(rest);
  await map.screenshot({
    path: info.outputPath("tarnstripe-garter-snake.png"),
  });

  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 500));
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const seen = new Set<number>();
  for (let i = 0; i < 26; i++) {
    await page.clock.runFor(125);
    const { eyes, tongue } = await samples();
    expect(eyes).toEqual(rest.eyes);
    seen.add(tongue);
  }
  expect([...seen].sort()).toEqual([0, 3]);
  expect(await page.evaluate((id) => localStorage.getItem(id), key)).toBe(
    bytes,
  );

  await page.emulateMedia({ reducedMotion: "reduce" });
  await visit(854, { x: 29, y: 14 });
  await expect.poll(samples).toEqual({ eyes: [[514, 236]], tongue: 0 });
  await visit(854, { x: 30, y: 14 });
  expect((await samples()).eyes).toEqual([]);
  await visit(855);
  expect((await samples()).eyes).toEqual([]);
});
