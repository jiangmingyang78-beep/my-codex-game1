import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

const metaKey = "emberwood-torch:meta:v1";
const unlocked = JSON.stringify({ schemaVersion: 1, unlockedHeroes: ["gale_smith"] });
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

async function world(page: Page) {
  return page.evaluate(() => {
    const id = localStorage.getItem("emberwood:v6:recent");
    const scope = `emberwood:v6:release:${id}`;
    const manifest = JSON.parse(localStorage.getItem(`${scope}:manifest`)!).data;
    const pointer = manifest.shards.adventure;
    const hero = pointer
      ? JSON.parse(localStorage.getItem(`${scope}:adventure:${pointer.slot}`)!).state.heroId
      : null;
    return { id, hero, active: manifest.active, receipts: manifest.receipts };
  });
}

test("The last world resumes its selected hero after device unlocks are lost", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("./env.json");
  await page.evaluate(([key, value]) => localStorage.setItem(key, value), [metaKey, unlocked]);
  await page.goto("./?launch=new_world");
  await button(page, "Repair dais · 1 wood").click();
  await page.getByLabel("Choose a hero").selectOption("gale_smith");
  await button(page, "Past").click();
  const back = button(page, "Return to present");
  await back.waitFor();
  const first = await world(page);
  expect(first).toMatchObject({ active: "adventure", hero: "gale_smith" });
  expect(first.receipts).toHaveLength(1);

  await page.goto("./env.json");
  await page.evaluate((key) => localStorage.removeItem(key), metaKey);
  await page.goto("./?worlds=recover");
  await expect(button(page, "Continue world")).toBeEnabled();
  await page.goto("./");
  await button(page, "Continue").click();
  await back.waitFor();
  await expect(page.locator("[data-adventure-canvas] canvas")).toBeVisible();
  expect(await world(page)).toEqual(first);

  await back.click();
  const heroChoice = page.getByLabel("Choose a hero");
  await heroChoice.waitFor();
  await expect(heroChoice).toHaveValue("gale_smith");
  await expect(heroChoice.locator("option")).toHaveCount(1);
  const returned = await world(page);
  expect(returned).toMatchObject({ active: "survival", id: first.id, hero: first.hero });
  expect(returned.receipts).toHaveLength(2);
  expect(returned.receipts[0]).toEqual(first.receipts[0]);

  await page.goto("./");
  await button(page, "Continue").click();
  await heroChoice.waitFor();
  await expect(heroChoice).toHaveValue("gale_smith");
  expect(await world(page)).toEqual(returned);
  await button(page, "Past").click();
  await back.waitFor();
  const revisited = await world(page);
  expect(revisited).toMatchObject({ active: "adventure", id: first.id, hero: first.hero });
  expect(revisited.receipts).toHaveLength(3);

  await page.goto("./");
  await button(page, "New Game").click();
  await button(page, "Repair dais · 1 wood").click();
  await heroChoice.waitFor();
  await expect(heroChoice).toHaveValue("lin_tinder");
  await expect(heroChoice.locator('option[value="gale_smith"]')).toHaveCount(0);
  expect(await world(page)).toMatchObject({ active: "survival", hero: null, receipts: [] });
  expect((await world(page)).id).not.toBe(first.id);
});
