import { launchAdventure } from "./launch";
import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

const key = "emberwood-torch:run:v1";
const btn = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

async function start(page: Page) {
  await page.goto("/");
  await launchAdventure(page);
  await btn(page, "New Game").click();
  await expect(page.getByText(/^Objective:/).first()).toBeVisible();
}

async function restoreAt(page: Page, fixture: { x: number; y: number; camp: number; supplies?: boolean }) {
  await btn(page, "Pause").click();
  await btn(page, "Save progress").click();
  await expect.poll(() => page.evaluate((slot) => localStorage.getItem(slot), key)).not.toBeNull();
  const json = await page.evaluate(({ slot, fixture }) => {
    const save = JSON.parse(localStorage.getItem(slot)!);
    Object.assign(save.state.hero, { x: fixture.x, y: fixture.y });
    save.state.campLevel = fixture.camp;
    if (fixture.supplies) Object.assign(save.state.inventory, { wood: 6, stone: 4 });
    return JSON.stringify(save);
  }, { slot: key, fixture });
  await btn(page, "Return to title").click();
  await launchAdventure(page);
  const chooser = page.waitForEvent("filechooser");
  await btn(page, "Import Save").click();
  await (await chooser).setFiles({
    name: "guidance-fixture.json",
    mimeType: "application/json",
    buffer: Buffer.from(json),
  });
  await btn(page, "Replace Save").click();
  await expect(page.getByRole("status")).toHaveText(/Adventure save imported/);
  await btn(page, "Continue Game").click();
}

test("Shows missing materials, then directs the player back to upgrade camp", async ({ page }) => {
  await start(page);
  const objective = page.getByText(/^Objective:/).first();
  await expect(objective).toContainText("Wood 2/6, Stone 1/4");
  await restoreAt(page, { x: 264, y: 408, camp: 1, supplies: true });
  await expect(objective).toContainText("Return to the campfire");
  await expect(objective).toContainText("Materials ready.");
  await btn(page, "Campfire: Craft").click();
  const modal = page.getByRole("dialog", { name: "Campfire crafting" });
  await modal.getByRole("listitem").filter({ has: page.getByRole("heading", { name: "Upgrade Campfire to Level 2" }) })
    .getByRole("button", { name: "Craft", exact: true }).click();
  await modal.getByRole("button", { name: "Close" }).click();
  await expect(objective).toContainText("Head east to the Old Mill");
});

test("Previews the Old Mill lock and opens the gate when eligible", async ({ page }) => {
  test.setTimeout(45_000);
  await start(page);
  await restoreAt(page, { x: 744, y: 400, camp: 1 });
  const locked = page.getByRole("button", { name: /Old Mill gate: requires Campfire Lv. 2/ });
  await expect(locked).toBeVisible();
  await locked.click();
  await expect(locked).toBeVisible();
  await restoreAt(page, { x: 744, y: 400, camp: 2 });
  const open = page.getByRole("button", { name: /Open the Old Mill gate/i });
  await expect(open).toBeVisible();
  await open.click();
  await expect(open).toHaveCount(0);
  await expect(page.getByText(/^Objective:/).first()).toContainText("Iron Spear");
});

test("Pause offers a collapsible reference without leaving the run", async ({ page }) => {
  await start(page);
  await btn(page, "Pause").click();
  const pause = page.getByRole("region", { name: "Pause menu" });
  const controls = pause.locator("details").filter({ hasText: "Controls" });
  const toggle = controls.locator("summary");
  await expect(controls.getByText("WASD / Arrow keys", { exact: true })).toBeHidden();
  await toggle.click();
  await expect(controls.getByText("WASD / Arrow keys", { exact: true })).toBeVisible();
  await expect(controls.getByText("Space", { exact: true })).toBeVisible();
  await expect(controls.getByText("Its number key", { exact: true })).toBeVisible();
  await toggle.click();
  await expect(controls.getByText("Space", { exact: true })).toBeHidden();
  await btn(page, "Resume").click();
  await expect(pause).toBeHidden();
});

test.describe("Touch interaction prompts", () => {
  test.use({ hasTouch: true });
  test("Clamps the live prompt at both viewport corners and keeps it tappable", async ({ page }) => {
    await start(page);
    await restoreAt(page, { x: 264, y: 408, camp: 1 });
    await page.setViewportSize({ width: 360, height: 320 });
    const prompt = page.getByRole("button", { name: /Campfire: craft and upgrade/i });
    await expect(prompt).toBeVisible();
    await expect(prompt.locator("kbd")).toBeHidden();
    await expect.poll(() => prompt.evaluate((el) => Number.parseFloat(el.style.getPropertyValue("--prompt-width")))).toBeGreaterThan(0);
    const bounds = await prompt.evaluate((el) => {
      const parent = el.offsetParent as HTMLElement;
      const originalX = el.style.getPropertyValue("--prompt-x");
      const originalY = el.style.getPropertyValue("--prompt-y");
      const result = [-100, 1000].map((value) => {
        // Exercise the production positioning with two edge-case camera projections.
        el.style.setProperty("--prompt-x", value + "px");
        el.style.setProperty("--prompt-y", value + "px");
        const rect = el.getBoundingClientRect();
        const root = parent.getBoundingClientRect();
        return { left: rect.left - root.left, top: rect.top - root.top,
          right: root.right - rect.right, bottom: root.bottom - rect.bottom, height: rect.height };
      });
      el.style.setProperty("--prompt-x", originalX);
      el.style.setProperty("--prompt-y", originalY);
      return result;
    });
    for (const { left, top, right, bottom, height } of bounds) {
      expect(Math.min(left, top, right, bottom)).toBeGreaterThanOrEqual(7.5);
      expect(height).toBeGreaterThanOrEqual(44);
    }
    expect(bounds[0].left).toBeCloseTo(8);
    expect(bounds[1].bottom).toBeCloseTo(8);
    for (const width of [640, 360]) {
      await page.setViewportSize({ width, height: 320 });
      await expect(page.locator("[data-adventure-touch]")).toBeVisible();
      await expect.poll(() => prompt.evaluate((el) => {
        const p = el.getBoundingClientRect();
        const controls = document.querySelectorAll(
          ".adventure-touch-button, [data-hud-actions], [data-hud-hotbar]",
        );
        return [...controls].filter((control) => {
          const r = control.getBoundingClientRect();
          return p.left < r.right && p.right > r.left && p.top < r.bottom && p.bottom > r.top;
        }).length;
      })).toBe(0);
    }
    await prompt.tap();
    await expect(page.getByRole("dialog", { name: "Campfire crafting" })).toBeVisible();
  });
});
