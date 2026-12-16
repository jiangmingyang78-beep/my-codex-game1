import { launchAdventure } from "./launch";
import type { Page } from "@playwright/test";
import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

async function saveCheckpoint(page: Page) {
  await button(page, "Pause").click();
  await button(page, "Save progress").click();
  await expect(
    page.getByText("Progress saved.", { exact: true }),
  ).toBeVisible();
  return page.evaluate(() => {
    const { state } = JSON.parse(
      localStorage.getItem("emberwood-torch:run:v1") ?? "null",
    );
    return {
      hp: state.hero.hp as number,
      hunger: state.hero.hunger as number,
      weather: state.weather.weatherId as string,
    };
  });
}

for (const [before, after] of [
  [0.8, 0.8],
  [6, 4],
] as const) {
  test(`A real Stage I Reshape preserves the intended Health result ${before} → ${after}`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await restore(page, {
      elapsed: 24,
      weather: "clear",
      hero: { x: 440, y: 408, hp: before, hunger: 60, invulnerableSec: 40 },
    });
    const start = await saveCheckpoint(page);
    expect(start.hp).toBe(before);
    expect(start.weather).toBe("clear");
    await button(page, "Resume").click();
    const ink = page.locator("[data-hud-ink]");
    await page.keyboard.press("c");
    await expect(ink).toContainText("1 · Faded Verdant");
    await page.keyboard.press("x");
    await expect(ink).toContainText(/Cooldown [1-6] s/);
    const cast = await saveCheckpoint(page);
    expect(cast.weather).toBe("blizzard");
    expect(start.hunger - cast.hunger).toBeGreaterThanOrEqual(14);
    expect(cast.hp).toBe(after);

    await button(page, "Return to title").click();
    await launchAdventure(page);
    await button(page, "Continue Game").click();
    await expect(ink).toContainText("1 · Faded Verdant");
    expect((await saveCheckpoint(page)).hp).toBe(after);
  });
}
