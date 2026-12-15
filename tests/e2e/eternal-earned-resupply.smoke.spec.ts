import { launchAdventure } from "./launch";
import type { Page } from "@playwright/test";
import { button } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

async function nextPick(page: Page, target: number) {
  await page.evaluate((target) => {
    const scene = Reflect.get(window, "earnedResupplyScene");
    const { session } = scene;
    const input = {
      moveX: 0,
      moveY: 0,
      attackPressed: false,
      interactPressed: false,
      dashPressed: false,
      pausePressed: false,
      itemId: null,
    };
    for (let i = 0; i < 4000; i++) {
      Object.assign(session.state.hero, {
        hp: 10,
        hunger: 100,
        light: 100,
        invulnerableSec: 10,
      });
      const out = session.advance(0.05, input);
      if (session.eternalHud().pendingPicks === target) {
        if (!out.events.some((e: { type: string }) => e.type === "ui.notice"))
          throw new Error("No director notice at this resupply");
        scene.present(out);
        return;
      }
    }
    throw new Error("Did not reach the next resupply");
  }, target);
}

function activeToast(page: Page) {
  return page.evaluate(() => {
    const scene = Reflect.get(window, "earnedResupplyScene");
    const manager = scene.scene.get("Toast").manager;
    const current = manager.channels.feedback[0];
    return current?.container?.alpha > 0.1
      ? current.textObj?.text.replace(/\s+/g, " ")
      : undefined;
  });
}

test("The Eternal resupply toast shows two unspent picks when an earlier pick was not claimed", async ({
  page,
}) => {
  await page.goto("/");
  await launchAdventure(page);
  await expect
    .poll(() => page.evaluate(() => Boolean(Reflect.get(window, "Phaser"))))
    .toBe(true);
  await page.evaluate(() => {
    const proto = Reflect.get(window, "Phaser").Scenes.Systems.prototype;
    const step = proto.step;
    proto.step = function (...args: unknown[]) {
      if (this.scene.session?.eternal)
        Reflect.set(window, "earnedResupplyScene", this.scene);
      return step.apply(this, args);
    };
  });
  await page.locator('[data-ocid="title.eternal_button"]').click();
  await button(page, "Start fighting").click();

  await nextPick(page, 1);
  await expect(
    button(page, "Choose resupply gear (1 gear pick)"),
  ).toBeVisible();
  await expect
    .poll(() => activeToast(page))
    .toBe("Resupply ready: choose one piece of gear.");

  await nextPick(page, 2);
  await expect(
    button(page, "Choose resupply gear (2 gear picks)"),
  ).toBeVisible();
  await expect
    .poll(() => activeToast(page))
    .toBe("Resupply ready: 2 gear picks available.");

  await button(page, "Choose resupply gear (2 gear picks)").click();
  const panel = page.getByRole("region", { name: "Eternal Mode loadout" });
  await expect(
    panel.getByText("2 gear picks available. Choose unowned gear."),
  ).toBeVisible();
  await panel.locator("li button:not(:disabled)").first().click();
  await expect(
    panel.getByText("1 gear pick available. Choose unowned gear."),
  ).toBeVisible();
});
