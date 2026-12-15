import type { Page } from "@playwright/test";

// A fragment also works after Return to title, without replacing the live game
// or losing request probes, the simulated clock and in-memory save fixtures.
export async function launchAdventure(page: Page, options?: { timeout: number }) {
  await page.evaluate(() => { location.hash = "adventure"; });
  await page.locator('[data-ocid="title.new_game_button"]').waitFor(options);
}

export async function launchSurvival(page: Page) {
  await page.goto("./survival.html");
}
