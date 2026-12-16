import { launchAdventure } from "./launch";
import type { Page } from "@playwright/test";
import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

async function checkHelp(page: Page, eternal = false) {
  await button(page, "Pause").click();
  const panel = page.getByRole("region", { name: "Pause menu" });
  await panel
    .locator("summary")
    .filter({ hasText: /^Controls$/ })
    .click();
  for (const [label, key] of [
    ["Inspect under pointer", "F1"],
    ["Toggle light coverage", "H"],
  ]) {
    const term = panel.getByText(label, { exact: true });
    await expect(term).toBeVisible();
    await expect(term.locator("xpath=following-sibling::dd[1]")).toHaveText(
      key,
    );
  }
  if (eternal) {
    await expect(
      panel.getByText("Flare the torch", { exact: true }),
    ).toHaveCount(0);
  }
  await button(page, "Resume").click();
}

async function toggleCoverage(page: Page) {
  const coverage = page.locator(".coverage-status");
  await page.keyboard.press("h");
  await expect(coverage).toHaveText("Light coverage · H");
  await expect(coverage).toBeVisible();
  await page.keyboard.press("h");
  await expect(coverage).toHaveText("Coverage off · H");
}

test("Adventure lists the world inspection and light coverage shortcuts", async ({
  page,
}) => {
  await restore(page, {
    elapsed: 60,
    weather: "clear",
    hero: { x: 872, y: 360, light: 100, invulnerableSec: 40 },
    camp: 2,
    inventory: { relay_kit: 1 },
  });
  await checkHelp(page);
  const station = page.getByRole("button", {
    name: /Light the fire station|Place 1 Relay Brazier/,
  });
  await expect(station).toBeVisible();
  const pos = await station.evaluate((control) => {
    const hud = control.closest(".emberwood-ui");
    const canvas = document.querySelector("canvas");
    if (!hud || !canvas) throw new Error("Missing Adventure viewport");
    const bounds = hud.getBoundingClientRect();
    const styles = (control as HTMLElement).style;
    const x = Number.parseFloat(styles.getPropertyValue("--prompt-x"));
    const y = Number.parseFloat(styles.getPropertyValue("--prompt-y"));
    return {
      x: bounds.left + x,
      y:
        bounds.top +
        y +
        (14 * canvas.getBoundingClientRect().height) / canvas.height,
    };
  });
  await page.mouse.move(pos.x, pos.y);
  await page.keyboard.press("F1");
  const details = page.getByRole("complementary", { name: "World details" });
  await expect(details.getByRole("heading")).toHaveText(
    /Relay Brazier|Fire station/,
  );
  await expect(details.getByText("Unlit", { exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(details).toBeHidden();
  await expect(button(page, "Resume")).toBeHidden();
  await toggleCoverage(page);
  await expect(station).toBeVisible();
});

test("Eternal lists these world shortcuts without adding Adventure torch stances", async ({
  page,
}) => {
  await page.goto("/");
  await launchAdventure(page);
  await expect
    .poll(() => page.evaluate(() => Boolean(Reflect.get(window, "Phaser"))))
    .toBe(true);
  await page.evaluate(() => {
    const systems = Reflect.get(window, "Phaser").Scenes.Systems.prototype;
    const step = systems.step;
    systems.step = function (...args: unknown[]) {
      if (this.scene.session?.eternal)
        Reflect.set(window, "eternalWorldControlsScene", this.scene);
      return step.apply(this, args);
    };
  });
  await page.locator('[data-ocid="title.eternal_button"]').click();
  await button(page, "Start fighting").click();
  await checkHelp(page, true);
  const position = await page.evaluate(() => {
    const scene = Reflect.get(window, "eternalWorldControlsScene");
    const canvas = scene.game.canvas as HTMLCanvasElement;
    const camera = scene.cameras.main;
    const lo = camera.getWorldPoint(0, 0);
    const hi = camera.getWorldPoint(canvas.width, canvas.height);
    const camp = scene.session.sys.world.campfire;
    const r = canvas.getBoundingClientRect();
    return {
      x: r.left + (r.width * (camp.x - lo.x)) / (hi.x - lo.x),
      y: r.top + (r.height * (camp.y - lo.y)) / (hi.y - lo.y),
    };
  });
  await page.mouse.move(position.x, position.y);
  await page.keyboard.press("F1");
  const details = page.getByRole("complementary", { name: "World details" });
  await expect(details.getByRole("heading")).toHaveText("Campfire");
  await page.keyboard.press("Escape");
  await expect(details).toBeHidden();
  await toggleCoverage(page);
});
