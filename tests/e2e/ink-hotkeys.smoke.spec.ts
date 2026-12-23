import { restoreFromActiveRun } from "./adventure-save-fixture";
import { launchAdventure } from "./launch";
import { expect, test } from "./browser-fixture";
import { holdKey } from "./hold-key";

// Keep the action log and the failure screenshot without packaging the
// renderer's DOM snapshots and resources at Chromium context teardown.
test.use({
  // Bound SwiftShader's pixel workload during save import and HUD input.
  viewport: { width: 800, height: 500 },
  trace: { mode: "retain-on-failure", screenshots: false, snapshots: false },
});

test("Adventure consumes each ink hotkey once and applies the stage four reshape", async ({
  page,
}) => {
  test.setTimeout(60_000);
  await page.goto("/");
  await launchAdventure(page);
  await page.locator('[data-ocid="title.new_game_button"]').click({ timeout: 40_000 });
  await expect(page.locator("canvas[data-test-webgl=ready]")).toBeVisible();

  // Boot creates the WebGL canvas before the run publishes HudPresenceTrait.
  // Wait for the gameplay HUD before checking the ink slot on either launch.
  const hud = page.locator("[data-hud-top-left]");
  const inkHud = page.locator("[data-hud-ink]");
  await hud.waitFor({ state: "visible" });
  await expect(inkHud).toContainText("0 · Natural");

  // Keep stage IV drain from ending the run while Playwright observes the HUD.
  // adventure-ink-defeat.smoke.spec.ts covers lethal drain and backlash separately.
  await restoreFromActiveRun(page, {
    importControls: "keyboard",
    elapsed: 24,
    weather: "clear",
    hero: { hp: 6, light: 100, invulnerableSec: 25 },
  });
  await expect(page.locator("canvas[data-test-webgl=ready]")).toBeVisible();
  await hud.waitFor({ state: "visible" });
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
      expect(after?.hp).toBeGreaterThan(0);
      expect(after?.ink?.scarCount).toBeGreaterThan(0);
      expect(after?.phase).not.toBe(before.phase);
      expect(after?.maxHp).toBeLessThan(before.maxHp);
      expect(after?.maxHp).toBeGreaterThanOrEqual(4);
    }

    await holdKey(page, "KeyV", async () => {
      await expect(inkHud).toContainText("0 · Natural");
      await expect(inkHud).toContainText("Backlash");
      await expect(page.getByRole("region", { name: "Run results" })).toBeHidden();
    });
  });
});
