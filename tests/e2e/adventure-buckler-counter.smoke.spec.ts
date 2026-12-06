import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("the Buckler describes the follow-up attack and a real block readies it", async ({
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
        light: 75,
        invulnerableSec: 0,
      },
    },
    false,
  );
  await page.evaluate(() => {
    const systems = Reflect.get(window, "Phaser").Scenes.Systems.prototype;
    const step = systems.step;
    const observed = new WeakSet();
    const history: { kind: string; detail: unknown; hp: number }[] = [];
    Reflect.set(window, "bucklerHistory", history);
    systems.step = function (...args: unknown[]) {
      const session = this.scene.session;
      if (session && !observed.has(session)) {
        const advance = session.advance;
        observed.add(session);
        session.advance = function (...input: unknown[]) {
          const output = advance.apply(this, input);
          for (const event of output.events) {
            if (
              event.type === "combat.riposte_armed" ||
              event.type === "combat.riposte_strike"
            ) {
              history.push({
                kind: event.type,
                detail: event.payload,
                hp: this.state.hero.hp,
              });
            }
          }
          return output;
        };
      }
      return step.apply(this, args);
    };
  });
  await button(page, "Continue Game").click();
  const badge = button(page, "Wrought-Iron Buckler");
  const guidance =
    "Automatically blocks one enemy attack while carried, then recharges in 14 seconds. If Ember Riposte is ready after a block, attack to counter.";
  await expect(badge).toHaveAccessibleDescription(
    new RegExp(guidance.replaceAll(".", "\\.")),
    { timeout: 20_000 },
  );
  const history = () =>
    page.evaluate(() => Reflect.get(window, "bucklerHistory"));
  await expect
    .poll(history, { timeout: 18_000, intervals: [35, 55, 75] })
    .toEqual([
      expect.objectContaining({
        kind: "combat.riposte_armed",
        hp: 6,
        detail: expect.objectContaining({
          trigger: "buckler_block",
          durationSec: 1.4,
        }),
      }),
    ]);
  await page.keyboard.down("Space");
  try {
    await expect.poll(history).toContainEqual(
      expect.objectContaining({
        kind: "combat.riposte_strike",
        detail: expect.objectContaining({ hitCount: 1, lightRestored: 5 }),
      }),
    );
  } finally {
    await page.keyboard.up("Space");
  }
  await expect(badge).toHaveAccessibleDescription(/Cool \d+ s/);
});
