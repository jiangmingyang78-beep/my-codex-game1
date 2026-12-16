import { expect, test } from "./browser-fixture";

test("Slategorge Harlequin paddles in the late-afternoon river without touching saves", async ({
  page,
}) => {
  const key = "emberwood:forest-edge:v1";
  const map = page.locator(".forest-map canvas");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.install();
  await page.goto("/forest-edge.html");
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByText("Progress saved on this device.")).toBeVisible();

  async function show(minute: number, nearby = false) {
    await page.goto("/env.json");
    const bytes = await page.evaluate(
      ({ key, minute, nearby }) => {
        const raw = localStorage.getItem(key);
        if (!raw) throw new Error("Expected disposable expedition");
        const state = JSON.parse(raw);
        Object.assign(state, {
          day: 2,
          minute,
          night: null,
          player: { x: nearby ? 32 : 30, y: 8 },
        });
        const next = JSON.stringify(state);
        localStorage.setItem(key, next);
        return next;
      },
      { key, minute, nearby },
    );
    await page.goto("/forest-edge.html");
    await expect(map).toBeVisible();
    return bytes;
  }

  const face = () =>
    map.evaluate((canvas: HTMLCanvasElement) => {
      const width = 26;
      const { data } = canvas.getContext("2d")!.getImageData(556, 122, width, 20);
      let left = width;
      let dots = 0;
      for (let i = 0; i < data.length; i += 4) {
        if (data[i] === 214 && data[i + 1] === 211 && data[i + 2] === 186) {
          left = Math.min(left, (i / 4) % width);
          dots++;
        }
      }
      return dots ? { left, dots } : null;
    });

  await show(979);
  expect(await face()).toBeNull();
  const checkpoint = await show(980);
  const neutral = await face();
  expect(neutral?.dots).toBeGreaterThan(4);
  await page.clock.runFor(1200);
  expect(await face()).toEqual(neutral);

  await page.emulateMedia({ reducedMotion: "no-preference" });
  const positions = new Set<number>();
  for (let i = 0; i < 14; i++) {
    await page.clock.runFor(150);
    const frame = await face();
    expect(frame?.dots).toBe(neutral?.dots);
    if (frame) positions.add(frame.left);
  }
  expect(positions.size).toBe(4);
  expect(Math.max(...positions) - Math.min(...positions)).toBe(3);
  expect(await page.evaluate((id) => localStorage.getItem(id), key)).toBe(checkpoint);

  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(face).toEqual(neutral);
  await show(1049, true);
  expect(await face()).toBeNull();
  await show(1049);
  expect(await face()).toEqual(neutral);
  await show(1050);
  expect(await face()).toBeNull();
});