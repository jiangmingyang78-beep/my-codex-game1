import type { Page } from "@playwright/test";
import { type AdventureSceneImage, button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

async function enterBog(page: Page, weather: string) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await restore(page, {
    camp: 3,
    elapsed: 40,
    weather,
    hero: { x: 1672, y: 392, light: 100, invulnerableSec: 40 },
  }, false);
  await page.evaluate(() => {
    const factory = Reflect.get(window, "Phaser").GameObjects
      .GameObjectFactory.prototype;
    const original = factory.image;
    factory.image = function (...args: unknown[]) {
      const animal = original.apply(this, args);
      if (args[2] === "sootgold-salamander:still")
        Reflect.set(window, "sootgoldSalamander", animal);
      return animal;
    };
  });
  await button(page, "Continue Game").click();
  await expect(page.locator("[data-hud-clock]")).toContainText("Shadowed Frost Bog", { timeout: 20_000 });
}

const info = (page: Page) => page.evaluate(() => {
  const animal: AdventureSceneImage | undefined = Reflect.get(window, "sootgoldSalamander");
  if (!animal?.scene) return null;
  const camera = animal.scene.cameras.main;
  return {
    name: animal.name,
    x: animal.x,
    y: animal.y,
    pose: animal.texture.key,
    visible: camera.worldView.contains(animal.x, animal.y) && animal.willRender(camera),
    interactive: Boolean(animal.body || animal.input),
  };
});

test("Sootgold Salamander moves only its tail in bog fog and resets in reduced motion", async ({ page }) => {
  await enterBog(page, "freezing_fog");
  const still = {
    name: "Sootgold Salamander", x: 1672, y: 380.8,
    pose: "sootgold-salamander:still", visible: true, interactive: false,
  };
  await expect.poll(() => info(page)).toEqual(still);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect.poll(() => info(page), { timeout: 9000 }).toEqual({ ...still, pose: "sootgold-salamander:tail" });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(() => info(page)).toEqual(still);
  await button(page, "Pause").click();
  await button(page, "Save progress").click();
  await expect(page.getByText("Progress saved.", { exact: true })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("emberwood-torch:run:v1"))).not.toMatch(/sootgold[- ]salamander/i);
});

test("Sootgold Salamander shelters out of sight in a blizzard", async ({ page }) => {
  await enterBog(page, "blizzard");
  await expect.poll(() => info(page)).toMatchObject({ name: "Sootgold Salamander", visible: false });
});
