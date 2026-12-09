import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("the live Cinder Husk card updates terrain resistance in Stage IV", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await restore(
    page,
    {
      elapsed: 40,
      weather: "clear",
      camp: 3,
      hero: { x: 1416, y: 488, hp: 6, light: 100, invulnerableSec: 25 },
    },
    false,
  );
  await page.evaluate(() => {
    const proto = Reflect.get(window, "Phaser").Scenes.Systems.prototype;
    const step = proto.step;
    proto.step = function (...args: unknown[]) {
      if (this.scene.session?.state.enemiesById.mill_cinder_husk)
        Reflect.set(window, "resistanceInspectionScene", this.scene);
      return step.apply(this, args);
    };
  });
  await button(page, "Continue Game").click();
  await expect
    .poll(() =>
      page.evaluate(() =>
        Boolean(Reflect.get(window, "resistanceInspectionScene")),
      ),
    )
    .toBe(true);
  const pointer = await page.evaluate(() => {
    const scene = Reflect.get(window, "resistanceInspectionScene");
    const enemy = scene.session.state.enemiesById.mill_cinder_husk;
    // Hold the real encounter actor in view so the open card can be read twice.
    enemy.phase = "recovery";
    enemy.phaseSec = 50;
    enemy.cooldownSec = 50;
    const camera = scene.cameras.main;
    const canvas = scene.game.canvas as HTMLCanvasElement;
    const lo = camera.getWorldPoint(0, 0);
    const hi = camera.getWorldPoint(canvas.width, canvas.height);
    const bounds = canvas.getBoundingClientRect();
    return {
      x: bounds.left + (bounds.width * (enemy.x - lo.x)) / (hi.x - lo.x),
      y: bounds.top + (bounds.height * (enemy.y - 5 - lo.y)) / (hi.y - lo.y),
    };
  });
  await page.mouse.move(pointer.x, pointer.y);
  await page.keyboard.press("F1");
  const inspector = page.getByRole("complementary", { name: "World details" });
  await expect(inspector.getByRole("heading")).toHaveText("Cinder Husk");
  const resistance = inspector
    .getByText("Terrain resistance", { exact: true })
    .locator("xpath=following-sibling::dd[1]");
  await expect(resistance).toHaveText("Burn immune");
  const hud = page.locator("[data-hud-ink]");
  for (const name of [
    "1 · Faded Verdant",
    "2 · Severed Azure",
    "3 · Snuffed Crimson",
    "4 · Return to Ink",
  ]) {
    const label = hud.getByText(name, { exact: true });
    await expect
      .poll(
        async () => {
          if (await label.isVisible()) return true;
          await page.keyboard.press("c", { delay: 65 });
          return label.isVisible();
        },
        { timeout: 9000, intervals: [120] },
      )
      .toBe(true);
  }
  await expect(resistance).toHaveText("Bypassed in Stage IV");
  await page.keyboard.press("v", { delay: 65 });
  await expect(hud.getByText("0 · Natural")).toBeVisible();
  await expect(resistance).toHaveText("Burn immune");
});
