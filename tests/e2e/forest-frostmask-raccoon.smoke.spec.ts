import { expect, test } from "./browser-fixture";

const slot = "emberwood:forest-edge:v1";
test("Frostmask Raccoon noses the late-day bank and stays still in reduced motion", async ({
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
  const eyes = () =>
    map.evaluate((canvas: HTMLCanvasElement) => {
      const data = canvas.getContext("2d")!.getImageData(479, 303, 18, 12).data;
      const points: string[] = [];
      for (let i = 0; i < data.length; i += 4)
        if (data[i] === 221 && data[i + 1] === 176 && data[i + 2] === 112)
          points.push(
            [479 + ((i / 4) % 18), 303 + Math.floor(i / 72)].join(","),
          );
      return points;
    });
  await visit(999);
  expect(await eyes()).toEqual([]);
  const bytes = await visit(1000);
  await expect.poll(eyes).toEqual(["493,307"]);
  await page.clock.runFor(1000);
  expect(await eyes()).toEqual(["493,307"]);
  expect(await page.evaluate((key) => localStorage.getItem(key), slot)).toBe(
    bytes,
  );
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const poses = new Set<string>();
  for (let i = 0; i < 24; i++) {
    await page.clock.runFor(125);
    for (const eye of await eyes()) poses.add(eye);
  }
  expect([...poses].sort()).toEqual([
    "493,307",
    "493,308",
    "494,307",
    "494,308",
  ]);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await visit(1020, { x: 30, y: 16 });
  expect(await eyes()).toEqual([]);
  await visit(1055);
  expect(await eyes()).toEqual([]);
});
