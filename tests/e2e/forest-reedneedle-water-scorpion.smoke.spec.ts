import { expect, test } from "./browser-fixture";

const slot = "emberwood:forest-edge:v1";

test("Reedneedle Water Scorpion hangs below the surface and keeps its reed", async ({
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
        const state = JSON.parse(localStorage.getItem(slot) ?? "{}");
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
  const art = () =>
    map.evaluate((node: HTMLCanvasElement) => {
      const ctx = node.getContext("2d")!;
      const same = (x: number, y: number, r: number, g: number, b: number) => {
        const p = ctx.getImageData(x, y, 1, 1).data;
        return p[0] === r && p[1] === g && p[2] === b;
      };
      return {
        reed: same(541, 206, 101, 117, 90),
        tube: same(536, 194, 154, 138, 102),
        claw: same(533, 202, 204, 178, 109)
          ? 533
          : same(532, 202, 204, 178, 109)
            ? 532
            : null,
        ripple: same(533, 193, 108, 146, 145),
      };
    });
  await visit(4, 519);
  expect(await art()).toEqual({
    reed: false,
    tube: false,
    claw: null,
    ripple: false,
  });
  const saved = await visit(4, 520);
  await expect
    .poll(art)
    .toEqual({ reed: true, tube: true, claw: 533, ripple: false });
  await page.clock.runFor(1600);
  expect(await art()).toEqual({
    reed: true,
    tube: true,
    claw: 533,
    ripple: false,
  });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const poses = new Set<number | null>();
  let ripple = false;
  for (let i = 0; i < 25; i++) {
    await page.clock.runFor(125);
    const draw = await art();
    expect(draw).toMatchObject({ reed: true, tube: true });
    poses.add(draw.claw);
    ripple ||= draw.ripple;
  }
  expect([...poses].sort()).toEqual([532, 533]);
  expect(ripple).toBe(true);
  expect(await page.evaluate((key) => localStorage.getItem(key), slot)).toBe(
    saved,
  );
  await visit(5, 530, { x: 31, y: 12 });
  await expect
    .poll(art)
    .toEqual({ reed: true, tube: false, claw: null, ripple: false });
  await visit(5, 560);
  expect(await art()).toEqual({
    reed: false,
    tube: false,
    claw: null,
    ripple: false,
  });
  await visit(6, 530);
  expect(await art()).toEqual({
    reed: false,
    tube: false,
    claw: null,
    ripple: false,
  });
});
