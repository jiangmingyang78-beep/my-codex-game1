import type {
  EnemyState,
  StepInputState,
} from "../../src/frontend/src/core/types";
import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

const label = "Guard broken: Old Mill Overseer · Takes ×1.6 damage for 3 s";

test("a landed perfect counter names the vulnerable boss and its actual window", async ({
  page,
}) => {
  await restore(
    page,
    {
      camp: 3,
      elapsed: 74,
      weather: "clear",
      changes: { old_mill_gate: { opened: true } },
      hero: { x: 1216, y: 392, facingX: 1, facingY: 0, invulnerableSec: 40 },
    },
    false,
  );
  await page.evaluate(() => {
    const report = {
      ready: false,
      perfect: false,
      guard: [] as {
        enemyId: string;
        damageMultiplier: number;
        durationSec: number;
      }[],
      phase: "",
      text: "",
      painted: "",
    };
    Reflect.set(window, "guardBreakReport", report);
    const factory = Reflect.get(window, "Phaser").GameObjects.GameObjectFactory
      .prototype;
    const text = factory.text;
    factory.text = function (
      x: number,
      y: number,
      value: string,
      ...rest: unknown[]
    ) {
      const visual = text.call(this, x, y, value, ...rest);
      if (typeof value === "string" && value.startsWith("Guard broken")) {
        report.text = value;
      }
      return visual;
    };
    const paint = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (...args) {
      if (args[0].startsWith("Guard broken") || args[0].startsWith("Takes ×")) {
        report.painted += `${args[0]} `;
      }
      return paint.apply(this, args);
    };
    const systems = Reflect.get(window, "Phaser").Scenes.Systems.prototype;
    const step = systems.step;
    const observed = new WeakSet();
    systems.step = function (...args: unknown[]) {
      const session = this.scene.session;
      if (session && !observed.has(session)) {
        observed.add(session);
        const advance = session.advance;
        session.advance = function (
          dt: number,
          input: StepInputState,
          ...rest: unknown[]
        ) {
          const hero = this.state.hero;
          const boss = (
            Object.values(this.state.enemiesById) as EnemyState[]
          ).find(({ enemyId, hp }) => enemyId === "mill_overseer" && hp > 0);
          if (boss) report.ready = true;
          if (
            boss &&
            report.guard.length === 0 &&
            (input.dashPressed || report.perfect)
          ) {
            // Stage the real boss's final guard window, not the event or combat outcome.
            Object.assign(boss, {
              x: hero.x + (input.attackPressed ? 36 : 24),
              y: hero.y,
              dirX: -1,
              dirY: 0,
              aimX: hero.x,
              aimY: hero.y,
              phase: "windup",
              phaseSec: 0.1,
              bossFsm: {
                phase: "windup",
                tier: 1,
                remainingSec: 0.1,
                durationSec: 0.62,
                cycle: 1,
                segment: 0,
                striking: false,
                parryMask: 0,
                profile: 0,
              },
            });
          }
          const result = advance.call(this, dt, input, ...rest);
          for (const { type, payload } of result.events) {
            if (type === "combat.riposte_armed" && payload.perfect)
              report.perfect = true;
            if (type !== "enemy.guard_broken") continue;
            report.guard.push({
              enemyId: payload.enemyId,
              durationSec: payload.durationSec,
              damageMultiplier: payload.damageMultiplier,
            });
            report.phase = boss?.bossFsm?.phase ?? "";
          }
          return result;
        };
      }
      return step.apply(this, args);
    };
  });

  const report = () =>
    page.evaluate(() => Reflect.get(window, "guardBreakReport"));
  await button(page, "Continue Game").click();
  await expect
    .poll(async () => (await report()).ready, { timeout: 15_000 })
    .toBe(true);
  await page.keyboard.down("Shift");
  try {
    await expect.poll(async () => (await report()).perfect).toBe(true);
  } finally {
    await page.keyboard.up("Shift");
  }
  await page.keyboard.down("Space");
  try {
    await expect.poll(async () => (await report()).guard.length).toBe(1);
  } finally {
    await page.keyboard.up("Space");
  }
  expect((await report()).guard).toEqual([
    { enemyId: "mill_overseer", durationSec: 3, damageMultiplier: 1.6 },
  ]);
  expect((await report()).phase).toBe("staggered");
  await expect.poll(async () => (await report()).text).toBe(label);
  await expect
    .poll(async () => (await report()).painted)
    .toContain("Guard broken: Old Mill Overseer");
});
