import { adventure, button } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("Adventure boss pointer reuses its screen transform until the camera changes", async ({ page }) => {
  await page.goto("/");
  await adventure(page).click();
  await expect.poll(() => page.evaluate(() => Boolean(Reflect.get(window, "Phaser"))))
    .toBe(true);
  await page.evaluate(() => {
    const proto = Reflect.get(window, "Phaser").Scenes.Systems.prototype;
    const step = proto.step;
    proto.step = function (...args: unknown[]) {
      if (this.scene.view?.combatFeel?.markers)
        Reflect.set(window, "bossMarkerScene", this.scene);
      return step.apply(this, args);
    };
  });
  await button(page, "New Game").click();
  await expect.poll(() => page.evaluate(() => Boolean(Reflect.get(window, "bossMarkerScene"))))
    .toBe(true);
  const result = await page.evaluate(() => {
    const scene = Reflect.get(window, "bossMarkerScene");
    const cam = scene.cameras.main;
    const markers = scene.view.combatFeel.markers;
    const graphics = markers.pointerG;
    const position = graphics.setPosition;
    const scale = graphics.setScale;
    const counts = { position: 0, scale: 0 };
    graphics.setPosition = function (...args: number[]) {
      counts.position++;
      return position.apply(this, args);
    };
    graphics.setScale = function (...args: number[]) {
      counts.scale++;
      return scale.apply(this, args);
    };

    const draw = (offscreen: boolean) => {
      const { centerX, centerY } = cam.worldView;
      const boss = {
        enemyId: "mill_overseer",
        hp: 10,
        x: offscreen ? cam.worldView.right + 80 : centerX,
        y: centerY,
      };
      markers.syncBossPointers({ enemiesById: { overseer: boss } }, scene.session.sys);
      return [...graphics.commandBuffer];
    };
    const transform = () => [graphics.x, graphics.y, graphics.scaleX, graphics.scaleY];
    try {
      cam.setSize(800, 450);
      cam.setZoom(2);
      const initial = draw(true);
      counts.position = 0;
      counts.scale = 0;
      let stable = true;
      for (let i = 0; i < 24; i++)
        stable &&= JSON.stringify(draw(true)) === JSON.stringify(initial);
      const unchanged = { ...counts };
      cam.setZoom(1.25);
      const newZoom = draw(true);
      const zoom = { counts: { ...counts }, transform: transform() };
      cam.setSize(960, 540);
      draw(true);
      const resized = { counts: { ...counts }, transform: transform() };
      return { stable, unchanged, zoom, resized, zoomCommandsEqual: JSON.stringify(initial) === JSON.stringify(newZoom),
        visible: initial.length, onScreen: draw(false).length, afterReturn: draw(true).length };
    } finally {
      graphics.setPosition = position;
      graphics.setScale = scale;
    }
  });
  expect(result.visible).toBeGreaterThan(0);
  expect(result.stable).toBe(true);
  expect(result.zoomCommandsEqual).toBe(true);
  expect(result.unchanged).toEqual({ position: 0, scale: 0 });
  expect(result.zoom).toEqual({ counts: { position: 0, scale: 1 }, transform: [400, 225, 0.8, 0.8] });
  expect(result.resized).toEqual({ counts: { position: 1, scale: 1 }, transform: [480, 270, 0.8, 0.8] });
  expect(result.onScreen).toBe(0);
  expect(result.afterReturn).toBeGreaterThan(0);
});
