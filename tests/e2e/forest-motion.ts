import type { Page } from "@playwright/test";

// ForestMap.animate uses floor(now / 125). Exercise every step in the
// original observation window, including any final fractional step.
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
