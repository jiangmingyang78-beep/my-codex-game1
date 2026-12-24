import { expect, test } from "./browser-fixture";
import { freezeBeforeLoad } from "./fixture-clock";

test("Copperloop Inchworm arches along a pine twig without changing the expedition save", async ({
  page,
}) => {
  const key = "emberwood:forest-edge:v1";
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/forest-edge.html");
  await expect(page.getByRole("region", { name: "Expedition map" })).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByText("Progress saved on this device.")).toBeVisible();
  await freezeBeforeLoad(page);
  const map = page.locator(".forest-map canvas");
  const place = async (minute: number, x: number, y = 13) => {
    // Let the previous map flush its save before seeding the next scene.
    if (new URL(page.url()).pathname !== "/env.json") await page.goto("/env.json");
    await page.evaluate(({ key, minute, x, y }) => {
      const state = JSON.parse(localStorage.getItem(key)!);
      Object.assign(state, { minute, player: { x, y }, night: null });
      localStorage.setItem(key, JSON.stringify(state));
    }, { key, minute, x, y });
    await page.goto("/forest-edge.html");
    await expect(page.locator(".forest-clock")).toContainText(
      String(Math.floor(minute / 60)).padStart(2, "0") +
        ":" + String(minute % 60).padStart(2, "0"),
    );
    await expect.poll(() => map.evaluate((entry: HTMLCanvasElement) =>
      entry.getContext("2d")!.getImageData(170, 206, 1, 1).data[3],
    )).toBe(255);
  };
  const loop = () => map.evaluate((entry: HTMLCanvasElement) => {
    const { data } = entry.getContext("2d")!.getImageData(169, 206, 10, 5);
    const highlights: number[] = [];
    for (let i = 0; i < data.length; i += 4) {
      if (data[i] === 217 && data[i + 1] === 161 && data[i + 2] === 109)
        highlights.push(i / 4);
    }
    return highlights;
  });
  await place(749, 7);
  expect(await loop()).toEqual([]);
  await place(750, 7);
  const arch = await loop();
  expect(arch.filter((pixel) => pixel < 10)).toEqual([3, 4]);
  const save = await page.evaluate((key) => localStorage.getItem(key), key);
  await page.clock.runFor(1600);
  expect(await loop()).toEqual(arch);

  // The map restarts requestAnimationFrame from the media change handler.
  // The virtual clock is already paused by freezeBeforeLoad.
  await expect(map).toBeInViewport();
  const motion = await page.evaluateHandle(() => {
    const query = matchMedia("(prefers-reduced-motion: reduce)");
    return {
      changed: new Promise<boolean>((resolve) => {
        query.addEventListener("change", (event) => resolve(event.matches), { once: true });
      }),
    };
  });
  try {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    expect(await motion.evaluate(({ changed }) => changed)).toBe(false);
  } finally {
    await motion.dispose();
  }
  const poses = new Set<string>();
  // The map paints every 125 ms. Sample inside each 400 ms pose as well
  // as at its boundary, keeping the same two full cycles.
  for (let i = 0; i < 16; i++) {
    await page.clock.runFor(200);
    const visible = await loop();
    expect(visible.length).toBeGreaterThan(0);
    poses.add(visible.join(","));
  }
  expect(poses.size).toBeGreaterThanOrEqual(3);
  expect(await page.evaluate((key) => localStorage.getItem(key), key)).toBe(save);

  await page.emulateMedia({ reducedMotion: "reduce" });
  await place(800, 9);
  expect(await loop()).toEqual([]);
  await place(870, 7);
  expect(await loop()).toEqual([]);
});
