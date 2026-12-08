import { expect, test } from "./browser-fixture";
import { openRun } from "./ink-render-fixture";

test("registered ink bindings dispatch C/V/X/R/Z and retain the E interaction", async ({ page }) => {
  await openRun(page);
  await page.evaluate(() => {
    const scene = window.__EMBERWOOD_TEST__!.getAdventureScene!()!;
    const session = Reflect.get(scene, "session");
    session.setPaused(false);
  });
  const read = () => page.evaluate(() => {
    const ink = Reflect.get(window, "inkFixture");
    return { stage: ink.stage, active: ink.seal?.active === true, pending: ink.pendingScroll,
      inverted: ink.inverted, cooldown: ink.stageCooldownSec, backlash: ink.backlashSec };
  });
  for (let stage = 1; stage <= 4; stage++) {
    await page.keyboard.press("KeyC");
    await expect.poll(async () => (await read()).stage).toBe(stage);
    if (stage < 4) await expect.poll(async () => (await read()).cooldown).toBe(0);
  }
  await page.keyboard.press("KeyZ");
  await expect.poll(async () => (await read()).active).toBe(true);
  await page.keyboard.press("KeyZ");
  await expect.poll(async () => (await read()).active).toBe(false);
  await page.keyboard.press("KeyX");
  await expect.poll(async () => (await read()).pending).toBe(true);
  await page.evaluate(() => { Reflect.get(window, "inkFixture").reshapeCooldownSec = 0; });
  await page.keyboard.press("KeyR");
  await expect.poll(async () => (await read()).inverted).toBe(true);

  const cell = await page.evaluate(() => {
    const scene = window.__EMBERWOOD_TEST__!.getAdventureScene!()!;
    const { state, sys } = Reflect.get(scene, "session");
    const ink = Reflect.get(window, "inkFixture");
    ink.inverted = false;
    ink.scarMask.delete("2,2");
    state.elapsedSec = sys.data.balance.clock.daySec + 90;
    state.phase = "night";
    state.hero.light = 0;
    state.hero.x = state.hero.y = sys.world.tileSize * 2;
    return "2,2";
  });
  // Phaser clears JustDown on key-up. Hold until a frame consumes the edge.
  await page.keyboard.down("KeyE");
  try {
    await expect.poll(() => page.evaluate((key) => Reflect.get(window, "inkFixture").scarMask.has(key), cell)).toBe(true);
  } finally {
    await page.keyboard.up("KeyE");
  }
  await page.keyboard.press("KeyV");
  await expect.poll(async () => (await read()).stage).toBe(0);
  await expect.poll(async () => (await read()).backlash).toBeGreaterThan(0);
});
