import { launchAdventure } from "./launch";
import { button } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("Eternal resupply labels gear already equipped and updates after each pick", async ({
  page,
}) => {
  await page.goto("/");
  await launchAdventure(page);
  await expect
    .poll(() => page.evaluate(() => Boolean(Reflect.get(window, "Phaser"))))
    .toBe(true);
  await page.evaluate(() => {
    const systems = Reflect.get(window, "Phaser").Scenes.Systems.prototype;
    const step = systems.step;
    systems.step = function (...args: unknown[]) {
      if (this.scene.session?.eternal)
        Reflect.set(window, "resupplyScene", this.scene);
      return step.apply(this, args);
    };
  });
  await page.locator('[data-ocid="title.eternal_button"]').click();
  const panel = page.getByRole("region", { name: "Eternal Mode loadout" });
  const lantern = panel.getByRole("button", { name: /^Iron Lantern\b/ });
  const spear = panel.getByRole("button", { name: /^Iron Spear\b/ });
  await lantern.click();
  await expect(lantern).toHaveAttribute("aria-pressed", "true");
  await expect(lantern.getByText("Equipped", { exact: true })).toHaveCount(0);
  await panel
    .getByRole("button", { name: "Start fighting", exact: true })
    .click();
  await expect(panel).toBeHidden();

  await page.evaluate(() => {
    const { session } = Reflect.get(window, "resupplyScene");
    const input = {
      moveX: 0,
      moveY: 0,
      attackPressed: false,
      interactPressed: false,
      dashPressed: false,
      pausePressed: false,
      itemId: null,
    };
    // Advance the actual director across two unlock thresholds without waiting
    // three real minutes. Gear selections below are normal keyboard actions.
    for (let tick = 0; tick < 4000; tick++) {
      if (session.eternalHud().pendingPicks >= 2) break;
      Object.assign(session.state.hero, {
        hp: 10,
        hunger: 100,
        light: 100,
        invulnerableSec: 10,
      });
      session.advance(0.05, input);
    }
  });
  const trigger = button(page, /Choose resupply gear/);
  await expect(trigger).toContainText("2 gear picks");
  await trigger.click();
  await expect(lantern).toBeDisabled();
  await expect(lantern.getByText("Equipped", { exact: true })).toBeVisible();
  await expect(spear).toBeEnabled();
  await expect(spear.getByText("Equipped", { exact: true })).toHaveCount(0);

  await spear.focus();
  await page.keyboard.press("Space");
  await expect(panel).toBeVisible();
  await expect(panel.getByText(/1 gear pick available/)).toBeVisible();
  await expect(spear).toBeDisabled();
  await expect(spear.getByText("Equipped", { exact: true })).toBeVisible();
  const picks = await page.evaluate(() => {
    const { session } = Reflect.get(window, "resupplyScene");
    return {
      lantern: session.state.inventory.lantern,
      spear: session.state.inventory.iron_spear,
      remaining: session.eternalHud().pendingPicks,
    };
  });
  expect(picks).toEqual({ lantern: 1, spear: 1, remaining: 1 });
  await panel.getByRole("button", { name: "Close", exact: true }).click();
  await expect(trigger).toBeFocused();
  await expect(trigger).toContainText("1 gear pick");
});
