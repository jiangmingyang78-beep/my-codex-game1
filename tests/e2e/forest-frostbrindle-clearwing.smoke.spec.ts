import { expect, test } from "./browser-fixture";

const slot = "emberwood:forest-edge:v1";
const url = "/forest-edge.html";

test("a clearwing hovers above flowers, stays still in reduced motion and avoids close players", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.install();
  await page.goto(url);
  const map = page.locator(".forest-map canvas");
  await expect(map).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await page.clock.runFor(1100);
  await expect(page.getByText("Progress saved on this device.")).toBeVisible();
  async function visit(minute: number, player = { x: 7, y: 16 }) {
    await page.goto("/env.json");
    const bytes = await page.evaluate(({ slot, minute, player }) => {
      const state = JSON.parse(localStorage.getItem(slot)!);
      Object.assign(state, { minute, player });
      const bytes = JSON.stringify(state);
      localStorage.setItem(slot, bytes);
      return bytes;
    }, { slot, minute, player });
    await page.goto(url);
    await expect(map).toBeVisible();
    return bytes;
  }

  const pixels = () => map.evaluate((canvas: HTMLCanvasElement) => {
    const { data } = canvas.getContext("2d")!.getImageData(401, 190, 14, 12);
    const wing: number[] = [];
    for (let i = 0; i < data.length; i += 4) {
      if (data[i] === 139 && data[i+1] === 158 && data[i+2] === 152)
        wing.push(i / 4);
    }
    return wing;
  });

  await visit(754);
  expect(await pixels()).toEqual([]);
  const bytes = await visit(755);
  await expect.poll(async () => (await pixels()).length).toBe(6);
  const pose = await pixels();
  await page.clock.runFor(900);
  expect(await pixels()).toEqual(pose);
  expect(await page.evaluate((key) => localStorage.getItem(key), slot)).toBe(bytes);

  await page.emulateMedia({ reducedMotion: "no-preference" });
  const poses = new Set<string>();
  for (let i = 0; i < 10; i++) {
    await page.clock.runFor(125);
    poses.add((await pixels()).join());
  }
  expect(poses.size).toBeGreaterThan(1);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await visit(800, { x: 25, y: 14 });
  expect(await pixels()).toEqual([]);
  await visit(827);
  expect(await pixels()).toEqual([]);
});
