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
  const chooser = page.waitForEvent("filechooser");
  await button(page, "Import Save").click();
  await (await chooser).setFiles({
    name: "survival-fixture.json",
    mimeType: "application/json",
    buffer: Buffer.from(json),
  });
  await button(page, "Replace Save").click();
  await expect(page.getByRole("status")).toHaveText(/Adventure save imported/);
  if (resume) await button(page, "Continue Game").click();
}
