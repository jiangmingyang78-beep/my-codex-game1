import { expect, test } from "./browser-fixture";

test("Cinderback Fox Sparrow double-scratches the litter without changing the save", async ({ page }) => {
  const key = "emberwood:forest-edge:v1";
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.install();
  await page.goto("/forest-edge.html");
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByText("Progress saved on this device.")).toBeVisible();
  const map = page.locator(".forest-map canvas");
  const visit = async (minute: number, x = 8, y = 11) => {
    await page.goto("/env.json");
    await page.evaluate(({ key, minute, x, y }) => {
      const state = JSON.parse(localStorage.getItem(key) ?? "null");
      Object.assign(state, { minute, night: null, player: { x, y } });
      localStorage.setItem(key, JSON.stringify(state));
    }, { key, minute, x, y });
    await page.goto("/forest-edge.html");
    await expect.poll(() => map.evaluate((canvas: HTMLCanvasElement) =>
      canvas.getContext("2d")!.getImageData(94, 146, 1, 1).data[3],
    )).toBe(255);
  };
  const scan = () => map.evaluate((canvas: HTMLCanvasElement) => {
    const { data } = canvas.getContext("2d")!.getImageData(93, 144, 22, 15);
    const russet: number[] = [];
    let debris = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i] === 202 && data[i + 1] === 124 && data[i + 2] === 84)
        russet.push(i / 4);
      if (data[i] === 198 && data[i + 1] === 140 && data[i + 2] === 83)
        debris++;
    }
    return { russet, debris };
  });
  await visit(899);
  expect((await scan()).russet).toEqual([]);
  await visit(900);
  const rest = await scan();
  expect(rest.russet.length).toBeGreaterThan(2);
  expect(rest.debris).toBe(0);
  await page.clock.runFor(1000);
  expect(await scan()).toEqual(rest);
  const save = () => page.evaluate((key) => localStorage.getItem(key), key);
  const before = await save();
  await page.emulateMedia({ reducedMotion: "no-preference" });
  let hopped = false;
  let scratched = false;
  for (let i = 0; i < 24; i++) {
    await page.clock.runFor(200);
    const current = await scan();
    if (current.russet.length > 0 && current.russet[0] < rest.russet[0]) hopped = true;
    if (current.russet.length > 0 && current.debris === 2) scratched = true;
  }
  expect(hopped).toBe(true);
  expect(scratched).toBe(true);
  expect(await save()).toBe(before);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(scan).toEqual(rest);
  await visit(915, 6, 10);
  expect((await scan()).russet).toEqual([]);
  await visit(980);
  expect((await scan()).russet).toEqual([]);
});
