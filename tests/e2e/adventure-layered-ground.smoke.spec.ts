import { launchAdventure } from "./launch";
import { button } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("Adventure paints layered snow, ice and burn edges using only one level read per corner", async ({ page }) => {
  await page.goto("/");
  await launchAdventure(page);
  await page.waitForFunction(() => Boolean(Reflect.get(window, "Phaser")));
  await page.evaluate(() => {
    const systems = Reflect.get(window, "Phaser").Scenes.Systems.prototype;
    const step = systems.step;
    systems.step = function (...args: unknown[]) {
      const ground = this.scene.view?.scenery?.view?.terrain;
      if (ground?.dirty) Reflect.set(window, "layeredGround", ground);
      return step.apply(this, args);
    };
  });
  await button(page, "New Game").click();
  await page.waitForFunction(() => Boolean(Reflect.get(window, "layeredGround")));
  const result = await page.evaluate(() => {
    const ground = Reflect.get(window, "layeredGround");
    const original = ground.levelAt;
    let calls = 0;
    ground.levelAt = function (...args: unknown[]) {
      calls++;
      return original.apply(this, args);
    };
    const inspect = (surfaces: string[]) => {
      for (const [i, surface] of surfaces.entries()) {
        const tx = 22 + i % 2;
        const ty = 24 + Math.floor(i / 2);
        ground.apply({ type: "element.changed", x: tx * 16 + 8, y: ty * 16 + 8, payload: { tx, ty, surface } });
      }
      const dirty = [...ground.dirty] as number[];
      const rawSample = (x: number, y: number) => original.call(ground, x, y);
      const expected = dirty.map((cell) => {
        const x = cell % ground.dualWidth;
        const y = Math.floor(cell / ground.dualWidth);
        const levels = [rawSample(x - 1, y - 1), rawSample(x, y - 1), rawSample(x - 1, y), rawSample(x, y)];
        return [0, 1, 2].map((i) => {
          const mask = levels.reduce((acc, level, k) => acc | (level > i ? 8 >> k : 0), 0);
          return mask ? i * 16 + mask : null;
        });
      });
      calls = 0;
      ground.flush();
      const actual = dirty.map((cell) => ground.layers.map((layer) =>
        layer.getTileAt(cell % ground.dualWidth, Math.floor(cell / ground.dualWidth))?.index ?? null,
      ));
      return { count: dirty.length, calls, equal: JSON.stringify(expected) === JSON.stringify(actual) };
    };
    try {
      return [
        inspect(["burning", "melted", "frost", "burning"]),
        inspect(["clear", "clear", "clear", "clear"]),
      ];
    } finally {
      ground.levelAt = original;
    }
  });
  expect(result).toEqual([
    { count: 9, calls: 36, equal: true },
    { count: 9, calls: 36, equal: true },
  ]);
});
