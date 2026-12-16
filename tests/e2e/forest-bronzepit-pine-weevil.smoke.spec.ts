import { expect, test } from "./browser-fixture";

const slot = "emberwood:forest-edge:v1";
test("Bronzepit Pine Weevil crawls on sunlit bark and rests in reduced motion", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.install();
  await page.goto("/forest-edge.html");
  const map = page.locator(".forest-map canvas");
  await expect(map).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await page.clock.runFor(1100);
  await expect(page.getByText("Progress saved on this device.")).toBeVisible();
  async function visit(minute: number, player = { x: 7, y: 16 }) {
    await page.goto("/env.json");
    const bytes = await page.evaluate(
      ({ slot, minute, player }) => {
        const state = JSON.parse(localStorage.getItem(slot)!);
        Object.assign(state, { minute, player });
        const bytes = JSON.stringify(state);
        localStorage.setItem(slot, bytes);
        return bytes;
      },
      { slot, minute, player },
    );
    await page.goto("/forest-edge.html");
    await expect(map).toBeVisible();
    return bytes;
  }
  const pits = () =>
    map.evaluate((canvas: HTMLCanvasElement) => {
      const data = canvas.getContext("2d")!.getImageData(384, 82, 17, 10).data;
      const pixels: number[] = [];
      for (let i = 0; i < data.length; i += 4)
        if (data[i] === 216 && data[i + 1] === 166 && data[i + 2] === 120)
          pixels.push(i / 4);
      return pixels;
    });
  await visit(669);
  expect(await pits()).toEqual([]);
  const bytes = await visit(670);
  await expect.poll(pits).toEqual([56, 75]);
  await page.clock.runFor(1000);
  expect(await pits()).toEqual([56, 75]);
  expect(await page.evaluate((key) => localStorage.getItem(key), slot)).toBe(
    bytes,
  );
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const poses = new Set<string>();
  for (let i = 0; i < 24; i++) {
    await page.clock.runFor(125);
    poses.add((await pits()).join());
  }
  expect([...poses].sort()).toEqual(["56,75", "57,76", "58,77", "59,78"]);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await visit(730, { x: 24, y: 7 });
  expect(await pits()).toEqual([]);
  await visit(745);
  expect(await pits()).toEqual([]);
});
