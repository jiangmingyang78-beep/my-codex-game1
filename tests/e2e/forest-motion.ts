import type { Page } from "@playwright/test";

// Check after each explicit advance of at most 125 ms, including any remainder.
// An installed, unpaused clock can also progress between calls.
export async function expectForestStill(
  page: Page,
  duration: number,
  check: () => Promise<void>,
) {
  for (let remaining = duration; remaining > 0; remaining -= 125) {
    await page.clock.runFor(Math.min(remaining, 125));
    await check();
  }
}
