import { launchAdventure } from "./launch";
import { button } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("Eternal resupply counts only gear the player can still claim after crafting", async ({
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
        Reflect.set(window, "craftedResupplyScene", this.scene);
      return step.apply(this, args);
    };
  });
  await page.locator('[data-ocid="title.eternal_button"]').click();
  await button(page, "Start fighting").click();
  await expect(
    page.getByRole("region", { name: "Eternal Mode loadout" }),
  ).toBeHidden();

  await page.evaluate(() => {
    const scene = Reflect.get(window, "craftedResupplyScene");
    const { session } = scene;
    const { state, sys } = session;
    // Fixture: an arena veteran already owns all equipment except two.
    for (const item of sys.data.itemList)
      if (
        item.type === "equipment" &&
        item.id !== "iron_armor" &&
        item.id !== "iron_boots"
      )
        state.inventory[item.id] = 1;
    Object.assign(state.inventory, { ingot: 2, fiber: 2 });
    state.unlockedRecipeIds.add("craft_iron_armor");
    const input = {
      moveX: 0,
      moveY: 0,
      attackPressed: false,
      interactPressed: false,
      dashPressed: false,
      pausePressed: false,
      itemId: null,
    };
    for (let step = 0; step < 4000; step++) {
      Object.assign(state.hero, {
        hp: 10,
        hunger: 100,
        light: 100,
        invulnerableSec: 10,
      });
      const out = session.advance(0.05, input, []);
      if (session.eternalHud().pendingPicks === 2) {
        Object.assign(state.hero, sys.world.campfire, {
          invulnerableSec: 100,
        });
        scene.present(out);
        return;
      }
    }
    throw new Error("Two normal resupply awards were not reached");
  });

  const resupply = button(page, /Choose resupply gear/);
  await expect(resupply).toHaveText("Choose resupply gear (2 gear picks)");
  await page
    .getByRole("button", { name: /(?:Arena c|C)ampfire: craft/i })
    .filter({ has: page.locator("kbd") })
    .click();
  const craft = page.getByRole("dialog", { name: "Campfire crafting" });
  await craft.getByRole("searchbox").fill("Forge a Wrought-Iron Breastplate");
  await craft.getByRole("button", { name: "Craft", exact: true }).click();
  await craft.getByRole("button", { name: "Close", exact: true }).click();

  const inventory = () =>
    page.evaluate(() => {
      const { state } = Reflect.get(window, "craftedResupplyScene").session;
      return {
        armor: state.inventory.iron_armor ?? 0,
        boots: state.inventory.iron_boots ?? 0,
        ingot: state.inventory.ingot ?? 0,
        fiber: state.inventory.fiber ?? 0,
      };
    });
  expect(await inventory()).toEqual({ armor: 1, boots: 0, ingot: 0, fiber: 0 });
  await expect(resupply).toHaveText("Choose resupply gear (1 gear pick)");
  await resupply.click();
  const panel = page.getByRole("region", { name: "Eternal Mode loadout" });
  await expect(
    panel.getByText("1 gear pick available. Choose unowned gear."),
  ).toBeVisible();
  const last = panel.getByRole("button", { name: /Iron Snow Boots/ });
  await expect(panel.locator("li button:enabled")).toHaveCount(1);
  await last.focus();
  await page.keyboard.press("Space");
  await expect(panel).toBeHidden();
  await expect(resupply).toBeHidden();
  await expect(button(page, "Pause")).toBeFocused();
  expect(await inventory()).toEqual({ armor: 1, boots: 1, ingot: 0, fiber: 0 });
});
