import { launchAdventure } from "./launch";
import type { Page } from "@playwright/test";
import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

const prefKey = "emberwood-torch:feedback:v1";
async function openSettings(page: Page) {
  await button(page, "Pause").click();
  await page.locator("summary").filter({hasText: "Display and sound"}).click();
}

for (const enabled of [true, false]) {
  test(`Actual damage keeps normal gameplay with camera shake and hero flashes ${enabled ? "on" : "off"}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.addInitScript(({ key, enabled }) => {
      localStorage.setItem(key, JSON.stringify({shake: enabled, heroFlashes: enabled}));
    }, { key: prefKey, enabled });
    await restore(page, { hero: { hunger: 0, hungerDamageSec: 18.9, hp: 6 } }, false);
    await page.evaluate(() => {
      // Phaser is explicitly exposed by its browser entrypoint. Spy on the real renderer calls.
      const phaser = Reflect.get(window, "Phaser");
      const camera = phaser.Cameras.Scene2D.Camera.prototype;
      const sprite = phaser.GameObjects.Sprite.prototype;
      const counts = { shakes: 0, flashes: 0 };
      Reflect.set(window, "testFeedbackCalls", counts);
      const shake = camera.shake;
      const flash = sprite.setTintFill;
      camera.shake = function (...args: unknown[]) {
        counts.shakes++;
        return shake.apply(this, args);
      };
      sprite.setTintFill = function (this: { texture: { key: string } }, ...args: unknown[]) {
        const { key } = this.texture;
        if (args[0] === 0xffffff && (key.startsWith("hero_sheet:") || key.startsWith("hero:"))) counts.flashes++;
        return flash.apply(this, args);
      };
    });
    await button(page, "Continue Game").click();
    await expect(page.locator("[data-hud-stat-label]").filter({hasText: "Health"})).toContainText("Health 5", { timeout: 12_000 });
    const counts = await page.evaluate(() => Reflect.get(window, "testFeedbackCalls"));
    expect(counts.shakes > 0).toBe(enabled);
    expect(counts.flashes > 0).toBe(enabled);
  });
}

test("Larger HUD text actually changes gameplay typography and survives reload", async ({ page }) => {
  await restore(page, {});
  const stat = page.locator("[data-hud-stat-label]").first();
  const font = () => stat.evaluate(el => parseFloat(getComputedStyle(el).fontSize));
  const original = await font();
  await openSettings(page);
  await page.getByRole("checkbox", {name: "Larger HUD text"}).check();
  await button(page, "Resume").click();
  expect(await font()).toBeGreaterThan(original);
  await page.reload();
  await launchAdventure(page);
  await button(page, "Continue Game").click();
  expect(await font()).toBeGreaterThan(original);
});

test("Changing the sound effects volume reaches the Web Audio mix", async ({ page }) => {
  await page.addInitScript(() => {
    const track: number[] = [];
    Reflect.set(window, "testVolumeTargets", track);
    const original = AudioParam.prototype.setTargetAtTime;
    AudioParam.prototype.setTargetAtTime = function (target, start, constant) {
      track.push(target);
      return original.call(this, target, start, constant);
    };
  });
  await restore(page, {});
  await openSettings(page);
  const slider = page.getByRole("slider", { name: "Sound effects volume" });
  await slider.fill("35");
  await expect(slider).toHaveValue("35");
  await expect.poll(() => page.evaluate(() => Reflect.get(window, "testVolumeTargets"))).toContain(0.35);
  expect(await page.evaluate(k => JSON.parse(localStorage.getItem(k)!).volume, prefKey)).toBe(0.35);
});

test("The distributed build opens the Eternal loadout", async ({ page }) => {
  await page.goto("/");
  await launchAdventure(page);
  await page.locator('[data-ocid="title.eternal_button"]').click();
  await expect(button(page, "Start fighting")).toBeVisible();
});

test("The Hero flashes toggle explains its storm effect without hovering", async ({ page }) => {
  await restore(page, {});
  await openSettings(page);
  const flashes = page.getByRole("checkbox", { name: "Hero flashes", exact: true });
  const hint = "Turn this off to dim storm lightning too.";
  await expect(page.getByText(hint, { exact: true })).toBeVisible();
  await expect(flashes).toHaveAccessibleDescription(hint);
  await expect(flashes).toBeChecked();
  await flashes.press("Space");
  await expect(flashes).toBeFocused();
  await expect(flashes).not.toBeChecked();
  await expect
    .poll(() => page.evaluate((k) => JSON.parse(localStorage.getItem(k)!).heroFlashes, prefKey))
    .toBe(false);
  await button(page, "Resume").click();
  await openSettings(page);
  await expect(flashes).not.toBeChecked();
  await expect(flashes).toHaveAccessibleDescription(hint);
});
