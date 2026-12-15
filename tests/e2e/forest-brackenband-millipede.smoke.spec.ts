import { expect, test } from "./browser-fixture";

const slot = "emberwood:forest-edge:v1";
test("Brackenband Millipede uncoils in the morning leaf litter", async ({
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
        const snapshot = JSON.stringify(state);
        localStorage.setItem(slot, snapshot);
        return snapshot;
      },
      { slot, minute, player },
    );
    await page.goto("/forest-edge.html");
    await expect(map).toBeVisible();
    return bytes;
  }
  const marks = () =>
    map.evaluate((canvas: HTMLCanvasElement) => {
      const { data } = canvas.getContext("2d")!.getImageData(179, 154, 13, 9);
      const xs: number[] = [];
      for (let i = 0; i < data.length; i += 4)
        if (data[i] === 221 && data[i + 1] === 174 && data[i + 2] === 130)
          xs.push(179 + ((i / 4) % 13));
      return xs;
    });
  await visit(514);
  expect(await marks()).toEqual([]);
  const save = await visit(515);
  await expect.poll(marks).toEqual([184]);
  await page.clock.runFor(750);
  expect(await marks()).toEqual([184]);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const xs = new Set<number>();
  for (let i = 0; i < 27; i++) {
    await page.clock.runFor(125);
    for (const x of await marks()) xs.add(x);
  }
  expect([...xs].sort()).toEqual([184, 188]);
  expect(await page.evaluate((key) => localStorage.getItem(key), slot)).toBe(
    save,
  );
  await page.emulateMedia({ reducedMotion: "reduce" });
  await visit(540, { x: 10, y: 10 });
  expect(await marks()).toEqual([]);
  await visit(565);
  expect(await marks()).toEqual([]);
});
