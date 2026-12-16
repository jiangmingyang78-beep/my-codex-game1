import { launchAdventure } from "./launch";
import { createHash } from "node:crypto";
import { button } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

for (const reducedMotion of [false, true]) {
  test(`Adventure blizzard retains exact lightning geometry through the fade (${reducedMotion ? "reduced" : "normal"} motion)`, async ({
    page,
  }) => {
    await page.emulateMedia({
      reducedMotion: reducedMotion ? "reduce" : "no-preference",
    });
    await page.goto("/");
    await launchAdventure(page);
    await expect
      .poll(() => page.evaluate(() => Boolean(Reflect.get(window, "Phaser"))))
      .toBe(true);
    await page.evaluate(() => {
      const proto = Reflect.get(window, "Phaser").Scenes.Systems.prototype;
      const step = proto.step;
      proto.step = function (...args: unknown[]) {
        if (this.scene.view?.atmosphere?.lightning)
          Reflect.set(window, "lightningTestView", this.scene.view);
        return step.apply(this, args);
      };
    });
    await button(page, "New Game").click();
    await expect
      .poll(() =>
        page.evaluate(() => Boolean(Reflect.get(window, "lightningTestView"))),
      )
      .toBe(true);
    const measured = await page.evaluate(() => {
      const view = Reflect.get(window, "lightningTestView");
      const { lightning } = view.atmosphere;
      const { graphics, camera } = lightning;
      const show = graphics.setVisible;
      const clear = graphics.clear;
      let writes = 0;
      let redraws = 0;
      graphics.clear = function () {
        redraws++;
        return clear.call(this);
      };
      graphics.setVisible = function (next: boolean) {
        writes++;
        return show.call(this, next);
      };
      const random = Math.random;
      Math.random = () => 0.5;
      try {
        camera.setZoom(2);
        camera.setSize(800, 450);
        const check = (
          elapsed: number,
          weather = "blizzard",
          playing = true,
        ) => {
          lightning.sync(playing, elapsed, "night", weather);
          return {
            visible: graphics.visible,
            x: graphics.x,
            y: graphics.y,
            commands: graphics.visible ? [...graphics.commandBuffer] : [],
          };
        };
        for (let i = 0; i < 24; i++) check(i / 60, "clear");
        const clearWrites = writes;
        const timeline = [
          check(100),
          check(106.99),
          check(107),
          check(107.08),
          check(107.17),
          check(124.99),
          check(125),
          check(125.08),
        ];
        camera.setZoom(1.5);
        camera.setSize(960, 540);
        timeline.push(
          check(125.1),
          check(125.2),
          check(140, "blizzard", false),
          check(143),
          check(143.08),
          check(143.1, "clear"),
        );
        return { clearWrites, totalWrites: writes, redraws, timeline };
      } finally {
        Math.random = random;
        graphics.setVisible = show;
        graphics.clear = clear;
      }
    });
    expect(measured.timeline.map((frame) => frame.visible)).toEqual([
      false,
      false,
      true,
      true,
      false,
      false,
      true,
      true,
      true,
      false,
      false,
      true,
      true,
      false,
    ]);
    const digest = createHash("sha256")
      .update(JSON.stringify(measured.timeline))
      .digest("hex");
    expect(digest).toBe(
      reducedMotion
        ? "b2cbb70147315f707040d14a0d9bfa2fd823161f192473032e28e1623bba3bb6"
        : "da945dc4ca66f841bc511f021b95b5e0097c85eccfd4bfe0d07d75070c220752",
    );
    console.log({
      reducedMotion,
      digest,
      clearWrites: measured.clearWrites,
      totalWrites: measured.totalWrites,
      redraws: measured.redraws,
    });
    const pristine = process.env.EMBERWOOD_LIGHTNING_MEASURE === "pristine";
    expect(measured.clearWrites).toBe(pristine ? 24 : 0);
    expect(measured.totalWrites).toBe(pristine ? 38 : 6);
    expect(measured.redraws).toBe(reducedMotion && !pristine ? 4 : 7);
  });
}
