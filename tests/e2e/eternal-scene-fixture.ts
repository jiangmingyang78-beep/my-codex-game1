import type { Page } from "@playwright/test";

export async function observeEternalScene(page: Page) {
  await page.waitForFunction(() => Boolean(Reflect.get(window, "Phaser")));
  await page.evaluate(() => {
    const systems = Reflect.get(window, "Phaser").Scenes.Systems.prototype;
    const step = systems.step;
    systems.step = function (...args: unknown[]) {
      if (this.scene.session?.eternal) Reflect.set(window, "eternalTestScene", this.scene);
      return step.apply(this, args);
    };
  });
}

export async function advanceEternalScene(page: Page, durationMs: number) {
  await page.waitForFunction(() => Boolean(Reflect.get(window, "eternalTestScene")));
  await page.evaluate((duration) => {
    const scene = Reflect.get(window, "eternalTestScene");
    // Run the real scene update with regular frame deltas, independent of rendering FPS.
    for (let elapsed = 0; elapsed < duration; elapsed += 50) {
      scene.update(performance.now(), 50);
    }
  }, durationMs);
}
