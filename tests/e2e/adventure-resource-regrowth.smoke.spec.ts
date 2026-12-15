import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

for (const node of [
  { item: "Wood", x: 200, y: 344, renews: true },
  { item: "Stone", x: 136, y: 280, renews: false },
]) {
  test(`F1 explains regrowth after gathering ${node.item}`, async ({ page }) => {
    await restore(page, {
      elapsed: 438,
      weather: "clear",
      hero: {
        x: node.x + 12, y: node.y + 11,
        light: 90, hunger: 60, invulnerableSec: 45,
      },
      inventory: { wood: 1, stone: 1 },
    }, false);
    await page.evaluate(() => {
      const systems = Reflect.get(window, "Phaser").Scenes.Systems.prototype;
      const step = systems.step;
      systems.step = function (...args: unknown[]) {
        if (this.scene.session && this.scene.cameras.main)
          Reflect.set(window, "resourceScene", this.scene);
        return step.apply(this, args);
      };
    });
    await button(page, "Continue Game").click();
    const collect = page.getByRole("button", { name: new RegExp(`Collect ${node.item}`) }).first();
    await expect(collect).toBeVisible();
    const point = await page.evaluate(({ x, y }) => {
      const scene = Reflect.get(window, "resourceScene");
      const canvas = scene.game.canvas as HTMLCanvasElement;
      const camera = scene.cameras.main;
      const lo = camera.getWorldPoint(0, 0);
      const hi = camera.getWorldPoint(canvas.width, canvas.height);
      const bounds = canvas.getBoundingClientRect();
      return {
        x: bounds.left + (bounds.width * (x - lo.x)) / (hi.x - lo.x),
        y: bounds.top + (bounds.height * (y - lo.y)) / (hi.y - lo.y),
      };
    }, node);
    const details = page.getByRole("complementary", { name: "World details" });
    await page.mouse.move(point.x, point.y);
    await page.keyboard.press("F1");
    await expect(details.getByRole("heading")).toHaveText(node.item);
    await expect(details).toContainText("Ready to gather");
    await expect(details).toContainText(node.renews ? "Can regrow at dawn" : "Does not regrow");

    await page.keyboard.down("e");
    await expect(details).toContainText("Gathered");
    await page.keyboard.up("e");
    await expect(details).toContainText(node.renews ? "Can regrow at dawn" : "Does not regrow");
    await expect(page.getByText(/Day 2/).first()).toBeVisible({ timeout: 24000 });
    if (node.renews) {
      await expect(details).toContainText("Ready to gather");
      await expect(details).toContainText(node.renews ? "Can regrow at dawn" : "Does not regrow");
    } else {
      await expect(details).toContainText("Does not regrow");
    }
  });
}
