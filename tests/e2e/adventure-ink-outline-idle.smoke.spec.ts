import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";
import { holdKey } from "./hold-key";

test("after restoring color, the actual ink outline turns off exactly once", async ({
  page,
}) => {
  await restore(
    page,
    {
      elapsed: 33,
      weather: "clear",
      hero: { x: 440, y: 408, light: 100, hp: 6 },
    },
    false,
  );
  await page.evaluate(() => {
    const factory = Reflect.get(window, "Phaser").GameObjects.GameObjectFactory
      .prototype;
    const image = factory.image;
    const probe = {
      active: 0,
      transition: 0,
      hidden: 0,
      idle: 0,
      idleWrites: 0,
    };
    Reflect.set(window, "inkOutlineProbe", probe);
    factory.image = function (...args: unknown[]) {
      const actor = image.apply(this, args);
      if (args[2] !== "shadow") return actor;
      const scene = actor.scene;
      const attach = () => {
        const entity = scene.view?.entities;
        if (!entity || entity.heroShadow !== actor) return;
        scene.events.off("postupdate", attach);
        const art = entity.heroArt;
        const sync = art.syncInkSovereignty;
        let armed = false;
        let off = false;
        let writes = 0;
        art.syncInkSovereignty = function (stage: number, ...args: unknown[]) {
          const before = writes;
          sync.apply(this, [stage, ...args]);
          const outline = this.outline as {
            visible: boolean;
            setVisible: (on: boolean) => unknown;
          }[];
          if (
            stage >= 3 &&
            outline.length === 4 &&
            outline.every((img) => img.visible)
          ) {
            probe.active = outline.length;
            if (!armed) {
              armed = true;
              for (const img of outline) {
                const setVisible = img.setVisible;
                img.setVisible = function (on: boolean) {
                  writes++;
                  return setVisible.call(this, on);
                };
              }
            }
          } else if (
            armed &&
            stage < 3 &&
            outline.every((img) => !img.visible)
          ) {
            probe.hidden = outline.length;
            if (!off) {
              off = true;
              probe.transition = writes - before;
            } else if (probe.idle < 24) {
              probe.idle++;
              probe.idleWrites += writes - before;
            }
          }
        };
      };
      scene.events.on("postupdate", attach);
      return actor;
    };
  });
  await button(page, "Continue Game").click();
  const hud = page.locator("[data-hud-ink]");
  await expect(hud.getByText("0 · Natural")).toBeVisible({ timeout: 20_000 });
  for (const value of [
    "1 · Faded Verdant",
    "2 · Severed Azure",
    "3 · Snuffed Crimson",
  ]) {
    const stage = hud.getByText(value, { exact: true });
    await expect(hud).toHaveAttribute("data-ink-shift-ready", "true");
    await holdKey(page, "KeyC", () => expect(stage).toBeVisible({ timeout: 7_000 }));
  }
  const read = () =>
    page.evaluate(() => Reflect.get(window, "inkOutlineProbe"));
  await expect.poll(async () => (await read()).active).toBe(4);
  // Avoid racing the last shift. Keep V down until the HUD confirms restoration.
  await expect(hud).toHaveAttribute("data-ink-shift-ready", "true");
  await holdKey(page, "KeyV", () => expect(hud).toContainText("0 · Natural"));
  const pristine = process.env.EMBERWOOD_PRISTINE_OUTLINE === "1";
  await expect.poll(read, { timeout: 12_000 }).toMatchObject({
    active: 4,
    transition: 4,
    hidden: 4,
    idle: 24,
    idleWrites: pristine ? 96 : 0,
  });
});
