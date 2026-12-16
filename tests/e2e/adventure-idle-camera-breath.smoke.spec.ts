import presets from "../../src/frontend/src/data/atmospherePresets.json" with {
  type: "json",
};
import { adventure, button } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("Adventure camera breath skips settled easing but keeps the fade", async ({
  page,
}) => {
  await page.goto("/");
  await adventure(page).click();
  await expect
    .poll(() => page.evaluate(() => Boolean(Reflect.get(window, "Phaser"))))
    .toBe(true);
  await page.evaluate(() => {
    const proto = Reflect.get(window, "Phaser").Scenes.Systems.prototype;
    const step = proto.step;
    proto.step = function (...args: unknown[]) {
      if (this.scene.view?.pressure)
        Reflect.set(window, "breathFixture", this.scene);
      return step.apply(this, args);
    };
  });
  await button(page, "New Game").click();
  await expect
    .poll(() =>
      page.evaluate(() => Boolean(Reflect.get(window, "breathFixture"))),
    )
    .toBe(true);

  const result = await page.evaluate(({ breathHz, breathZoom }) => {
    const scene = Reflect.get(window, "breathFixture");
    const layer = scene.view.pressure;
    const state = scene.session.state;
    const oldPressure = layer.pressure;
    const oldSound = layer.soundWait;
    const original = Math.exp;
    let count = 0;
    Math.exp = (value) => {
      count++;
      return original(value);
    };
    const sec = 0.24;
    const ease = 1 - original(-3 * sec);
    try {
      layer.pressure = 0;
      let exact = true;
      for (let i = 0; i < 24; i++) {
        const time = i * sec;
        const wave = Math.sin(time * 2 * Math.PI * breathHz);
        exact =
          Object.is(
            layer.update(state, 1, sec, time, false),
            0 * wave * breathZoom,
          ) && exact;
      }
      const idleCalls = count;
      count = 0;
      layer.pressure = 0.2;
      let expected = 0.2;
      let activeSteps = 0;
      for (let i = 0; i < 24; i++) {
        if (expected > 0) activeSteps++;
        expected += (0 - expected) * ease;
        if (expected < 0.0001) expected = 0;
        const time = i * sec;
        const wave = Math.sin(time * 2 * Math.PI * breathHz);
        const amount = layer.update(state, 1, sec, time, false);
        exact =
          Object.is(amount, expected * wave * breathZoom) &&
          Object.is(layer.pressure, expected) &&
          exact;
      }
      return {
        idleCalls,
        decayingCalls: count,
        activeSteps,
        exact,
        settled: layer.pressure,
      };
    } finally {
      Math.exp = original;
      layer.pressure = oldPressure;
      layer.soundWait = oldSound;
    }
  }, presets.director);
  expect(result.exact).toBe(true);
  expect(result.activeSteps).toBeGreaterThan(0);
  expect(result.settled).toBe(0);
  expect(result.idleCalls).toBe(0);
  expect(result.decayingCalls).toBe(result.activeSteps);
});
