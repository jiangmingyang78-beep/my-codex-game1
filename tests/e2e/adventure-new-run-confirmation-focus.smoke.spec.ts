import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("new Adventure confirmation keeps the existing checkpoint on the default keyboard action", async ({
  page,
}) => {
  await restore(page, { elapsed: 760 }, false);
  const key = "emberwood-torch:run:v1";
  const save = () => page.evaluate((key) => localStorage.getItem(key), key);
  const checkpoint = await save();
  const start = button(page, "New Game");
  const keep = button(page, "Keep current save");
  const replace = button(page, "Start new run");

  await start.focus();
  await page.keyboard.press("Enter");
  await expect(keep).toBeFocused();
  await expect(keep).toHaveAccessibleDescription(
    /replace your current Adventure save when it saves/,
  );
  await page.keyboard.press("Enter");
  await expect(replace).toBeHidden();
  await expect(start).toBeFocused();
  expect(await save()).toBe(checkpoint);

  await page.keyboard.press("Enter");
  await expect(keep).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(replace).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("[data-hud-clock]")).toContainText("Day 1");
});

test("Escape cancels a new Adventure without replacing the checkpoint", async ({
  page,
}) => {
  await restore(page, { elapsed: 760 }, false);
  const save = () =>
    page.evaluate(() => localStorage.getItem("emberwood-torch:run:v1"));
  const saved = await save();
  expect(saved).not.toBeNull();
  const start = button(page, "New Game");
  const keep = button(page, "Keep current save");
  const replace = button(page, "Start new run");
  await start.focus();
  await page.keyboard.press("Enter");
  await expect(keep).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(replace).toBeHidden({ timeout: 2000 });
  await expect(start).toBeFocused();
  expect(await save()).toBe(saved);
  await page.keyboard.press("Enter");
  await expect(keep).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(replace).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(replace).toBeHidden();
  await expect(start).toBeFocused();
  expect(await save()).toBe(saved);
});

test("Escape beyond the New Game choices preserves the Adventure checkpoint", async ({
  page,
}) => {
  await restore(page, { elapsed: 760 }, false);
  const save = () =>
    page.evaluate(() => localStorage.getItem("emberwood-torch:run:v1"));
  const checkpoint = await save();
  expect(checkpoint).not.toBeNull();
  const start = button(page, "New Game");
  const keep = button(page, "Keep current save");
  const replace = button(page, "Start new run");
  await start.focus();
  await page.keyboard.press("Enter");
  await expect(keep).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(replace).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(button(page, "Continue Game")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(replace).toBeHidden({ timeout: 2000 });
  await expect(start).toBeFocused();
  expect(await save()).toBe(checkpoint);
  await page.keyboard.press("Enter");
  await expect(keep).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(start).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(replace).toBeHidden();
  expect(await save()).toBe(checkpoint);
});
