import { readFileSync } from "node:fs";
import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

const wood = "cailiao-0001";
const treeCell = "759";
const plantData: { plants: { id: string; name: string }[] } = JSON.parse(
  readFileSync("src/frontend/src/data/plants.json", "utf8"),
);

async function openTree(page: Page, peachStump = false) {
  const title = page.locator('[data-ocid="title.survival_button"]');
  await page.goto("/");
  await title.click();
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
  await page.locator("#saveFarm").click();
  await page.goto("/");
  const key = await page.evaluate(
    ({ peachStump, wood }) => {
      const found = Object.keys(localStorage).find((id) =>
        /^emberwood-survival-1:g\d+-52$/.test(id),
      );
      if (!found) throw new Error("Missing disposable seed 52 save");
      const checkpoint = JSON.parse(localStorage.getItem(found) ?? "null");
      checkpoint.hero = { x: 5 * 16 + 8, y: 15 * 16 + 8, hp: 6, dx: 1, dy: 0 };
      checkpoint.survival.plants = [
        peachStump
          ? ["dushuo_peach", 9, 15, 2, 0, 1, true]
          : ["frost_pine", 9, 15, 2],
      ];
      checkpoint.survival.stock[wood] = 0;
      localStorage.setItem(found, JSON.stringify(checkpoint));
      return found;
    },
    { peachStump, wood },
  );
  await title.click();
  await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
  const box = await page.locator("#game").boundingBox();
  if (!box) throw new Error("Missing Survival canvas");
  const x = box.x + ((192 + 64) * box.width) / 384;
  const y = box.y + box.height / 2;
  const read = () =>
    page.evaluate(
      (key) => JSON.parse(localStorage.getItem(key) ?? "null").survival,
      key,
    );
  const tree = async () =>
    (await read()).plants.find(
      (p: [string, number, number]) => p[1] === 9 && p[2] === 15,
    );
  const hold = async (state: () => Promise<unknown>, expected: unknown) => {
    await page.mouse.move(x, y);
    await page.mouse.down();
    try {
      await expect.poll(state, { intervals: [25, 40, 80] }).toEqual(expected);
    } finally {
      await page.mouse.up();
    }
  };
  const message = page.locator("#message");
  async function inspectDurability(value: string) {
    await page.mouse.move(x, y);
    await page.keyboard.press("F1");
    const details = page.getByRole("complementary", { name: "World details" });
    await expect(
      details.getByText("Durability", { exact: true }),
    ).toBeVisible();
    await expect(details.getByText(value, { exact: true })).toBeVisible();
    await page.keyboard.press("Escape");
  }
  return {
    read,
    tree,
    hold,
    message,
    inspectDurability,
    inspect: () => page.mouse.click(x, y),
  };
}

test("tree inspection, chop progress and final receipts match the saved stages", async ({
  page,
}) => {
  const { read, tree, hold, message, inspect, inspectDurability } =
    await openTree(page);
  const frost = plantData.plants.find(({ id }) => id === "frost_pine");
  if (!frost) throw new Error("Missing frost pine definition");
  await inspectDurability("4 / 4");
  await inspect();
  await expect(message).toHaveText("Hold to chop this tree.");
  await hold(async () => (await tree())?.[5], 3);
  await expect(message).toHaveText(`${frost.name} · 3/4 HP`);
  await inspectDurability("3 / 4");
  await hold(async () => (await tree())?.[6], true);
  expect((await tree())?.[5]).toBe(2);
  await expect(message).toHaveText("Tree felled. Hold to clear the stump.");
  await inspectDurability("2 / 2");
  const woodAfterFelling = (await read()).groundItems[treeCell]?.items[wood];
  expect(woodAfterFelling).toBeGreaterThanOrEqual(3);
  expect(woodAfterFelling).toBeLessThanOrEqual(4);
  await inspect();
  await expect(message).toHaveText("Hold to clear this stump.");
  await hold(async () => (await tree())?.[5], 1);
  await expect(message).toHaveText(`${frost.name} stump · 1/2 HP`);
  await inspectDurability("1 / 2");
  await hold(async () => Boolean(await tree()), false);
  expect((await read()).groundItems[treeCell]?.items[wood]).toBe(
    woodAfterFelling + 1,
  );
  expect((await read()).stock[wood]).toBe(0);
  await expect(message).toHaveText("Stump cleared. Pick up the drops nearby.");
});

test("a stump that yields nothing does not promise a drop", async ({
  page,
}) => {
  const { read, tree, hold, message } = await openTree(page, true);
  await hold(async () => Boolean(await tree()), false);
  expect((await read()).groundItems[treeCell]).toBeUndefined();
  await expect(message).toHaveText("Stump cleared.");
});
