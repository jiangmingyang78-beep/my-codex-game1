import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

const key = "emberwood-survival-1:g6-52";
const egg = "shiwu-0001";
const wool = "cailiao-0007";

async function openBundleBoard(page: Page, woolCount: number) {
  await page.goto("/survival.html");
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await page.locator("#saveFarm").click();
  await page.goto("/env.json");
  await page.evaluate(
    ({ key, egg, wool, woolCount }) => {
      const raw = localStorage.getItem(key);
      if (!raw) throw new Error("Expected disposable seed 52 checkpoint");
      const save = JSON.parse(raw);
      Object.assign(save.survival.stock, {
        [egg]: 2,
        [wool]: woolCount,
        "cailiao-0004": 0,
      });
      localStorage.setItem(key, JSON.stringify(save));
    },
    { key, egg, wool, woolCount },
  );
  await page.goto("/survival.html");
  await page.locator("#openTech").click();
  const summary = page.locator("#bundleBoardSummary");
  await summary.click();
  const kit = page.locator(".bundle-card").filter({
    has: page.getByRole("heading", { name: "Homestead Kit" }),
  });
  const item = (name: string) => kit.locator(`button[data-donation="${name}"]`);
  const read = () =>
    page.evaluate((key) => {
      const raw = localStorage.getItem(key);
      if (!raw) throw new Error("Expected saved donation");
      return JSON.parse(raw).survival;
    }, key);
  return { summary, kit, item, read };
}

test("One keyboard bundle donation leaves focus on another available item", async ({
  page,
}) => {
  const { summary, kit, item, read } = await openBundleBoard(page, 2);
  const before = await read();
  const eggButton = item("egg");
  await eggButton.focus();
  await expect(eggButton).toBeFocused();
  await page.keyboard.press("Space");
  await expect(kit).toContainText("1 / 2 donated");
  const partial = await read();
  expect(partial.stock[egg] ?? 0).toBe(0);
  expect(partial.stock[wool]).toBe(2);

  await expect(item("wool")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(kit).toContainText("Complete");
  await expect(summary).toBeFocused();
  const completed = await read();
  expect(completed.stock[wool] ?? 0).toBe(0);
  expect(completed.stock["cailiao-0001"]).toBe(
    (before.stock["cailiao-0001"] ?? 0) + 6,
  );
  expect(completed.bundleProgress.completed).toContain("field-kit");
  await page.reload();
  await page.locator("#openTech").click();
  await summary.click();
  await expect(kit).toContainText("Complete");
  await expect(item("wool")).toBeDisabled();
  expect((await read()).stock["cailiao-0001"]).toBe(
    completed.stock["cailiao-0001"],
  );
});

test("If no more bundle items can be donated, focus returns to the summary", async ({
  page,
}) => {
  const { summary, kit, item, read } = await openBundleBoard(page, 0);
  await item("egg").focus();
  await page.keyboard.press("Space");
  await expect(kit).toContainText("1 / 2 donated");
  await expect(item("wool")).toBeDisabled();
  await expect(summary).toBeFocused();
  expect((await read()).bundleProgress.submitted["field-kit"]).toEqual(["egg"]);
});
