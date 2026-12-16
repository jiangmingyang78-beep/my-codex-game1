import { launchAdventure } from "./launch";
import type { Page } from "@playwright/test";
import { button } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

async function nextBoss(page: Page, wave: number) {
  return page.evaluate((wave) => {
    const scene = Reflect.get(window, "bossArrivalScene");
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
    for (let i = 0; i < 3500; i++) {
      Object.assign(session.state.hero, {
        hp: 10,
        hunger: 100,
        light: 100,
        invulnerableSec: 10,
      });
      const out = session.advance(0.05, input);
      if (session.eternalHud().bossWave !== wave) continue;
      const spawn = out.events.find(
        (event: { type: string; payload: { id: string } }) =>
          event.type === "enemy.spawned" &&
          session.state.enemiesById[event.payload.id]?.boss,
      );
      if (!spawn) throw new Error("Boss wave did not produce an active enemy");
      scene.present(out);
      return spawn.payload.enemyId as string;
    }
    throw new Error(
      "Did not reach a scheduled boss without changing the director",
    );
  }, wave);
}

const toast = (page: Page) =>
  page.evaluate(() => {
    const scene = Reflect.get(window, "bossArrivalScene");
    const current = scene.scene.get("Toast").manager.channels.feedback[0];
    return current?.container?.alpha > 0.1
      ? current.textObj?.text.replace(/\s+/g, " ")
      : undefined;
  });

test("Eternal displays the actual boss wave and arena name on arrival", async ({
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
        Reflect.set(window, "bossArrivalScene", this.scene);
      return step.apply(this, args);
    };
  });
  await page.locator('[data-ocid="title.eternal_button"]').click();
  await button(page, "Start fighting").click();

  expect(await nextBoss(page, 1)).toBe("mill_overseer");
  await expect
    .poll(() => toast(page))
    .toBe("Boss wave 1: Old Mill Overseer has arrived.");

  expect(await nextBoss(page, 2)).toBe("summit_pyre_warden");
  await expect
    .poll(() => toast(page))
    .toBe("Boss wave 2: Summit Pyre Warden has arrived.");
});
