import { adventure, button } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

for (const reducedMotion of ["no-preference", "reduce"] as const) {
  test("Adventure ghost fades without repeating visibility writes: " + reducedMotion, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion });
    await page.goto("/");
    await adventure(page).click();
    await page.waitForFunction(() => Boolean(Reflect.get(window, "Phaser")));
    await page.evaluate(() => {
      const proto = Reflect.get(window, "Phaser").Scenes.Systems.prototype;
      const step = proto.step;
      proto.step = function (...args: unknown[]) {
        if (this.scene.view?.combatMotion?.ghosts)
          Reflect.set(window, "dashGhostScene", this.scene);
        return step.apply(this, args);
      };
    });
    await button(page, "New Game").click();
    await page.waitForFunction(() => Boolean(Reflect.get(window, "dashGhostScene")));
    const result = await page.evaluate(() => {
      const scene = Reflect.get(window, "dashGhostScene");
      const pool = scene.view.combatMotion.ghosts;
      const hero = scene.view.entities.hero;
      const start = pool.cursor;
      pool.counter(hero, hero.x, hero.y, hero.x - 16, hero.y);
      const { life, alpha, image } = pool.ghosts[start];
      const second = pool.ghosts[(start + 1) % pool.ghosts.length];
      const slots = [pool.ghosts[start], second];
      const writes: boolean[] = [];
      const originals = slots.map((slot) => slot.image.setVisible);
      for (const [index, slot] of slots.entries()) {
        slot.image.setVisible = function (visible: boolean) {
          writes.push(visible);
          return originals[index].call(this, visible);
        };
      }
      try {
        let fadeMatches = true;
        for (let frame = 1; frame <= 24; frame++) {
          pool.update(4);
          const fraction = (life - frame * 4) / life;
          fadeMatches &&= slots.every((slot) =>
            slot.image.visible && Math.abs(slot.image.alpha - slot.alpha * fraction) < 1e-8,
          );
        }
        const redundant = writes.length;
        pool.update(life);
        const expired = slots.every((slot) => !slot.image.visible && slot.image.alpha === 0);
        pool.update(16);
        const expiredWrites = [...writes];
        pool.cursor = start;
        pool.counter(hero, hero.x, hero.y, hero.x - 16, hero.y);
        return {
          fadeMatches,
          redundant,
          expired,
          expiredWrites,
          shownAgain: image.visible && image.alpha === alpha && second.image.visible,
          brightFrame: image.frame.name === hero.frame.name,
        };
      } finally {
        for (const [index, slot] of slots.entries()) slot.image.setVisible = originals[index];
      }
    });
    expect(result).toEqual({
      fadeMatches: true,
      redundant: 0,
      expired: true,
      expiredWrites: [false, false],
      shownAgain: true,
      brightFrame: true,
    });
  });
}
