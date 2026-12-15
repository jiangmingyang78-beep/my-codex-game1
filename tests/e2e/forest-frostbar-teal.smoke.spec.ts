import { expect, test } from "./browser-fixture";

test("Frostbar Teal dabbles at dawn in rising water and stays still in reduced motion", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.install();
  await page.goto("/forest-edge.html");
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByText("Progress saved on this device.")).toBeVisible();
  const slot = "emberwood:forest-edge:v1";
  const map = page.locator(".forest-map canvas");
  const place = async (day: number, minute: number, x = 29) => {
    await page.evaluate(({ day, minute, x, slot }) => {
      const state = JSON.parse(localStorage.getItem(slot)!);
      Object.assign(state, { day, minute, player: { x, y: 13 }, night: null });
      localStorage.setItem(slot, JSON.stringify(state));
    }, { day, minute, x, slot });
    await page.reload();
    const hour = String(Math.floor(minute / 60)).padStart(2, "0");
    const min = String(minute % 60).padStart(2, "0");
    await expect(page.locator(".forest-clock")).toContainText(hour + ":" + min);
    await expect.poll(() => map.evaluate((canvas: HTMLCanvasElement) =>
      canvas.getContext("2d")!.getImageData(543, 209, 1, 1).data[3],
    )).toBe(255);
  };
  const feathers = () =>
    map.evaluate((canvas: HTMLCanvasElement) => {
      const { data } = canvas.getContext("2d")!.getImageData(543, 209, 22, 12);
      const wing: number[] = [];
      for (let i = 0; i < data.length; i += 4)
        if (data[i] === 197 && data[i + 1] === 213 && data[i + 2] === 197) wing.push(i / 4);
      return wing;
    });

  await place(1, 439);
  expect(await feathers()).toEqual([]);
  await place(2, 440);
  const still = await feathers();
  expect(still).toHaveLength(4);
  const before = await page.evaluate((key) => localStorage.getItem(key), slot);
  await page.clock.runFor(1500);
  expect(await feathers()).toEqual(still);

  await page.emulateMedia({ reducedMotion: "no-preference" });
  const poses = new Set<string>();
  let dipped = false;
  for (let i = 0; i < 13; i++) {
    await page.clock.runFor(500);
    const wing = await feathers();
    if (wing.length === 2) dipped = true;
    expect([2, 4]).toContain(wing.length);
    poses.add(wing.join(","));
  }
  expect(poses.size).toBeGreaterThan(2);
  expect(dipped).toBe(true);
  expect(await page.evaluate((key) => localStorage.getItem(key), slot)).toBe(before);

  await page.emulateMedia({ reducedMotion: "reduce" });
  await place(2, 451, 31);
  expect(await feathers()).toEqual([]);
  await place(4, 451);
  expect(await feathers()).toEqual([]);
  await place(2, 475);
  expect(await feathers()).toEqual([]);
});
