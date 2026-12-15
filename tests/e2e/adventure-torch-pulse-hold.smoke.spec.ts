import { adventure, button } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

for (const reducedMotion of ["no-preference", "reduce"] as const) {
  test("Torch stance ring keeps identical hold and fade graphics: " + reducedMotion, async ({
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
        if (this.scene.view?.torchStancePulse)
          Reflect.set(window, "torchPulseScene", this.scene);
        return step.apply(this, args);
      };
    });
    await button(page, "New Game").click();
    await page.waitForFunction(() => Boolean(Reflect.get(window, "torchPulseScene")));
    const result = await page.evaluate((reduced) => {
      const scene = Reflect.get(window, "torchPulseScene");
      const pulse = scene.view.torchStancePulse;
      const ring = pulse.ring;
      const baseline = scene.add.graphics().setVisible(false);
      const clear = ring.clear;
      let draws = 0;
      ring.clear = function () { draws++; return clear.call(this); };
      function expected(color: number, reach: number, alpha: number, age: number) {
        const expand = 1 - (1 - Math.min(1, age / 0.08)) ** 3;
        const fade = Math.max(0, (age - (0.08 + 0.05)) / 0.17);
        const radius = reduced ? 11 : 7 + (reach - 7) * expand;
        const opacity = alpha * (1 - fade * fade) * (reduced ? 0.6 : 1);
        baseline.clear().lineStyle(1.4, color, opacity).strokeEllipse(0, 0, radius * 2, radius);
        return JSON.stringify(baseline.commandBuffer) === JSON.stringify(ring.commandBuffer);
      }
      try {
        pulse.update(1);
        pulse.start("flare", 14, 20);
        let equal = ring.visible && ring.x === 14 && ring.y === 23;
        let age = 0;
        for (let i = 0; i < 4; i++) {
          age += 0.03;
          pulse.update(0.03);
          equal &&= expected(0xffb26b, 23, 0.58, age);
        }
        const holdDraws = draws;
        age += 0.03;
        pulse.update(0.03);
        equal &&= expected(0xffb26b, 23, 0.58, age);
        const fadeDraws = draws - holdDraws;
        pulse.update(1);
        const expired = !ring.visible && ring.commandBuffer.length === 0;
        pulse.start("dim", 36, 40);
        pulse.update(0.03);
        const relit = ring.visible && ring.y === 43 && expected(0xa8c5d5, 15, 0.42, 0.03);
        return { equal, holdDraws, fadeDraws, expired, relit };
      } finally {
        ring.clear = clear;
        baseline.destroy();
      }
    }, reducedMotion === "reduce");
    expect(result).toEqual({
      equal: true,
      holdDraws: reducedMotion === "reduce" ? 1 : 3,
      fadeDraws: 1,
      expired: true,
      relit: true,
    });
  });
}
