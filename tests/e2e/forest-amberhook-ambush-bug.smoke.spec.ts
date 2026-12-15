import { expect, test } from "./browser-fixture";

const slot = "emberwood:forest-edge:v1";

test("Amberhook Ambush Bug waits on its wildflower and snaps at a passing midge", async ({
  page,
}) => {
  await page.clock.install();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/forest-edge.html");
  const map = page.locator(".forest-map canvas");
  await expect(map).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByText("Progress saved on this device.")).toBeVisible();

  async function visit(minute: number, player = { x: 7, y: 16 }) {
    await page.goto("/env.json");
    const raw = await page.evaluate(
      ({ slot, minute, player }) => {
        const state = JSON.parse(localStorage.getItem(slot)!);
        const text = JSON.stringify({ ...state, minute, player });
        localStorage.setItem(slot, text);
        return text;
      },
      { slot, minute, player },
    );
    await page.goto("/forest-edge.html");
    await expect(map).toBeVisible();
    return raw;
  }
  const art = () =>
    map.evaluate((canvas: HTMLCanvasElement) => {
      const ctx = canvas.getContext("2d")!;
      const eye = ctx.getImageData(263, 293, 2, 1).data;
      const midge = ctx.getImageData(266, 294, 3, 1).data;
      const petal = ctx.getImageData(260, 297, 1, 1).data;
      const eyeAt = (i: number) =>
        eye[i] === 205 && eye[i + 1] === 173 && eye[i + 2] === 104;
      return {
        eye: eyeAt(0) ? 263 : eyeAt(4) ? 264 : null,
        flying: [0, 4, 8].some(
          (i) => midge[i] === 81 && midge[i + 1] === 67 && midge[i + 2] === 78,
        ),
        flower: petal[0] === 212 && petal[1] === 193 && petal[2] === 135,
      };
    });
  await visit(724);
  expect((await art()).eye).toBeNull();
  const bytes = await visit(725);
  await expect.poll(art).toEqual({ eye: 263, flying: false, flower: true });
  await page.clock.runFor(1000);
  expect(await art()).toEqual({ eye: 263, flying: false, flower: true });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const marks = new Set<number | null>();
  let flying = false;
  for (let i = 0; i < 29; i++) {
    await page.clock.runFor(125);
    const pose = await art();
    marks.add(pose.eye);
    if (pose.flying) flying = true;
  }
  expect([...marks].sort()).toEqual([263, 264]);
  expect(flying).toBe(true);
  expect(await page.evaluate((key) => localStorage.getItem(key), slot)).toBe(
    bytes,
  );
  await visit(750, { x: 16, y: 16 });
  await expect.poll(art).toEqual({ eye: null, flying: false, flower: true });
  await visit(765);
  expect((await art()).eye).toBeNull();
});
