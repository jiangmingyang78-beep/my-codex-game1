import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("Adventure hero skips repeated neutral alpha and tint writes but still flashes and clears", async ({
  page,
}) => {
  await restore(page, { elapsed: 42, weather: "clear" }, false);
  await page.evaluate(() => {
    const proto = Reflect.get(window, "Phaser").Scenes.Systems.prototype;
    const step = proto.step;
    proto.step = function (...args: unknown[]) {
      if (this.scene.view?.entities?.hero)
        Reflect.set(window, "g118HeroScene", this.scene);
      return step.apply(this, args);
    };
  });
  await button(page, "Continue Game").click();
  await expect
    .poll(() =>
      page.evaluate(() =>
        Boolean(Reflect.get(window, "g118HeroScene")?.view?.entities?.hero),
      ),
    )
    .toBe(true);
  const result = await page.evaluate(() => {
    const {
      session: { state },
      view: { entities },
    } = Reflect.get(window, "g118HeroScene");
    const { hero } = entities;
    const hp = state.hero.hp;
    const invuln = state.hero.invulnerableSec;
    const setAlpha = hero.setAlpha;
    const clearTint = hero.clearTint;
    const snapshot = () => [hero.alpha, hero.tintFill, hero.isTinted];
    const time = 42;
    let alphas = 0;
    let clears = 0;
    hero.setAlpha = function (...args: unknown[]) {
      alphas++;
      return setAlpha.apply(this, args);
    };
    hero.clearTint = function () {
      clears++;
      return clearTint.call(this);
    };
    try {
      state.hero.invulnerableSec = 0;
      entities.syncHero(state, time, false);
      alphas = 0;
      clears = 0;
      for (let i = 0; i < 24; i++)
        entities.syncHero(state, time + i / 100, false);
      const idleCalls = [alphas, clears];
      const idle = snapshot();
      state.hero.hp = hp - 1;
      state.hero.invulnerableSec = 1;
      entities.syncHero(state, 43, false);
      const hit = snapshot();
      entities.syncHero(state, 43.25, false);
      const blinking = snapshot();
      state.hero.invulnerableSec = 0;
      entities.syncHero(state, 44, false);
      return { idleCalls, idle, hit, blinking, clear: snapshot() };
    } finally {
      hero.setAlpha = setAlpha;
      hero.clearTint = clearTint;
      state.hero.hp = hp;
      state.hero.invulnerableSec = invuln;
    }
  });
  expect(result).toEqual({
    idleCalls: process.env.EMBERWOOD_HERO_PRISTINE ? [24, 24] : [0, 0],
    idle: [1, false, false],
    hit: [0.35, true, true],
    blinking: [0.35, false, false],
    clear: [1, false, false],
  });
});
