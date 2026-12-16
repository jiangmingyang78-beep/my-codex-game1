import { expect, test } from "./browser-fixture";

const slot = "emberwood:forest-edge:v1";
test("Emberrim Painted Turtle stretches on a low-water log", async ({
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
  async function visit(minute: number, day = 3, player = { x: 7, y: 16 }) {
    await page.goto("/env.json");
    const bytes = await page.evaluate(
      ({ slot, minute, day, player }) => {
        const state = JSON.parse(localStorage.getItem(slot)!);
        Object.assign(state, { minute, day, player });
        const snapshot = JSON.stringify(state);
        localStorage.setItem(slot, snapshot);
        return snapshot;
      },
      { slot, minute, day, player },
    );
    await page.goto("/forest-edge.html");
    await expect(map).toBeVisible();
    return bytes;
  }
  const eyes = () =>
    map.evaluate((canvas: HTMLCanvasElement) => {
      const { data } = canvas.getContext("2d")!.getImageData(532, 98, 14, 9);
      const seen: number[] = [];
      for (let i = 0; i < data.length; i += 4)
        if (data[i] === 239 && data[i + 1] === 209 && data[i + 2] === 133)
          seen.push(532 + ((i / 4) % 14));
      return seen;
    });
  await visit(794);
  expect(await eyes()).toEqual([]);
  const save = await visit(795);
  await expect.poll(eyes).toEqual([539]);
  await page.clock.runFor(900);
  expect(await eyes()).toEqual([539]);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const poses = new Set<string>();
  for (let i = 0; i < 34; i++) {
    await page.clock.runFor(125);
    poses.add((await eyes()).join(","));
  }
  expect([...poses].sort()).toEqual(["539", "540,541"]);
  expect(await page.evaluate((key) => localStorage.getItem(key), slot)).toBe(
    save,
  );
  await page.emulateMedia({ reducedMotion: "reduce" });
  await visit(820, 7);
  expect(await eyes()).toEqual([]);
  await visit(820, 3, { x: 32, y: 5 });
  expect(await eyes()).toEqual([]);
  await visit(860);
  expect(await eyes()).toEqual([]);
});
