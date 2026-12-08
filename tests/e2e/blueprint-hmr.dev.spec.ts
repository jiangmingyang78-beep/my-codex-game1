import { readFile, writeFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

test("A3 reloads inherited enemies and rejects cycles and dead links in the same run", async ({ page }) => {
  const file = "src/frontend/src/data/enemies.json";
  const original = await readFile(file, "utf8");
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
  await page.locator('[data-ocid="title.adventure_button"]').click();
  await page.locator('[data-ocid="title.new_game_button"]').click();
  await expect(page.getByRole("button", { name: "Open the debug panel for DeV" })).toBeVisible();
  await page.keyboard.press("Backquote");
  const inspector = page.getByRole("region", { name: "Frame inspector" });
  await expect(inspector.getByRole("button", { name: "Pause (F8)" })).toBeEnabled();
  await page.keyboard.press("F8");
  await expect(inspector.getByRole("button", { name: "Resume (F8)" })).toBeVisible();
  const live = inspector.getByLabel("Live run");
  const held = (await live.innerText()).split(" · GPU")[0];
  const status = inspector.getByLabel("Hot reload status");

  const damage = () => page.evaluate(async () => {
    const url = "/src/core/gameData.ts";
    const { loadGameData, dataFiles } = await import(url);
    return [
      loadGameData().enemies.get("frost_rat").attackDamage,
      dataFiles.enemies.enemies.find((row: { id: string }) => row.id === "frost_rat").attackDamage,
    ];
  });
  const before = await damage();
  const edit = async (mutate: (base: Record<string, unknown>) => void) => {
    const document = JSON.parse(original);
    mutate(document.enemies.find((row: { id: string }) => row.id === "snow_weasel"));
    await page.waitForTimeout(150);
    await writeFile(file, JSON.stringify(document, null, 2));
  };
  try {
    await test.step("editing a base updates both runtime indexes and direct data consumers", async () => {
      await edit((base) => { base.attackDamage = before[0] + 1; });
      await expect(status).toContainText("Hot reloaded enemies.json");
      expect(await damage()).toEqual([before[0] + 1, before[1] + 1]);
    });
    await test.step("an inheritance cycle rejects the draft before publication", async () => {
      await edit((base) => { base.extends = "frost_rat"; });
      await expect(status).toContainText("Reload rejected enemies.json");
      await expect(inspector.locator("pre")).toContainText("blueprint cycle:");
      expect(await damage()).toEqual([before[0] + 1, before[1] + 1]);
    });
    await test.step("the same graph used by CI rejects an absent loot item", async () => {
      await edit((base) => { base.drops = [{ itemId: "a3_missing_item", count: 1, probability: 1 }]; });
      await expect(inspector.locator("pre")).toContainText(".drops[0].itemId: unknown id a3_missing_item");
      expect(await damage()).toEqual([before[0] + 1, before[1] + 1]);
      expect((await live.innerText()).split(" · GPU")[0]).toBe(held);
      expect(errors).toEqual([]);
    });
  } finally {
    await page.waitForTimeout(150);
    await writeFile(file, original);
  }
  await expect(status).toContainText("Hot reloaded enemies.json");
  expect(await damage()).toEqual(before);
});
