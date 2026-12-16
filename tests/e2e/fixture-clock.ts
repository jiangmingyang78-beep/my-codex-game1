import type { Page } from "@playwright/test";

// Leave the seed world before installing timers so neither boot time nor
// pagehide writes can race the disposable checkpoint or the measured world.
export async function freezeBeforeLoad(page: Page) {
  await page.goto("/env.json");
  const epoch = Date.UTC(2026, 0, 1);
  await page.clock.install({ time: epoch });
  await page.clock.pauseAt(epoch + 60_000);
}

// Run every simulation step under Survival's 35 ms delta cap, with one
// animation callback per step instead of rendering at 60 FPS in software.
export async function advanceSurvival(page: Page, milliseconds: number) {
  for (let left = milliseconds; left > 0; left -= 32) {
    await page.clock.fastForward(Math.min(left, 32));
  }
}
