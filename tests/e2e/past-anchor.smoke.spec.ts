import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";
import { collectPastBlueprint } from "./past-anchor";

function publication(page: Page) {
  return page.evaluate(() => {
    const prefix = "emberwood:v6:release:" + localStorage.getItem("emberwood:v6:recent");
    const manifest = JSON.parse(localStorage.getItem(prefix + ":manifest")!).data;
    const slot = manifest.shards.adventure.slot;
    const hero = JSON.parse(localStorage.getItem(prefix + ":adventure:" + slot)!).state;
    return {
      inventory: hero.inventory,
      discovery: manifest.events.filter((e: { kind: string }) => e.kind === "past.knowledge_discovered"),
      relics: manifest.relics,
      unlocks: JSON.parse(localStorage.getItem("emberwood-torch:meta:v1") ?? "{}").unlocks ?? [],
    };
  });
}

test("The old cellar records one blueprint, even on refresh and a second visit", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("./?launch=new_world");
  const past = page.getByRole("button", { name: "Past", exact: true });
  const back = page.getByRole("button", { name: "Return to present" });
  const repair = page.getByRole("button", { name: /Repair dais/ });
  await repair.or(past).first().waitFor();
  if (await repair.isVisible()) await repair.click();
  const plans = page.getByRole("button", { name: "Read canal plans" });
  await past.waitFor();
  await expect(plans).toHaveCount(0);
  await past.click();
  await back.waitFor();
  const before = await publication(page);
  expect(before.discovery).toEqual([]);
  await collectPastBlueprint(page);
  const after = await publication(page);
  expect(after.inventory).toEqual(before.inventory);
  expect(after.unlocks).toEqual(before.unlocks);
  expect(after.discovery).toMatchObject([{
    knowledgeId: "sluice", commandId: "past.lin_old_cellar.sluice", visualEcho: { canal: "damaged" },
  }]);
  const hint = page.locator("[data-past-anchor]");
  await expect(hint).toContainText("Winter release marks");
  await page.reload();
  await back.waitFor();
  await expect(hint).toContainText("Blueprint collected", { timeout: 30_000 });
  await page.keyboard.press("e");
  await back.click();
  await past.waitFor();
  await plans.click();
  const notes = page.locator("[data-world-menu] output");
  await expect(notes).toContainText("notches for winter releases");
  await expect(notes).toContainText("gate is welded shut");
  await expect(notes).toContainText("channel leads to the mill");
  await past.click();
  await back.waitFor();
  await expect(hint).toContainText("Blueprint collected", { timeout: 30_000 });
  await page.keyboard.press("e");
  await back.click();
  await past.waitFor();
  await plans.click();
  await expect(notes).toContainText("channel leads to the mill");
  const returned = await publication(page);
  expect(returned.discovery).toEqual(after.discovery);
  expect(returned.inventory).toEqual(before.inventory);
  expect(returned.unlocks).toEqual(before.unlocks);
  expect(returned.relics.receipts).toHaveLength(1);
  expect(returned.relics.slots[0].itemId).toBe("sluice_fragment");
});
