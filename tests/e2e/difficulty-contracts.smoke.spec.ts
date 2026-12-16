import { launchAdventure } from "./launch";
import { readFile } from "node:fs/promises";
import type { Page } from "@playwright/test";
import { saveChecksum } from "../../src/frontend/src/core/rleSaveCodec";
import { button } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

const runKey = "emberwood-torch:run:v1";
const ids = ["bitter_cold", "shadow_frenzy"];

function readRun(page: Page) {
  return page.evaluate((key) => {
    const raw = localStorage.getItem(key);
    return raw === null ? null : JSON.parse(raw);
  }, runKey);
}

test("Ember Contracts survive portable saves and restart with fresh counters", async ({
  page,
}) => {
  test.setTimeout(75_000);
  await page.setViewportSize({ width: 390, height: 640 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await launchAdventure(page);
  const contracts = page
    .locator("summary")
    .filter({ hasText: "Ember Contracts" });
  await expect(contracts).toContainText("0 Heat · ×1.00");
  await contracts.click();
  const choices = page.getByRole("group", { name: "Ember Contracts" });
  const scope = "These choices apply to a new Adventure. Continue keeps the contracts from your save.";
  await expect(page.getByText(scope, { exact: true })).toBeVisible();
  await expect(choices).toHaveAccessibleDescription(scope);
  for (const choice of await choices.getByRole("checkbox").all())
    await choice.check();
  await expect(contracts).toContainText("11 Heat · ×2.00");
  for (const choice of await choices
    .getByRole("checkbox", { name: /Lone Flame|Brittle Torch|Restless Hunger/ })
    .all()) {
    await choice.uncheck();
  }
  await expect(contracts).toContainText("6 Heat · ×1.50");
  await button(page, "New Game").click();
  await expect(button(page, "Pause")).toBeVisible({ timeout: 15_000 });
  await page.keyboard.press("g");
  await expect(page.getByText("Dimmed (G)")).toBeVisible();
  await page.keyboard.press("f");
  await expect(page.getByText(/Flare \(F\)/)).toBeVisible();
  await button(page, "Pause").click();
  await button(page, "Save progress").click();
  await expect
    .poll(async () => (await readRun(page))?.difficultyContracts)
    .toEqual({
      ids,
      kills: 0,
      consumables: 0,
    });

  await button(page, "Return to title").click();
  await launchAdventure(page);
  const download = page.waitForEvent("download");
  await button(page, "Export Save").click();
  const exported = JSON.parse(
    await readFile(await (await download).path(), "utf8"),
  );
  expect(exported.difficultyContracts.ids).toEqual(ids);
  const oldRunId = exported.state.runId;
  Object.assign(exported.difficultyContracts, { kills: 4, consumables: 2 });
  // Bitter Cold damages an empty-torch hero outside camp even in daylight.
  exported.state.elapsedSec = 10;
  Object.assign(exported.state.hero, {
    x: 440,
    y: 408,
    hp: 1,
    light: 0,
    darknessDamageSec: 0,
  });
  exported.checksum = saveChecksum([
    exported.state,
    exported.difficultyContracts,
  ]);
  const chooser = page.waitForEvent("filechooser");
  await button(page, "Import Save").click();
  await (await chooser).setFiles({
    name: "emberwood-contract-checkpoint.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(exported)),
  });
  await button(page, "Replace Save").click();
  await expect(page.getByRole("status")).toHaveText(/Adventure save imported/);
  if (!(await choices.isVisible())) await contracts.click();
  await choices.getByRole("checkbox", { name: /Restless Hunger/ }).check();
  await expect(page.getByText(scope, { exact: true })).toBeVisible();
  await button(page, "Continue Game").click();
  await expect(page.locator('[data-survival-warning="torch"]')).toHaveText(
    /Torch out: Losing health/,
    { timeout: 15_000 },
  );

  const results = page.getByRole("region", { name: "Run results" });
  await expect(
    results.getByText("Your torch went out and the darkness swallowed you."),
  ).toBeVisible();
  await expect(
    results.getByText(
      "Your contract makes an empty torch dangerous even in daylight. Refill in firelight or use a spare Resin Torch.",
    ),
  ).toBeVisible();
  await expect(results.getByText("6 Heat · ×1.50")).toBeVisible();
  await expect(results.getByText("+2 kills · +1 consumables")).toBeVisible();
  const startNew = results.getByRole("button", {
    name: "Start a new Adventure",
    exact: true,
  });
  await expect(startNew).toBeVisible();
  expect(
    await startNew.evaluate(
      (button) => button.scrollWidth <= button.clientWidth,
    ),
  ).toBe(true);
  await startNew.click();
  await button(page, "Pause").click();
  await button(page, "Save progress").click();
  await expect
    .poll(async () => (await readRun(page))?.difficultyContracts)
    .toEqual({
      ids,
      kills: 0,
      consumables: 0,
    });
  expect((await readRun(page)).state.runId).not.toBe(oldRunId);
});
