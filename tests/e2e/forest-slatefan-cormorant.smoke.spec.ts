import { expect, test } from "./browser-fixture";

const slot = "emberwood:forest-edge:v1";

test("Slatefan Cormorant dries its wings above the east-bank rock", async ({
  page,
}) => {
  await page.clock.install();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/forest-edge.html");
  const map = page.locator(".forest-map canvas");
  await expect(map).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByText("Progress saved on this device.")).toBeVisible();

  async function visit(day: number, minute: number, player = { x: 7, y: 16 }) {
    await page.goto("/env.json");
    const bytes = await page.evaluate(
      ({ slot, day, minute, player }) => {
        const state = JSON.parse(localStorage.getItem(slot)!);
        const text = JSON.stringify({
          ...state,
          day,
          minute,
          player,
          night: null,
        });
        localStorage.setItem(slot, text);
        return text;
      },
      { slot, day, minute, player },
    );
    await page.goto("/forest-edge.html");
    await expect(map).toBeVisible();
    return bytes;
  }

  const pixels = () =>
    map.evaluate((canvas: HTMLCanvasElement) => {
      const ctx = canvas.getContext("2d")!;
      const rgb = (x: number, y: number) =>
        [...ctx.getImageData(x, y, 1, 1).data].slice(0, 3).join(",");
      return {
        rock: rgb(520, 225) === "137,144,132",
        bird: rgb(523, 215) === "188,141,88",
        wing: rgb(515, 218) === "96,116,124",
      };
    });
  const gone = { rock: true, bird: false, wing: false };
  await visit(4, 864);
  expect(await pixels()).toEqual(gone);
  const bytes = await visit(4, 865);
  await expect.poll(pixels).toEqual({ rock: true, bird: true, wing: false });
  await page.clock.runFor(1500);
  expect(await pixels()).toEqual({ rock: true, bird: true, wing: false });

  await page.emulateMedia({ reducedMotion: "no-preference" });
  const wingStates = new Set<boolean>();
  for (let i = 0; i < 50 && wingStates.size < 2; i++) {
    await page.clock.runFor(125);
    const record = await pixels();
    if (record.bird) wingStates.add(record.wing);
  }
  expect([...wingStates].sort()).toEqual([false, true]);
  expect(await page.evaluate((key) => localStorage.getItem(key), slot)).toBe(
    bytes,
  );

  await page.emulateMedia({ reducedMotion: "reduce" });
  await visit(4, 865, { x: 31, y: 14 });
  expect(await pixels()).toEqual(gone);
  await visit(5, 909);
  expect((await pixels()).bird).toBe(true);
  await visit(5, 910);
  expect(await pixels()).toEqual(gone);
  await visit(3, 865);
  expect(await pixels()).toEqual(gone);
});
