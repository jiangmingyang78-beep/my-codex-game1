import { expect, test } from "./browser-fixture";

const slot = "emberwood:forest-edge:v1";
test("The Slatebelt Kingfisher watches the North shore only when the channel returns", async ({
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

  async function visit(minute: number, day = 7, player = { x: 7, y: 16 }) {
    await page.goto("/env.json");
    const bytes = await page.evaluate(
      ({ slot, minute, player, day }) => {
        const state = JSON.parse(localStorage.getItem(slot)!);
        Object.assign(state, { minute, player, day });
        const bytes = JSON.stringify(state);
        localStorage.setItem(slot, bytes);
        return bytes;
      },
      { slot, minute, player, day },
    );
    await page.goto("/forest-edge.html");
    await expect(map).toBeVisible();
    return bytes;
  }
  const eyes = () =>
    map.evaluate((surface: HTMLCanvasElement) => {
      const data = surface.getContext("2d")!.getImageData(505, 35, 15, 10).data;
      const seen: string[] = [];
      for (let i = 0; i < data.length; i += 4)
        if (data[i] === 244 && data[i + 1] === 217 && data[i + 2] === 154)
          seen.push(`${505 + ((i / 4) % 15)},${35 + Math.floor(i / 60)}`);
      return seen;
    });
  await visit(699);
  expect(await eyes()).toEqual([]);
  const bytes = await visit(700);
  await expect.poll(eyes).toEqual(["512,38"]);
  await page.clock.runFor(750);
  expect(await eyes()).toEqual(["512,38"]);
  expect(await page.evaluate((key) => localStorage.getItem(key), slot)).toBe(
    bytes,
  );
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const poses = new Set<string>();
  for (let i = 0; i < 26; i++) {
    await page.clock.runFor(125);
    for (const pose of await eyes()) poses.add(pose);
  }
  expect([...poses].sort()).toEqual(["512,38", "513,39"]);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await visit(720, 7, { x: 29, y: 4 });
  expect(await eyes()).toEqual([]);
  await visit(720, 4);
  expect(await eyes()).toEqual([]);
  await visit(778);
  expect(await eyes()).toEqual([]);
});
