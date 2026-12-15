import { adventure, button } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("Adventure impact sprites keep their fade and skip redundant visibility writes", async ({
  page,
}) => {
  await page.goto("/");
  await adventure(page).click();
  await page.waitForFunction(() => Boolean(Reflect.get(window, "Phaser")));
  await page.evaluate(() => {
    const proto = Reflect.get(window, "Phaser").Scenes.Systems.prototype;
    const step = proto.step;
    proto.step = function (...args: unknown[]) {
      const pool = this.scene.view?.entities?.enemies?.impacts;
      if (pool) Reflect.set(window, "enemyImpactPoolProbe", pool);
      return step.apply(this, args);
    };
  });
  await button(page, "New Game").click();
  await page.waitForFunction(() =>
    Boolean(Reflect.get(window, "enemyImpactPoolProbe")),
  );

  const result = await page.evaluate(() => {
    const pool = Reflect.get(window, "enemyImpactPoolProbe");
    pool.update(3);
    const spray = () => pool.spray(440, 400, 1, 0);
    const stain = () => pool.stain(440, 400);
    spray();
    stain();
    const slots = (group: "drops" | "stains") =>
      pool[group].filter((slot: { life: number }) => slot.life > 0);
    const drops = slots("drops");
    const stains = slots("stains");
    const active = [...drops, ...stains];
    const original = active.map(({ image }) => image.setVisible);
    let touches = 0;
    let transitions = 0;
    const paint = () =>
      active.map(({ image }) => [
        image.x,
        image.y,
        image.alpha,
        image.scaleX,
        image.scaleY,
        image.rotation,
        image.visible,
      ]);
    for (let i = 0; i < active.length; i++) {
      active[i].image.setVisible = function (show: boolean) {
        touches++;
        if (this.visible !== show) transitions++;
        return original[i].call(this, show);
      };
    }
    try {
      const first = paint();
      const traces = [first];
      for (let i = 0; i < 24; i++) {
        pool.update(0.008);
        traces.push(paint());
      }
      const steady = touches;
      pool.update(0.04);
      const dropsExpired = drops.every(
        ({ image }: { image: { visible: boolean } }) => !image.visible,
      );
      const stainsRemain = stains.every(
        ({ image }: { image: { visible: boolean } }) => image.visible,
      );
      pool.update(3);
      const allExpired = active.every(({ image }) => !image.visible);
      traces.push(paint());
      const expiredWrites = touches - steady;
      const expireTransitions = transitions;
      for (let i = 0; i < 10; i++) spray();
      for (let i = 0; i < 8; i++) stain();
      const reused = active.every(({ image }) => image.visible);
      pool.update(3);
      return {
        traces,
        steady,
        expiredWrites,
        expireTransitions,
        dropsExpired,
        stainsRemain,
        allExpired,
        reused,
      };
    } finally {
      for (let i = 0; i < active.length; i++)
        active[i].image.setVisible = original[i];
    }
  });
  const { createHash } = await import("node:crypto");
  const digest = createHash("sha256")
    .update(JSON.stringify(result.traces))
    .digest("hex");
  expect(digest).toBe(
    "c539183d81b9786446588182e36dac8803433a4535a39e40157fddd89bbc435a",
  );
  expect(result.dropsExpired).toBe(true);
  expect(result.stainsRemain).toBe(true);
  expect(result.allExpired).toBe(true);
  expect(result.reused).toBe(true);
  expect(result.expireTransitions).toBe(8);
  expect(result.expiredWrites).toBe(8);
  expect(result.steady).toBe(0);
});
