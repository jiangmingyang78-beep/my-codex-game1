import { expect, test } from "./browser-fixture";

const slot = "emberwood:forest-edge:v1";
const url = "/forest-edge.html";

test("a late-day mayfly molts once and leaves a husk at the north shore", async ({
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

  const visit = async (minute: number, day = 1, x = 7, y = 16) => {
    await page.goto("/env.json");
    const before = await page.evaluate(
      ({ slot, minute, day, x, y }) => {
        const state = JSON.parse(localStorage.getItem(slot)!);
        Object.assign(state, { minute, day, night: null, player: { x, y } });
        const bytes = JSON.stringify(state);
        localStorage.setItem(slot, bytes);
        return bytes;
      },
      { slot, minute, day, x, y },
    );
    await page.goto(url);
    await expect(map).toBeVisible();
    return before;
  };
  const samples = () =>
    map.evaluate((canvas: HTMLCanvasElement) => {
      const ctx = canvas.getContext("2d")!;
      const rgb = (x: number, y: number) =>
        Array.from(ctx.getImageData(x, y, 1, 1).data.subarray(0, 3));
      const { data } = ctx.getImageData(520, 73, 9, 13);
      const eyes: number[][] = [];
      for (let i = 0; i < data.length; i += 4) {
        if (data[i] === 229 && data[i + 1] === 186 && data[i + 2] === 116)
          eyes.push([520 + ((i / 4) % 9), 73 + Math.floor(i / 4 / 9)]);
      }
      return { eyes, wing: rgb(521, 80), husk: rgb(519, 90) };
    });

  await visit(1024);
  expect((await samples()).eyes).toEqual([]);
  await visit(1025);
  await expect.poll(samples).toMatchObject({
    eyes: [[522, 84]],
    wing: [129, 149, 148],
  });
  expect((await samples()).husk).not.toEqual([168, 128, 84]);

  await visit(1045);
  await expect.poll(samples).toMatchObject({
    eyes: [[522, 84]],
    wing: [195, 214, 204],
    husk: [168, 128, 84],
  });
  await map.screenshot({ path: info.outputPath("palesail-mayfly-molt.png") });

  const bytes = await visit(1065, 2);
  const still = { eyes: [[522, 79]], husk: [168, 128, 84] };
  await expect.poll(samples).toMatchObject(still);
  await page.clock.runFor(1000);
  expect(await samples()).toMatchObject(still);
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 500));
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const flight = [];
  for (let i = 0; i < 9; i++) {
    await page.clock.runFor(125);
    const sample = await samples();
    expect(sample.husk).toEqual([168, 128, 84]);
    expect(sample.eyes).toHaveLength(1);
    flight.push(sample.eyes[0]);
  }
  expect(flight).toContainEqual([526, 75]);
  expect(flight).toContainEqual([522, 79]);
  expect(await page.evaluate((key) => localStorage.getItem(key), slot)).toBe(
    bytes,
  );

  await page.emulateMedia({ reducedMotion: "reduce" });
  await visit(1075);
  expect((await samples()).eyes).toEqual([]);
  await visit(1045, 3);
  expect((await samples()).eyes).toEqual([]);
  await visit(1045, 1, 31, 6);
  expect((await samples()).eyes).toEqual([]);
});
