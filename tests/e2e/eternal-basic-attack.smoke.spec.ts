import { launchAdventure } from "./launch";
import { button } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("Eternal explains an empty weapon slot and starts with the basic attack", async ({
  page,
}) => {
  test.setTimeout(55_000);
  await page.goto("/");
  await launchAdventure(page);
  await page.locator('[data-ocid="title.eternal_button"]').click();
  const panel = page.getByRole("region", { name: "Eternal Mode loadout" });
  const start = panel.getByRole("button", { name: "Start fighting" });
  const hint = "No weapon selected. Your basic attack still works.";
  const spear = panel.getByRole("button", { name: /Iron Spear/i });
  await expect(start).toHaveAccessibleDescription(hint);
  await expect(panel.getByText(hint, { exact: true })).toBeVisible();

  await spear.click();
  await expect(spear).toHaveAttribute("aria-pressed", "true");
  await expect(start).not.toHaveAccessibleDescription(hint);
  await panel
    .getByRole("button", { name: "Free selection", exact: true })
    .click();
  await expect(panel.getByText(hint, { exact: true })).toHaveCount(0);
  await panel.getByRole("button", { name: "Clear", exact: true }).click();
  await expect(start).toHaveAccessibleDescription(hint);
  await expect(spear).toHaveAttribute("aria-pressed", "false");

  await expect(page.locator("canvas[data-test-webgl=ready]")).toBeVisible();
  await page.evaluate(() => {
    const systems = Reflect.get(window, "Phaser").Scenes.Systems.prototype;
    const tick = systems.step;
    const probe = { total: 0, weapon: false, swinging: false };
    Reflect.set(window, "eternalBasicProbe", probe);
    systems.step = function (...args: unknown[]) {
      const result = Reflect.apply(tick, this, args);
      const state = Reflect.get(this.scene, "session")?.state;
      if (this.scene.sys.settings.key === "Game" && state) {
        probe.total++;
        probe.weapon ||= Boolean(
          state.inventory.iron_spear || state.inventory.iron_blade,
        );
        probe.swinging ||= state.hero.attackAnimSec > 0;
      }
      return result;
    };
  });
  await start.click();
  await expect(panel).toBeHidden();
  await expect(button(page, "Pause")).toBeVisible();
  await page.evaluate(() => {
    const active = document.activeElement;
    if (active instanceof HTMLElement) active.blur();
  });
  const probe = () =>
    page.evaluate(
      () =>
        Reflect.get(window, "eternalBasicProbe") as {
          total: number;
          weapon: boolean;
          swinging: boolean;
        },
    );
  await expect.poll(async () => (await probe()).total).toBeGreaterThan(1);
  await page.keyboard.press("Space", { delay: 250 });
  await expect.poll(probe).toMatchObject({ weapon: false, swinging: true });
});
