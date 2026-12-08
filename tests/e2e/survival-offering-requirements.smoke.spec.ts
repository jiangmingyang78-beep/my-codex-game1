import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

const slot = "emberwood-survival-1:g6-42";
const stoneId = "cailiao-0002";
const entry = "/survival.html";

async function openOffering(page: Page, hunger: number, stone: number) {
  await page.goto("/env.json");
  await page.evaluate(
    ({ key, stoneId, hunger, stone }) => {
      const file = JSON.parse(localStorage.getItem(key) ?? "{}");
      const { survival, hero } = file;
      Object.assign(hero, { x: 8 * 16 + 8, y: 16 * 16 + 8 });
      survival.age = 20;
      survival.peacefulNight = true;
      survival.hunger = hunger;
      survival.stock[stoneId] = stone;
      survival.omens.facilities.LeyLine = { x: 8, y: 15, level: 1 };
      survival.omens.focus = 12;
      localStorage.setItem(key, JSON.stringify(file));
    },
    { key: slot, stoneId, hunger, stone },
  );
  await page.goto(entry);
  await expect(page.locator("#worldSeed")).toHaveText("Seeds 42");
  await page.locator("#omenOpen").click();
  return page.getByRole("button", { name: /^Ask again .*3 fullness/i });
}

function receipt(page: Page) {
  return page.evaluate(
    ({ key, stoneId }) => {
      const { survival } = JSON.parse(localStorage.getItem(key) ?? "{}");
      const { hunger, stock, omens } = survival;
      return {
        hunger,
        stone: stock[stoneId] ?? 0,
        uses: omens.facilities.LeyLine.uses ?? 0,
        focus: omens.focus,
      };
    },
    { key: slot, stoneId },
  );
}

test("Survival offering names its blocker and charges only after requirements are met", async ({
  page,
}) => {
  await page.goto(entry);
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("42");
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toHaveText("Seeds 42");
  await page.locator("#saveFarm").click();

  const status = page.locator("#omenStatus");
  const shortFullness = await openOffering(page, 1, 2);
  await shortFullness.click();
  await expect(status).toHaveText("Need 3 Fullness.");
  const first = await receipt(page);
  expect(first).toMatchObject({ stone: 2, uses: 0, focus: 12 });
  expect(first.hunger).toBeGreaterThan(0.8);

  const noStone = await openOffering(page, 50, 0);
  await noStone.click();
  await expect(status).toHaveText("Missing materials.");
  const second = await receipt(page);
  expect(second).toMatchObject({ stone: 0, uses: 0, focus: 12 });
  expect(second.hunger).toBeGreaterThan(49.8);

  const stocked = await openOffering(page, 50, 2);
  await stocked.click();
  await expect
    .poll(() => receipt(page))
    .toMatchObject({ stone: 1, uses: 1, focus: 12 });
  const paid = await receipt(page);
  expect(paid.hunger).toBeCloseTo(47, 0);
  await page.reload();
  const persisted = await receipt(page);
  expect(persisted).toMatchObject({ stone: 1, uses: 1, focus: 12 });
});
