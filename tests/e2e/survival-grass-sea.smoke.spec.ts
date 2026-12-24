import { expect, test } from "./browser-fixture";
import { launchSurvival } from "./launch";

test("meadow grass at the west camp exit bends underfoot and recovers", async ({ page }) => {
  // Observe the production Canvas draws without exposing a game or save hook.
  await page.addInitScript(() => {
    const probe = { samples: 0, peak: 0, pressure: -1, foreground: 0, pose: -1 };
    Reflect.set(window, "grassProbe", probe);
    const proto = CanvasRenderingContext2D.prototype;
    proto.drawImage = new Proxy(proto.drawImage, {
      apply(target, ctx, args) {
        const [atlas, , sy, w, h, x, y] = args;
        if (atlas instanceof HTMLCanvasElement && atlas.width === 576 && atlas.height === 560) {
          // Seed 42, tile (3,16). The atlas packs seven wind poses per pressure level.
          if (x === 44 && y === 244 && w === 24 && h === 20) {
            probe.samples++;
            probe.pose = sy;
            probe.pressure = Math.floor(sy / 140);
            probe.peak = Math.max(probe.peak, probe.pressure);
          }
          if (w <= 14 && h <= 9 && x >= 32 && x < 64 && y >= 248 && y < 272)
            probe.foreground++;
        }
        return Reflect.apply(target, ctx, args);
      },
    });
  });
  const read = () => page.evaluate(() => Reflect.get(window, "grassProbe"));
  await launchSurvival(page);
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("42");
  await page.locator("#createWorld").click();
  const coordinates = page.locator("#mapCoordinates");
  await expect(coordinates).toHaveText("5, 16");
  await expect.poll(async () => (await read()).pressure).toBe(0);
  await page.locator("#game").focus();
  await page.keyboard.down("a");
  try {
    await expect.poll(async () => (await read()).peak).toBeGreaterThan(0);
    await expect.poll(async () => (await read()).foreground).toBeGreaterThan(0);
  } finally {
    await page.keyboard.up("a");
  }
  const pressed = await read();
  await expect.poll(async () => {
    const next = await read();
    return next.samples > pressed.samples && next.pressure === 0;
  }).toBe(true);
  const motion = page.locator("#motion");
  await motion.click();
  await expect(motion).toHaveAttribute("aria-pressed", "true");
  const reduced = await read();
  await expect.poll(async () => {
    const next = await read();
    return next.samples > reduced.samples && next.pose === 60;
  }).toBe(true);
  await page.locator("#saveFarm").click();
  await expect(page.locator("#message")).toContainText("saved");
  const savedPosition = await coordinates.innerText();
  await page.reload();
  await expect(coordinates).toHaveText(savedPosition);
  await expect.poll(async () => (await read()).pressure).toBe(0);
});
