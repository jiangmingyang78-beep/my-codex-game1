import { launchAdventure } from "./launch";
import { readFileSync } from "node:fs";
import { Script } from "node:vm";
import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

test("Scopes development saves and rejects older playtest files", async ({ page }) => {
  await page.goto("/");
  const saves = await page.evaluate(async () => {
    const corePath = "/src/core/index.ts";
    const {
      createMemoryStorage, createRun, dataFiles, getSystems, saveRun,
    } = await import(corePath);
    const sys = getSystems();
    const release = dataFiles.balance.storage;
    const playtest = sys.data.balance.storage;
    const memory = createMemoryStorage();
    const state = createRun({ seed: 42, runId: "playtest-save", systems: sys });
    if (!saveRun(memory, state, sys).ok) throw new Error("Could not build the test save");
    const current = memory.getItem(playtest.runKey);
    const old = JSON.parse(current);
    const older = JSON.stringify({ ...old, playtestGeneration: old.playtestGeneration - 1 });
    delete old.playtestGeneration;
    const original = JSON.stringify(old);
    localStorage.setItem(release.runKey, original);
    localStorage.setItem(release.runBackupKey, original);
    localStorage.setItem(release.metaKey, JSON.stringify({
      schemaVersion: 1,
      unlocks: ["unlock_ember_brazier"],
    }));
    const cache = await caches.open("emberwood-adventure-revisions");
    const url = new URL(`/__emberwood/save-revisions/${encodeURIComponent(release.runKey)}`, location.origin);
    await cache.put(url, Response.json({ savedAt: Number.MAX_SAFE_INTEGER - 1, cleared: false }));
    localStorage.setItem("emberwood-worlds", '["777"]');
    localStorage.setItem("emberwood-world-choice", "777");
    return { current, original, older, release, playtest };
  });

  expect(saves.playtest.runKey).not.toBe(saves.release.runKey);
  expect(saves.playtest.runBackupKey).not.toBe(saves.release.runBackupKey);
  expect(saves.playtest.metaKey).not.toBe(saves.release.metaKey);
  await page.reload();
  await expect(page.locator('[data-ocid="title.survival_button"]')).toContainText(/Cross-mode unlocks 0\//);
  await launchAdventure(page);
  const resume = page.getByRole("button", { name: "Continue Game" });
  await expect(resume).toBeDisabled();

  for (const json of [saves.original, saves.older, saves.current]) {
    const [chooser] = await Promise.all([
      page.waitForEvent("filechooser"),
      page.getByRole("button", { name: "Import Save" }).click(),
    ]);
    await chooser.setFiles({
      name: "playtest.json",
      mimeType: "application/json",
      buffer: Buffer.from(json),
    });
    await page.getByRole("button", { name: "Confirm Import" }).click();
    if (json !== saves.current) {
      await expect(page.getByRole("status")).toHaveText(/different playtest generation/);
      await expect(resume).toBeDisabled();
    }
  }

  await expect(resume).toBeEnabled();
  const slots = await page.evaluate(({ release, playtest }) => ({
    releaseRun: localStorage.getItem(release.runKey),
    releaseBackup: localStorage.getItem(release.runBackupKey),
    playtestRun: localStorage.getItem(playtest.runKey),
  }), saves);
  expect(slots.releaseRun).toBe(saves.original);
  expect(slots.releaseBackup).toBe(saves.original);
  expect(JSON.parse(slots.playtestRun!).state.runId).toBe("playtest-save");

  await page.goto("/survival.html");
  await expect(page.locator("#worldSeed")).not.toContainText("777");
  await page.locator("#openWorld").click();
  await expect(page.locator('#savedWorlds option[value="777"]')).toHaveCount(0);
  await page.locator("#seedInput").fill("42");
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toContainText("42");
  await page.reload();
  await expect(page.locator("#worldSeed")).toContainText("42");
  expect(await page.evaluate(() => localStorage.getItem("emberwood-world-choice"))).toBe("777");
});

test("Full Adventure regression", async ({ page, baseURL }) => {
  const filename = "src/frontend/tests/adventure-regression.js";
  // The old script is the asymptomatic expression used by wright Cli.
  const run: (page: Page, baseURL?: string) => Promise<string> = new Script(
    readFileSync(filename, "utf8"),
    { filename },
  ).runInThisContext();
  console.log(await run(page, baseURL));
});
