import { launchAdventure } from "./launch";
import { expect, type Page } from "@playwright/test";
import type { RunSession } from "../../src/frontend/src/game/session/RunSession";

export async function startLiveRun(page: Page) {
  await page.goto("/");
  await launchAdventure(page);
  await page.locator('[data-ocid="title.new_game_button"]').click();
  // The title switches screens before Phaser installs the frame controls.
  await page.waitForFunction(() => {
    const scene = window.__EMBERWOOD_TEST__?.getAdventureScene?.();
    const session: RunSession | undefined = scene && Reflect.get(scene, "session");
    return (session?.tape?.simulation.clock.ticks ?? 0) > 0;
  }, undefined, { timeout: 20_000 });
  await expect(page.locator("[data-hud-ink]")).toContainText("0 · Natural");
}

export async function openInspector(page: Page) {
  await startLiveRun(page);
  await expect(page.getByRole("button", { name: "Open the debug panel for DeV" })).toBeVisible();
  await page.keyboard.press("Backquote");
  const inspector = page.getByRole("region", { name: "Frame inspector" });
  await expect(inspector.getByRole("button", { name: "Pause (F8)" })).toBeEnabled();
  return inspector;
}
