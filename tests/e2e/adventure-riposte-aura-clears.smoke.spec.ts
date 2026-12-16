import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

for (const reducedMotion of ["no-preference", "reduce"] as const) {
  test(`Riposte clears once when its real aura fades (${reducedMotion})`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion });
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
          light: 50,
          invulnerableSec: 0,
        },
      },
      false,
    );
    await page.evaluate(() => {
      const systems = Reflect.get(window, "Phaser").Scenes.Systems.prototype;
      const step = systems.step;
      const probe = {
        idle: -1,
        armed: false,
        peak: 0,
        strokeCircles: 0,
        fadeClears: -1,
        cleared: -1,
        after: -1,
      };
      Reflect.set(window, "riposteAuraProbe", probe);
      let clears = 0;
      systems.step = function (...args: unknown[]) {
        const { view, session } = this.scene;
        const motion = view?.combatMotion;
        const aura = motion?.riposte?.aura;
        if (!aura || !session || probe.after >= 0)
          return step.apply(this, args);
        const replayQuietFrames = () => {
          const previous = clears;
          for (let i = 0; i < 24; i++)
            motion.syncRiposteAura(session.state, 42 + i / 60);
          return clears - previous;
        };
        if (probe.idle < 0) {
          const clear = aura.clear;
          const strokeCircle = aura.strokeCircle;
          aura.clear = function (...input: unknown[]) {
            clears++;
            return clear.apply(this, input);
          };
          aura.strokeCircle = function (...input: unknown[]) {
            probe.strokeCircles++;
            return strokeCircle.apply(this, input);
          };
          const advance = session.advance;
          session.advance = function (...input: unknown[]) {
            const output = advance.apply(this, input);
            for (const { type, payload } of output.events)
              if (
                type === "combat.riposte_armed" &&
                payload.trigger === "buckler_block"
              )
                probe.armed = true;
            return output;
          };
          // Phaser Graphics can begin with setup commands.
          // Remove initial setup before measuring steady unarmed frames.
          motion.syncRiposteAura(session.state, 42);
          probe.idle = replayQuietFrames();
        }
        const previous = clears;
        const result = step.apply(this, args);
        const count = aura.commandBuffer.length;
        if (count > 0) probe.peak = Math.max(probe.peak, count);
        else if (probe.armed && probe.peak > 0) {
          probe.fadeClears = clears - previous;
          probe.cleared = count;
          probe.after = replayQuietFrames();
        }
        return result;
      };
    });
    await button(page, "Continue Game").click();
    const read = () =>
      page.evaluate(() => Reflect.get(window, "riposteAuraProbe"));
    await expect
      .poll(async () => (await read()).after, { timeout: 18_000 })
      .toBeGreaterThanOrEqual(0);
    const seen = await read();
    expect(seen).toMatchObject({
      idle: 0,
      armed: true,
      fadeClears: 1,
      cleared: 0,
      after: 0,
    });
    expect(seen.peak).toBeGreaterThan(0);
    if (reducedMotion === "reduce")
      expect(seen.strokeCircles).toBeGreaterThan(0);
    else expect(seen.strokeCircles).toBe(0);
  });
}
