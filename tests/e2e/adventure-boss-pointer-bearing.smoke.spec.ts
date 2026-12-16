import { adventure, button } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("Off-screen boss pointers normalize each bearing once", async ({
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
      if (this.scene.view?.combatFeel?.markers)
        Reflect.set(window, "bossBearingScene", this.scene);
      return step.apply(this, args);
    };
  });
  await button(page, "New Game").click();
  await expect
    .poll(() =>
      page.evaluate(() => Boolean(Reflect.get(window, "bossBearingScene"))),
    )
    .toBe(true);

  const result = await page.evaluate(() => {
    const scene = Reflect.get(window, "bossBearingScene");
    const cam = scene.cameras.main;
    const markers = scene.view.combatFeel.markers;
    const graphics = markers.pointerG;
    cam.setSize(800, 450);
    cam.setZoom(2);
    const { centerX, centerY } = cam.worldView;
    const boss = (dx: number, dy: number, hp = 10) => ({
      enemyId: "mill_overseer",
      hp,
      x: centerX + dx,
      y: centerY + dy,
    });
    const enemies = {
      east: boss(900, 160),
      northwest: boss(-800, -240),
      onScreen: boss(0, 0),
      defeated: boss(900, 160, 0),
    };

    const original = Math.hypot;
    let calls = 0;
    Math.hypot = (...args) => {
      const [dx, dy] = args;
      if ((dx === 900 && dy === 160) || (dx === -800 && dy === -240)) calls++;
      return original(...args);
    };
    try {
      const frames: string[] = [];
      for (let i = 0; i < 24; i++) {
        markers.syncBossPointers({ enemiesById: enemies }, scene.session.sys);
        frames.push(JSON.stringify(graphics.commandBuffer));
      }
      markers.syncBossPointers(
        { enemiesById: { onScreen: enemies.onScreen } },
        scene.session.sys,
      );
      const cleared = graphics.commandBuffer.length === 0;
      return { calls, frames, cleared };
    } finally {
      Math.hypot = original;
    }
  });
  expect(JSON.parse(result.frames[0])).toHaveLength(42);
  expect(new Set(result.frames).size).toBe(1);
  expect(result.cleared).toBe(true);
  expect(result.calls).toBe(48);
});
