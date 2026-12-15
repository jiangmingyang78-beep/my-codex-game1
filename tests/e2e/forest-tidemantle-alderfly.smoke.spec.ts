import { expect, test } from "./browser-fixture";

test("Tidemantle Alderfly spreads its wings at low water and settles in reduced motion", async ({
  page,
}) => {
  const key = "emberwood:forest-edge:v1";
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.install();
  await page.goto("/forest-edge.html");
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByText("Progress saved on this device.")).toBeVisible();
  const map = page.locator(".forest-map canvas");
  const place = async (day: number, minute: number, x = 28) => {
    await page.evaluate(({ key, day, minute, x }) => {
      const state = JSON.parse(localStorage.getItem(key)!);
      Object.assign(state, { day, minute, player: { x, y: 20 }, night: null });
      localStorage.setItem(key, JSON.stringify(state));
    }, { key, day, minute, x });
    await page.reload();
    await expect(page.locator(".forest-clock")).toContainText(
      "Day " + day + " · " + String(Math.floor(minute / 60)).padStart(2, "0") +
        ":" + String(minute % 60).padStart(2, "0"),
    );
    await expect.poll(() => map.evaluate((canvas: HTMLCanvasElement) =>
      canvas.getContext("2d")!.getImageData(515, 319, 1, 1).data[3],
    )).toBe(255);
  };
  const wings = () => map.evaluate((canvas: HTMLCanvasElement) => {
    const { data } = canvas.getContext("2d")!.getImageData(514, 318, 12, 9);
    const tone: number[] = [];
    const tips: number[] = [];
    for (let i = 0; i < data.length; i += 4) {
      if (data[i] === 130 && data[i + 1] === 143 && data[i + 2] === 142)
        tone.push(i / 4);
      if (data[i] === 182 && data[i + 1] === 166 && data[i + 2] === 137)
        tips.push(i / 4);
    }
    return { tone, tips };
  });
  await place(3, 850);
  expect(await wings()).toEqual({ tone: [], tips: [] });
  await place(4, 849);
  expect(await wings()).toEqual({ tone: [], tips: [] });
  await place(4, 850);
  const tucked = await wings();
  expect(tucked.tone.length).toBeGreaterThan(0);
  expect(tucked.tips).toEqual([]);
  const checkpoint = await page.evaluate((key) => localStorage.getItem(key), key);
  await page.clock.runFor(2200);
  expect(await wings()).toEqual(tucked);

  await page.emulateMedia({ reducedMotion: "no-preference" });
  let opened = false;
  for (let i = 0; i < 14; i++) {
    await page.clock.runFor(300);
    if ((await wings()).tips.length === 2) opened = true;
  }
  expect(opened).toBe(true);
  expect(await page.evaluate((key) => localStorage.getItem(key), key)).toBe(checkpoint);

  await page.emulateMedia({ reducedMotion: "reduce" });
  await place(5, 900);
  expect(await wings()).toEqual(tucked);
  await place(5, 900, 30);
  expect(await wings()).toEqual({ tone: [], tips: [] });
  await place(5, 940);
  expect(await wings()).toEqual({ tone: [], tips: [] });
});
