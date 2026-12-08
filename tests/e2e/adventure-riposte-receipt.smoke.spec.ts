import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

const scenarios = [
  {
    name: "ordinary Torchlight",
    light: 40,
    gain: 5,
    label: "Riposte landed! Torchlight +5",
  },
  {
    name: "below display precision",
    light: 99.8,
    gain: 0.2,
    label: "Riposte landed!",
  },
  { name: "full Torchlight", light: 100, gain: 0, label: "Riposte landed!" },
  { name: "no enemy in range", light: 40, gain: 0, label: null },
];

for (const { name, light, gain, label } of scenarios) {
  test(`a real Ember Riposte gives the right feedback with ${name}`, async ({
    page,
  }) => {
    await restore(
      page,
      {
        camp: 3,
        elapsed: 40,
        weather: "clear",
        inventory: { iron_buckler: 1 },
        hero: {
          x: 2576,
          y: 472,
          facingX: 1,
          facingY: 0,
          hp: 6,
          light,
          invulnerableSec: 0,
        },
      },
      false,
    );
    await page.evaluate(
      ({ miss, light }) => {
        const paint = CanvasRenderingContext2D.prototype.fillText;
        const feedback = new Set<string>();
        CanvasRenderingContext2D.prototype.fillText = function (...args) {
          if (args[0].startsWith("Riposte landed!")) feedback.add(args[0]);
          return paint.apply(this, args);
        };
        const state = {
          armed: false,
          blockedHealth: 0,
          strikes: [] as { hits: number; gain: number }[],
          framesAfterStrike: 0,
          feedback,
        };
        Reflect.set(window, "riposteReceipt", state);
        const systems = Reflect.get(window, "Phaser").Scenes.Systems.prototype;
        const step = systems.step;
        const observed = new WeakSet();
        systems.step = function (...args: unknown[]) {
          const session = this.scene.session;
          if (session && !observed.has(session)) {
            const advance = session.advance;
            observed.add(session);
            session.advance = function (...input: unknown[]) {
              // Clamp only the fixture before the strike; Ice Gorge weather can drain light while we wait for the block.
              if (state.armed && state.strikes.length === 0) {
                this.state.hero.light = light;
              }
              const output = advance.apply(this, input);
              for (const { type, payload } of output.events) {
                if (
                  type === "combat.riposte_armed" &&
                  payload.trigger === "buckler_block"
                ) {
                  state.armed = true;
                  state.blockedHealth = this.state.hero.hp;
                  if (miss) {
                    // Move the enemies out of reach after a genuine block, not the hero or the strike.
                    for (const enemy of Object.values(
                      this.state.enemiesById,
                    ) as {
                      x: number;
                    }[]) {
                      enemy.x += 400;
                    }
                  }
                }
                if (type === "combat.riposte_strike") {
                  state.strikes.push({
                    hits: payload.hitCount,
                    gain: payload.lightRestored,
                  });
                }
              }
              return output;
            };
          }
          const result = step.apply(this, args);
          if (state.strikes.length > 0) state.framesAfterStrike++;
          return result;
        };
      },
      { miss: label === null, light },
    );
    await button(page, "Continue Game").click();
    const read = () =>
      page.evaluate(() => {
        const { feedback, ...state } = Reflect.get(window, "riposteReceipt");
        return { ...state, feedback: [...feedback] };
      });
    await expect
      .poll(async () => (await read()).armed, {
        timeout: 18_000,
        intervals: [30, 45, 65],
      })
      .toBe(true);
    await page.keyboard.down("Space");
    let strike: { hits: number; gain: number };
    try {
      await expect.poll(async () => (await read()).strikes.length).toBe(1);
      [strike] = (await read()).strikes;
    } finally {
      await page.keyboard.up("Space");
    }
    expect((await read()).blockedHealth).toBe(6);
    expect(strike.hits).toBe(label === null ? 0 : 1);
    expect(strike.gain).toBeCloseTo(gain, 5);
    if (label) {
      await expect.poll(async () => (await read()).feedback).toEqual([label]);
    } else {
      await expect
        .poll(async () => (await read()).framesAfterStrike)
        .toBeGreaterThan(12);
      expect((await read()).feedback).toEqual([]);
    }
  });
}
