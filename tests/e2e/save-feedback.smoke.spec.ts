import { readFileSync } from "node:fs";
import { adventure, button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

const key = "emberwood-torch:run:v1";
const { version } = JSON.parse(readFileSync(new URL("../../src/frontend/package.json", import.meta.url), "utf8"));

test("Existing checkpoints require explicit consent before starting a new run", async ({ page }) => {
  await restore(page, { elapsed: 760 }, false);
  const read = () => page.evaluate(k => localStorage.getItem(k), key);
  const saved = await read();
  await button(page, "New Game").click();
  await expect(button(page, "Start new run")).toBeVisible();
  expect(await read()).toBe(saved);
  await button(page, "Keep current save").click();
  await expect(button(page, "Start new run")).toBeHidden();
  expect(await read()).toBe(saved);
  await button(page, "New Game").click();
  await button(page, "Start new run").click();
  await expect(page.locator("[data-hud-clock]")).toContainText("Day 1");
});

test("Manual save reports a completed write in the pause menu", async ({ page }) => {
  await restore(page, {});
  await button(page, "Pause").click();
  const panel = page.getByRole("region", { name: "Pause menu" });
  const before = await page.evaluate(k => localStorage.getItem(k), key);
  const status = panel.getByRole("status");
  await expect(status).toBeEmpty();
  await expect(status).toHaveCSS("position", "absolute");
  await status.evaluate((node: HTMLElement) => { node.dataset.existedBeforeSave = "true"; });
  await button(page, "Save progress").click();
  await expect(status).toHaveText("Progress saved.");
  await expect(status).toHaveAttribute("data-existed-before-save", "true");
  await expect(status).toHaveCSS("position", "static");
  expect(await page.evaluate(k => localStorage.getItem(k), key)).not.toBe(before);
});

test("A failed exit-save keeps the run open and lets the player choose", async ({ page }) => {
  await restore(page, {});
  await button(page, "Pause").click();
  await page.evaluate(k => {
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function(name, value) {
      if (name === k || name === k + ":backup") throw new DOMException("Test: save storage is full", "QuotaExceededError");
      return set.call(this, name, value);
    };
  }, key);
  await button(page, "Return to title").click();
  const panel = page.getByRole("region", { name: "Pause menu" });
  await expect(panel.getByText("Could not save. You are still in this run.")).toBeVisible();
  await expect(adventure(page)).toHaveCount(0);
  await button(page, "Leave without saving").click();
  await expect(adventure(page)).toBeVisible();
});

test("The title reports the frontend build version", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("header")).toContainText(`v${version}`);
});
