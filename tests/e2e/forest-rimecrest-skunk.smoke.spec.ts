import { expect, test } from "./browser-fixture";

const slot = "emberwood:forest-edge:v1";

test("Rimecrest Striped Skunk ambles at twilight and holds its raised tail when approached", async ({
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
      const eye = ctx.getImageData(345, 293, 2, 1).data;
      const tail = ctx.getImageData(339, 290, 1, 1).data;
      const findEye = (i: number) =>
        eye[i] === 217 && eye[i + 1] === 229 && eye[i + 2] === 218;
      return {
        eye: findEye(0) ? 345 : findEye(4) ? 346 : null,
        tailUp: tail[0] === 211 && tail[1] === 214 && tail[2] === 200,
      };
    });
  await visit(1059);
  expect((await art()).eye).toBeNull();
  const bytes = await visit(1060);
  await expect.poll(art).toEqual({ eye: 345, tailUp: false });
  await page.clock.runFor(1000);
  expect(await art()).toEqual({ eye: 345, tailUp: false });
  // Freeze wall-time drift between samples. Chromium delivers the media
  // change asynchronously, independently of Playwright's animation clock.
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  await expect(map).toBeInViewport();
  const motion = await page.evaluateHandle(() => {
    const query = matchMedia("(prefers-reduced-motion: reduce)");
    return {
      changed: new Promise<boolean>((resolve) => {
        query.addEventListener("change", (event) => resolve(event.matches), { once: true });
      }),
    };
  });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  expect(await motion.evaluate(({ changed }) => changed)).toBe(false);
  await motion.dispose();
  const steps = new Set<number | null>();
  for (let i = 0; i < 15; i++) {
    await page.clock.runFor(125);
    steps.add((await art()).eye);
  }
  expect([...steps].sort()).toEqual([345, 346]);
  expect(await page.evaluate((key) => localStorage.getItem(key), slot)).toBe(
    bytes,
  );
  await visit(1070, { x: 25, y: 18 });
  await expect.poll(art).toEqual({ eye: 345, tailUp: true });
  await visit(1070, { x: 23, y: 18 });
  expect((await art()).eye).toBeNull();
  await visit(1080);
  expect((await art()).eye).toBeNull();
});
