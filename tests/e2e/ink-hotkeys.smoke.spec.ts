import type { Page } from "@playwright/test";
import { adventure } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

// Keep the action log and the failure screenshot without packaging the
// renderer's DOM snapshots and resources at Chromium context teardown.
test.use({
  trace: { mode: "retain-on-failure", screenshots: false, snapshots: false },
});

async function holdKey(page: Page, key: string, verify: () => Promise<void>) {
  await page.keyboard.down(key);
  try {
    await verify();
  } finally {
    await page.keyboard.up(key);
  }
}

test("Adventure consumes each ink hotkey once and applies the stage four reshape", async ({
  page,
}) => {
  test.setTimeout(60_000);
  await page.goto("/");
  await adventure(page).click();
  await page.locator('[data-ocid="title.new_game_button"]').click({ timeout: 40_000 });
  await expect(page.locator("canvas[data-test-webgl=ready]")).toBeVisible();

  const inkHud = page.locator("[data-hud-ink]");
  await expect(inkHud).toContainText("0 · Natural");

  await test.step("Shift one stage per keydown", async () => {
    await expect(inkHud).toHaveAttribute("data-ink-shift-ready", "true");
    await holdKey(page, "KeyC", async () => {
      await expect(inkHud).toContainText("1 · Faded Verdant");
      // After the cooldown, a single held key must still have shifted once.
      await expect(inkHud).toHaveAttribute("data-ink-shift-ready", "true");
      await expect(inkHud).toContainText("1 · Faded Verdant");
    });

    for (const stage of ["2 · Severed Azure", "3 · Snuffed Crimson", "4 · Return to Ink"]) {
      await expect(inkHud).toHaveAttribute("data-ink-shift-ready", "true");
      await holdKey(page, "KeyC", () => expect(inkHud).toContainText(stage));
    }
    await expect(inkHud).toContainText(/Paper · Faster|Ink · Slower/);
  });

  await test.step("Place and lift the Cinnabar Seal", async () => {
    const seal = inkHud.getByText("Cinnabar Seal", { exact: true });
    await expect(seal).toHaveCount(0);
    await holdKey(page, "KeyZ", () => expect(seal).toBeVisible());
    await holdKey(page, "KeyZ", () => expect(seal).toHaveCount(0));
  });

  await test.step("Reshape at stage IV, then restore color", async () => {
    const readHud = () => page.evaluate(() => window.__EMBERWOOD_TEST__?.getState().hud);
    const before = await readHud();
    await holdKey(page, "KeyX", () => expect(inkHud).toContainText("HP Cap -"));
    if (before) {
      const after = await readHud();
      expect(after?.ink?.scarCount).toBeGreaterThan(0);
      expect(after?.phase).not.toBe(before.phase);
      expect(after?.maxHp).toBeLessThan(before.maxHp);
      expect(after?.maxHp).toBeGreaterThanOrEqual(4);
    }

    await holdKey(page, "KeyV", async () => {
      await expect(inkHud).toContainText("0 · Natural");
      await expect(inkHud).toContainText("Backlash");
    });
  });
});
