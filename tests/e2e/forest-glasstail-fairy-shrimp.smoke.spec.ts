import { expect, test } from "./browser-fixture";

test("Glasstail Fairy Shrimp swims upside down only over the flooded shoal", async ({
  page,
}) => {
  const key = "emberwood:forest-edge:v1";
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.install();
  await page.goto("/forest-edge.html");
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByText("Progress saved on this device.")).toBeVisible();
  async function show(day: number, minute: number, close = false) {
    await page.goto("/env.json");
    const checkpoint = await page.evaluate(({ key, day, minute, close }) => {
      const state = JSON.parse(localStorage.getItem(key)!);
      Object.assign(state, {
        day,
        minute,
        night: null,
        player: { x: close ? 32 : 30, y: 5 },
      });
      const json = JSON.stringify(state);
      localStorage.setItem(key, json);
      return json;
    }, { key, day, minute, close });
    await page.goto("/forest-edge.html");
    await expect(page.locator(".forest-map canvas")).toBeVisible();
    return checkpoint;
  }
  function pixels() {
    return page.locator(".forest-map canvas").evaluate((canvas: HTMLCanvasElement) => {
      const { data } = canvas.getContext("2d")!.getImageData(545, 84, 12, 8);
      const feelers: number[] = [];
      const underside: number[] = [];
      for (let i = 0; i < data.length; i += 4) {
        if (data[i] === 197 && data[i + 1] === 186 && data[i + 2] === 151)
          feelers.push(i / 4);
        if (data[i] === 113 && data[i + 1] === 176 && data[i + 2] === 163)
          underside.push(i / 4);
      }
      return { feelers, underside };
    });
  }
  const absent = { feelers: [], underside: [] };
  await show(2, 849);
  expect(await pixels()).toEqual(absent);
  const checkpoint = await show(2, 850);
  const still = await pixels();
  expect(still.feelers.length).toBeGreaterThan(2);
  expect(still.underside.length).toBeGreaterThan(2);
  expect(Math.max(...still.feelers)).toBeLessThan(Math.max(...still.underside));
  await page.clock.runFor(1200);
  expect(await pixels()).toEqual(still);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const changes = new Set<string>();
  for (let i = 0; i < 12; i++) {
    await page.clock.runFor(130);
    changes.add(JSON.stringify(await pixels()));
  }
  expect(changes.size).toBe(3);
  expect(await page.evaluate((key) => localStorage.getItem(key), key)).toBe(checkpoint);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(pixels).toEqual(still);
  await show(3, 850);
  expect(await pixels()).toEqual(absent);
  await show(2, 850, true);
  expect(await pixels()).toEqual(absent);
  await show(2, 930);
  expect(await pixels()).toEqual(absent);
});