import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("An early dash against the Coal Shade shows the actual posture penalties", async ({
  page,
}) => {
  await restore(
    page,
    {
      camp: 3,
      elapsed: 40,
      weather: "clear",
      hero: { x: 2576, y: 472, facingX: 1, facingY: 0, hp: 6, light: 100 },
    },
    false,
  );
  await page.evaluate(() => {
    const Phaser = Reflect.get(window, "Phaser");
    const systems = Phaser.Scenes.Systems.prototype;
    const step = systems.step;
    const states = new WeakSet();
    const probe = {
      earlyTell: 0,
      dashInput: 0,
      breaks: [] as number[],
      labels: [] as string[],
    };
    Reflect.set(window, "postureWarning", probe);
    const text = Phaser.GameObjects.Text.prototype;
    const setText = text.setText;
    text.setText = function (...args: unknown[]) {
      if (typeof args[0] === "string" && args[0].includes("Posture broken"))
        probe.labels.push(args[0]);
      return setText.apply(this, args);
    };
    const shift = (type: "keydown" | "keyup") =>
      window.dispatchEvent(
        new KeyboardEvent(type, {
          key: "Shift",
          code: "ShiftLeft",
          keyCode: 16,
          bubbles: true,
        }),
      );
    systems.step = function (...args: unknown[]) {
      const session = this.scene.session;
      if (session && !states.has(session)) {
        states.add(session);
        const advance = session.advance;
        session.advance = function (...args: unknown[]) {
          const output = advance.apply(this, args);
          const input = args[1] as { dashPressed?: boolean };
          if (input.dashPressed && probe.earlyTell && !probe.dashInput) {
            probe.dashInput++;
            shift("keyup");
          }
          for (const { type, payload } of output.events)
            if (type === "combat.posture_broken")
              probe.breaks.push(payload.damageMultiplier);
          const shade = Object.values(this.state.enemiesById).find(
            (foe) =>
              Reflect.get(foe as object, "spawnId") === "ice_gorge_shade",
          ) as { phase: string; phaseSec: number } | undefined;
          if (
            !probe.earlyTell &&
            shade?.phase === "windup" &&
            shade.phaseSec > 0.4
          ) {
            probe.earlyTell = shade.phaseSec;
            shift("keydown");
          }
          return output;
        };
      }
      return step.apply(this, args);
    };
  });
  await button(page, "Continue Game").click();
  const read = () => page.evaluate(() => Reflect.get(window, "postureWarning"));
  await expect
    .poll(async () => (await read()).earlyTell, { timeout: 18_000 })
    .toBeGreaterThan(0.4);
  await expect.poll(async () => (await read()).dashInput).toBe(1);
  await expect.poll(async () => (await read()).breaks).toEqual([1.3]);
  await expect
    .poll(async () => (await read()).labels)
    .toContain("Posture broken · Dash unavailable · +30% damage taken");
});
