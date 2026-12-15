import { launchAdventure } from "./launch";
import type { Page } from "@playwright/test";
import type { EnemyState } from "../../src/frontend/src/core/types";
import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

async function captureScene(page: Page) {
  await page.evaluate(() => {
    const systems = Reflect.get(window, "Phaser").Scenes.Systems.prototype;
    const step = systems.step;
    systems.step = function (...args: unknown[]) {
      if (this.scene.session) {
        Reflect.set(window, "testInspectionScene", this.scene);
      }
      return step.apply(this, args);
    };
  });
}

async function pickEnemy(page: Page, eternal: boolean) {
  await expect
    .poll(() =>
      page.evaluate(() => Boolean(Reflect.get(window, "testInspectionScene"))),
    )
    .toBe(true);
  return page.evaluate((expectEternal) => {
    const scene = Reflect.get(window, "testInspectionScene");
    const { session } = scene;
    if (session.eternal !== expectEternal)
      throw new Error("The expected gameplay scene did not attach.");
    const { state, sys } = session;
    const enemies = state.enemiesById as Record<string, EnemyState>;
    const all = () => Object.values(enemies);
    let enemy: EnemyState | undefined;
    if (expectEternal) {
      const simulation = session.simulation;
      state.hero.invulnerableSec = 500;
      for (let i = 1; i <= 188; i++) {
        // Keep the arena cap open while advancing the real wave director.
        for (const id of Object.keys(enemies))
          Reflect.deleteProperty(enemies, id);
        simulation.stepTicks(60);
        simulation.state.drainEvents();
        if (i < 181) continue;
        enemy = all().find(
          (candidate) =>
            !candidate.boss &&
            candidate.hp > sys.data.enemies.get(candidate.enemyId).maxHp,
        );
        if (enemy) break;
      }
    } else {
      enemy = all().find((candidate) => candidate.hp > 2 && !candidate.boss);
    }
    if (!enemy) throw new Error("No live enemy match in the fixture.");
    const def = sys.data.enemies.get(enemy.enemyId);
    const full = enemy.hp;
    const base = def.maxHp;
    if (expectEternal && full !== Math.ceil(base * 1.15))
      throw new Error(
        "The actual wave did not apply the first health increase.",
      );

    // Put the real actor under an unobstructed pointer and hold it for both reads.
    enemy.x = state.hero.x + 29;
    enemy.y = state.hero.y + 17;
    enemy.phase = "recovery";
    enemy.phaseSec = 50;
    enemy.cooldownSec = 50;
    enemy.hp = 1.25;
    const camera = scene.cameras.main;
    const canvas = scene.game.canvas as HTMLCanvasElement;
    const lo = camera.getWorldPoint(0, 0);
    const hi = camera.getWorldPoint(canvas.width, canvas.height);
    const bounds = canvas.getBoundingClientRect();
    return {
      title: def.name,
      full,
      base,
      id: enemy.id,
      x: bounds.left + (bounds.width * (enemy.x - lo.x)) / (hi.x - lo.x),
      y: bounds.top + (bounds.height * (enemy.y - 5 - lo.y)) / (hi.y - lo.y),
    };
  }, eternal);
}

async function checkInspection(page: Page, eternal: boolean) {
  const target = await pickEnemy(page, eternal);
  if (eternal) expect(target.full).toBeGreaterThan(target.base);
  await page.mouse.move(target.x, target.y);
  await page.keyboard.press("F1");
  const inspector = page.getByRole("complementary", { name: "World details" });
  await expect(inspector.getByRole("heading")).toHaveText(target.title);
  const health = inspector.getByText("Health", { exact: true });
  const value = health.locator("xpath=following-sibling::dd[1]");
  const maximum = Number(target.full.toFixed(2));
  await expect(value).toHaveText(`1.25 / ${maximum}`);
  await page.evaluate((id) => {
    const scene = Reflect.get(window, "testInspectionScene");
    scene.session.state.enemiesById[id].hp = 0.004;
  }, target.id);
  await expect(value).toHaveText(`<0.01 / ${maximum}`);
  expect(
    await page.evaluate((id) => {
      const scene = Reflect.get(window, "testInspectionScene");
      return scene.session.state.enemiesById[id].hp;
    }, target.id),
  ).toBe(0.004);
  await page.evaluate((id) => {
    const scene = Reflect.get(window, "testInspectionScene");
    scene.session.state.enemiesById[id].hp = 1;
  }, target.id);
  await expect(value).toHaveText(`1 / ${maximum}`);
  await page.keyboard.press("Escape");
  await expect(inspector).toBeHidden();
}

test("Adventure F1 reports current and maximum enemy Health", async ({
  page,
}) => {
  await restore(page, { elapsed: 95, weather: "clear" }, false);
  await captureScene(page);
  await button(page, "Continue Game").click();
  await expect(button(page, "Pause")).toBeVisible();
  await checkInspection(page, false);
});

test("Eternal F1 uses the health of a real scaled wave spawn", async ({
  page,
}) => {
  await page.goto("/");
  await launchAdventure(page);
  await expect
    .poll(() => page.evaluate(() => Boolean(Reflect.get(window, "Phaser"))))
    .toBe(true);
  await captureScene(page);
  await page.locator('[data-ocid="title.eternal_button"]').click();
  await button(page, "Start fighting").click();
  await expect(button(page, "Pause")).toBeVisible();
  await checkInspection(page, true);
});
