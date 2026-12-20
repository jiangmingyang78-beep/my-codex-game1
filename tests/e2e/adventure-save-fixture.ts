import { adventurePrimary, selectAdventurePrimary } from "../fixtures/adventurePrimary";
import { launchAdventure } from "./launch";
import type { GameScene } from "../../src/frontend/src/game/scenes/GameScene";
import type { Page } from "@playwright/test";
import { expect } from "./browser-fixture";

export type AdventureSceneImage = ReturnType<GameScene["add"]["image"]>;

export const button = (page: Page, name: string | RegExp) =>
  page.getByRole("button", { name, exact: true });
export const adventure = (page: Page) =>
  page.locator('[data-ocid="title.manage_saves"]');

type Fixture = {
  importControls?: "pointer" | "keyboard";
  elapsed?: number;
  weather?: string;
  camp?: number;
  hero?: Record<string, number>;
  inventory?: Record<string, number>;
  recipes?: string[];
  seals?: readonly string[];
  changes?: Record<string, { opened?: boolean; defeated?: boolean }>;
  defeatedResidents?: readonly string[];
  groundLoot?: Record<string, { itemId: string; count: number; x: number; y: number; pickupId?: string }>;
};

export async function restore(page: Page, fixture: Fixture, resume = true) {
  await page.goto("/");
  await launchAdventure(page);
  await button(page, "New Game").click();
  await restoreFromActiveRun(page, fixture, resume);
}

function readPrimaries(page: Page) {
  return page.evaluate(source => {
    const primary = new RegExp(source);
    return Object.fromEntries(
      Object.keys(localStorage)
        .filter(key => primary.test(key))
        .map(key => [key, localStorage.getItem(key)] as const),
    );
  }, adventurePrimary.source);
}

async function pauseTitleLoop(page: Page) {
  await page.waitForFunction(() =>
    window.__EMBERWOOD_TEST__?.getAdventureScene?.()?.game.scene.isActive("Title"),
  );
  return page.evaluateHandle(() => {
    const game = window.__EMBERWOOD_TEST__?.getAdventureScene?.()?.game;
    if (!game?.scene.isActive("Title") || !game.loop.running)
      throw new Error("Expected a running title scene before save import");
    game.loop.sleep();
    return game.loop;
  });
}

export async function restoreFromActiveRun(page: Page, fixture: Fixture, resume = true) {
  await button(page, "Pause").click();
  const before = await readPrimaries(page);
  await button(page, "Save progress").click();
  const menu = page.getByRole("region", { name: "Pause menu" });
  await expect(menu.getByRole("status")).toHaveText("Progress saved.");
  const raw = selectAdventurePrimary(before, await readPrimaries(page), process.env.E2E_TARGET === "smoke");
  const json = await page.evaluate(
    ({ raw, fixture }) => {
      const save = JSON.parse(raw);
      Object.assign(save.state.hero, { x: 440, y: 408 }, fixture.hero);
      Object.assign(save.state.inventory, fixture.inventory);
      Object.assign(save.state.groundLoot, fixture.groundLoot);
      Object.assign(save.state.changesByObjectId, fixture.changes);
      for (const spawnId of fixture.defeatedResidents ?? []) {
        save.state.changesByObjectId[spawnId] = { defeated: true };
        Reflect.deleteProperty(save.state.enemiesById, spawnId);
      }
      if (fixture.seals) save.state.seals = fixture.seals;
      if (fixture.recipes)
        save.state.unlockedRecipeIds.push(...fixture.recipes);
      if (fixture.camp !== undefined) save.state.campLevel = fixture.camp;
      if (fixture.elapsed !== undefined)
        save.state.elapsedSec = fixture.elapsed;
      if (fixture.weather)
        save.state.weather = { weatherId: fixture.weather, remainingSec: 90 };
      return JSON.stringify(save);
    },
    { raw, fixture },
  );
  await button(page, "Return to title").click();
  await launchAdventure(page);
  async function activate(name: "Import Save" | "Replace Save" | "Continue Game") {
    const target = button(page, name);
    if (fixture.importControls !== "keyboard") return target.click();
    // Import review focuses Cancel. Send Enter to the named button only.
    await Promise.all([expect(target).toBeVisible(), expect(target).toBeEnabled()]);
    await target.press("Enter");
  }

  // React handles import without Phaser. Stop rendering the camp only while
  // Title is active, then wake Phaser to consume the pending Continue request.
  const titleLoop = fixture.importControls === "keyboard" && process.env.E2E_TARGET === "smoke"
    ? await pauseTitleLoop(page)
    : null;
  try {
    const [chooser] = await Promise.all([
      page.waitForEvent("filechooser"),
      activate("Import Save"),
    ]);
    await chooser.setFiles({
      name: "survival-fixture.json",
      mimeType: "application/json",
      buffer: Buffer.from(json),
    });
    await activate("Replace Save");
    await expect(page.getByRole("status")).toHaveText(/Adventure save imported/);
    if (resume) await activate("Continue Game");
  } finally {
    await titleLoop?.evaluate(loop => loop.wake());
    await titleLoop?.dispose();
  }
}
