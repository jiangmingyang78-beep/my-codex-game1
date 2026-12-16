import { launchAdventure } from "./launch";
import type { Page } from "@playwright/test";
import { button } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

async function openEternal(page: Page) {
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
        Reflect.set(window, "testEternalScene", this.scene);
      return step.apply(this, args);
    };
  });
  await page.locator('[data-ocid="title.eternal_button"]').click();
  const panel = page.getByRole("region", { name: "Eternal Mode loadout" });
  await expect(panel).toBeFocused();
  return panel;
}

async function earnResupply(page: Page, picks = 1) {
  const panel = await openEternal(page);
  await panel.getByRole("button", { name: "Start fighting" }).click();
  await expect(panel).toBeHidden();
  await page.evaluate((picks) => {
    const { session } = Reflect.get(window, "testEternalScene");
    const input = {
      moveX: 0,
      moveY: 0,
      attackPressed: false,
      interactPressed: false,
      dashPressed: false,
      pausePressed: false,
      itemId: null,
    };
    for (let index = 0; index < 4000; index++) {
      if (session.eternalHud().pendingPicks >= picks) break;
      Object.assign(session.state.hero, {
        hp: 10,
        hunger: 100,
        light: 100,
        invulnerableSec: 10,
      });
      session.advance(0.05, input);
    }
  }, picks);
  const trigger = button(page, /Choose resupply gear/);
  await expect(trigger).toBeVisible();
  return { panel, trigger };
}

async function heroPosition(page: Page) {
  return page.evaluate(() => {
    const { x, y } = Reflect.get(window, "testEternalScene").session.state.hero;
    return { x, y };
  });
}

test("Eternal mode and bulk gear actions keep keyboard focus", async ({
  page,
}) => {
  const panel = await openEternal(page);
  await expect(panel).not.toContainText("Combat continues");
  for (const name of ["Free selection", "Select all", "Clear", "Standard allowance"]) {
    const action = panel.getByRole("button", { name, exact: true });
    await action.focus();
    await page.keyboard.press("Enter");
    await expect(action).toBeFocused();
  }
});

test("Space selects loadout gear and navigation keys stay out of gameplay", async ({
  page,
}) => {
  const panel = await openEternal(page);
  const gear = panel.getByRole("list").getByRole("button").first();
  const selected = await gear.getAttribute("aria-pressed");
  const before = await heroPosition(page);
  await gear.focus();
  await page.keyboard.press("Space");
  await expect(gear).toHaveAttribute(
    "aria-pressed",
    selected === "true" ? "false" : "true",
  );
  await expect(gear).toBeFocused();
  await page.keyboard.down("ArrowRight");
  await page.waitForTimeout(200);
  await page.keyboard.up("ArrowRight");
  expect(await heroPosition(page)).toEqual(before);
});

test("Escape still pauses during preparation and resumes into the loadout", async ({
  page,
}) => {
  const panel = await openEternal(page);
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();
  await button(page, "Resume").click();
  await expect(panel).toBeFocused();
});

test("Ending and restarting Eternal restores the keyboard loadout", async ({
  page,
}) => {
  const panel = await openEternal(page);
  await button(page, "Start fighting").click();
  await expect(panel).toBeHidden();
  await page.evaluate(() => {
    Reflect.get(window, "testEternalScene").session.state.hero.hp = 0;
  });
  await expect(page.getByRole("region", { name: "Run results" })).toBeFocused();
  await button(page, "Play Eternal again").focus();
  await page.keyboard.press("Enter");
  await expect(panel).toBeFocused();
  const gear = panel.getByRole("list").getByRole("button").first();
  await gear.focus();
  await page.keyboard.press("Space");
  await expect(gear).toHaveAttribute("aria-pressed", "true");
});

test("Resupply focuses its panel and returns focus after Escape or Close", async ({
  page,
}) => {
  const { panel, trigger } = await earnResupply(page);
  await trigger.focus();
  await page.keyboard.press("Enter");
  await expect(panel).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();
  await expect(trigger).toBeFocused();
  await expect(button(page, "Resume")).toBeHidden();
  await page.keyboard.press("Enter");
  await expect(panel).toBeFocused();
  await panel.getByRole("button", { name: "Close", exact: true }).click();
  await expect(trigger).toBeFocused();
});

test("The final resupply pick equips once and returns focus to the HUD", async ({
  page,
}) => {
  const { panel, trigger } = await earnResupply(page);
  await trigger.click();
  const option = panel.locator("li button:not(:disabled)").first();
  await expect(option).toBeVisible();
  await option.focus();
  const before = await page.evaluate(() => {
    const { session } = Reflect.get(window, "testEternalScene");
    return Object.keys(session.state.inventory).length;
  });
  await page.keyboard.press("Space");
  await expect(panel).toBeHidden();
  await expect(trigger).toBeHidden();
  await expect(button(page, "Pause")).toBeFocused();
  expect(
    await page.evaluate(() => {
      const { session } = Reflect.get(window, "testEternalScene");
      return {
        items: Object.keys(session.state.inventory).length,
        picks: session.eternalHud().pendingPicks,
        attack: session.state.hero.attackCooldownSec,
      };
    }),
  ).toEqual({ items: before + 1, picks: 0, attack: 0 });
});

test("Claiming gear focuses the next resupply choice without leaking movement", async ({
  page,
}) => {
  const { panel, trigger } = await earnResupply(page, 2);
  await trigger.click();
  const choices = panel.locator("li button:not(:disabled)");
  const first = await choices.first().getAttribute("title");
  const second = await choices.nth(1).getAttribute("title");
  if (!first || !second) throw new Error("Expected two resupply options");
  const claimed = panel.getByTitle(first, { exact: true });
  const next = panel.getByTitle(second, { exact: true });
  await claimed.focus();
  await page.keyboard.press("Space");
  await expect(claimed).toBeDisabled();
  await expect(next).toBeFocused({ timeout: 2200 });
  const before = await heroPosition(page);
  await page.keyboard.down("ArrowRight");
  await page.waitForTimeout(180);
  await page.keyboard.up("ArrowRight");
  expect(await heroPosition(page)).toEqual(before);
  await page.keyboard.press("Space");
  await expect(panel).toBeHidden();
  await expect(button(page, "Pause")).toBeFocused();
});

test("Releasing movement inside resupply does not leave a held key after closing", async ({
  page,
}) => {
  const { panel, trigger } = await earnResupply(page);
  await page.keyboard.down("d");
  await trigger.click();
  await expect(panel).toBeFocused();
  await page.keyboard.up("d");
  const notice = "Combat continues. Close to choose later.";
  await expect(panel.getByText(notice, { exact: true })).toBeVisible();
  await expect(panel).toHaveAccessibleDescription(notice);
  const before = await heroPosition(page);
  const supplies = await page.evaluate(() => {
    const { state } = Reflect.get(window, "testEternalScene").session;
    return { elapsed: state.elapsedSec, ration: state.inventory.ration };
  });
  await page.keyboard.press("1");
  await page.keyboard.down("ArrowRight");
  await page.waitForTimeout(200);
  await page.keyboard.up("ArrowRight");
  expect(await heroPosition(page)).toEqual(before);
  const after = await page.evaluate(() => {
    const { state } = Reflect.get(window, "testEternalScene").session;
    return { elapsed: state.elapsedSec, ration: state.inventory.ration };
  });
  expect(after.ration).toBe(supplies.ration);
  expect(after.elapsed).toBeGreaterThan(supplies.elapsed);
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();
  await expect(trigger).toHaveText("Choose resupply gear (1 gear pick)");
  await page.waitForTimeout(200);
  expect(await heroPosition(page)).toEqual(before);
  await page.keyboard.down("d");
  await expect.poll(() => heroPosition(page)).not.toEqual(before);
  await page.keyboard.up("d");
});
