import { expect, test } from "./browser-fixture";

test("Siltshield Water Penny hugs a riffle stone without changing expedition state", async ({
  page,
}) => {
  const key = "emberwood:forest-edge:v1";
  const map = page.locator(".forest-map canvas");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.install();
  await page.goto("/forest-edge.html");
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByText("Progress saved on this device.")).toBeVisible();

  async function show(minute: number, nearby = false) {
    await page.goto("/env.json");
    const bytes = await page.evaluate(
      ({ key, minute, nearby }) => {
        const saved = localStorage.getItem(key);
        if (!saved) throw new Error("Expected disposable expedition");
        const state = JSON.parse(saved);
        Object.assign(state, {
          day: 2,
          minute,
          night: null,
          player: { x: nearby ? 32 : 30, y: 10 },
        });
        const next = JSON.stringify(state);
        localStorage.setItem(key, next);
        return next;
      },
      { key, minute, nearby },
    );
    await page.goto("/forest-edge.html");
    await expect(map).toBeVisible();
    return bytes;
  }

  const markings = () =>
    map.evaluate((canvas: HTMLCanvasElement) => {
      const { data } = canvas.getContext("2d")!.getImageData(546, 162, 13, 12);
      const indices: number[] = [];
      for (let i = 0; i < data.length; i += 4) {
        if (data[i] === 189 && data[i + 1] === 166 && data[i + 2] === 120)
          indices.push(i / 4);
      }
      return indices;
    });

  await show(559);
  expect(await markings()).toEqual([]);
  const checkpoint = await show(560);
  const still = await markings();
  expect(still).toHaveLength(2);
  await page.clock.runFor(1200);
  expect(await markings()).toEqual(still);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const shellHeights = new Set<number>();
  for (let i = 0; i < 12; i++) {
    await page.clock.runFor(260);
    const pose = await markings();
    expect(pose).toHaveLength(2);
    shellHeights.add(Math.floor(pose[0] / 13));
  }
  expect([...shellHeights].sort()).toEqual([4, 5, 6]);
  expect(await page.evaluate((id) => localStorage.getItem(id), key)).toBe(checkpoint);

  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(markings).toEqual(still);
  await show(639, true);
  expect(await markings()).toEqual([]);
  await show(639);
  expect(await markings()).toEqual(still);
  await show(640);
  expect(await markings()).toEqual([]);
});