import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

const slot = "emberwood-survival-1:g6-42";
const url = "/survival.html";
const blessing = "Seek good fortune · 3 resolve";

async function start(page: Page, level: number) {
  await page.goto(url);
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("42");
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toHaveText("Seeds 42");
  await page.locator("#saveFarm").click();
  await page.goto("/env.json");
  await page.evaluate(
    ({ slot, level }) => {
      const file = JSON.parse(localStorage.getItem(slot)!);
      const { survival, hero } = file;
      Object.assign(hero, { x: 8 * 16 + 8, y: 16 * 16 + 8 });
      survival.age = 20;
      survival.peacefulNight = true;
      survival.omens.facilities.LeyLine = { x: 8, y: 15, level };
      survival.omens.focus = 12;
      localStorage.setItem(slot, JSON.stringify(file));
    },
    { slot, level },
  );
  await page.goto(url);
}

async function atDay(page: Page, day: number) {
  await page.goto("/env.json");
  await page.evaluate(
    ({ slot, day }) => {
      const file = JSON.parse(localStorage.getItem(slot)!);
      file.survival.age = (day - 1) * 192 + 20;
      localStorage.setItem(slot, JSON.stringify(file));
    },
    { slot, day },
  );
  await page.goto(url);
}

async function open(page: Page, day: number) {
  await expect(page.locator("#worldSeed")).toHaveText("Seeds 42");
  await page.locator("#omenOpen").click();
  await expect(page.locator("#omenBody")).toContainText(`Day ${day} ·`);
  await expect(page.getByRole("button", { name: blessing })).toBeVisible();
}

function read(page: Page) {
  return page.evaluate((slot) => {
    const { omens } = JSON.parse(localStorage.getItem(slot)!).survival;
    const { lastDay, uses } = omens.facilities.LeyLine;
    return { focus: omens.focus, lastDay, uses };
  }, slot);
}

test("tier-one divination names its next available day and keeps Resolve on failures", async ({
  page,
}) => {
  await start(page, 1);
  await open(page, 1);
  const use = page.getByRole("button", { name: blessing });
  const status = page.locator("#omenStatus");
  await use.click();
  const afterFirst = { focus: 9, lastDay: 1, uses: 1 };
  await expect.poll(() => read(page)).toEqual(afterFirst);
  await page.reload();
  await open(page, 1);
  await use.click();
  await expect(status).toHaveText("Cooldown ends on Day 4.");
  expect(await read(page)).toEqual(afterFirst);
  await atDay(page, 3);
  await open(page, 3);
  await use.click();
  await expect(status).toHaveText("Cooldown ends on Day 4.");
  expect(await read(page)).toEqual(afterFirst);
  await atDay(page, 4);
  await open(page, 4);
  await use.click();
  await expect
    .poll(() => read(page))
    .toEqual({ focus: 6, lastDay: 4, uses: 1 });
});

test("tier-three divination can still be used twice on the same day", async ({
  page,
}) => {
  await start(page, 3);
  const use = page.getByRole("button", { name: blessing });
  for (const uses of [1, 2]) {
    await open(page, 1);
    await use.click();
    await expect
      .poll(() => read(page))
      .toEqual({ focus: 12 - 3 * uses, lastDay: 1, uses });
    await page.reload();
  }
  await open(page, 1);
  await use.click();
  await expect(page.locator("#omenStatus")).toHaveText(
    "Cooldown ends on Day 2.",
  );
  expect(await read(page)).toEqual({ focus: 6, lastDay: 1, uses: 2 });
});
