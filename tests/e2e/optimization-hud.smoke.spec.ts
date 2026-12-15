import { launchAdventure } from "./launch";
import { expect, test } from "./browser-fixture";
import type { Page } from "@playwright/test";
import { button, restore } from "./adventure-save-fixture";

async function setupSurvival(page: Page, prepare: (save: any) => void) {
  await page.goto("/survival.html");
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#survivalPreset").selectOption("standard");
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
  const { key, run } = await page.evaluate(() => {
    const key = Object.keys(localStorage).find(
      (k) => k.startsWith("emberwood-survival-1") && k.endsWith("-52"),
    )!;
    return { key, run: JSON.parse(localStorage.getItem(key)!) };
  });
  prepare(run);
  await page.addInitScript(
    ({ key, run }) => {
      if (sessionStorage.getItem("panel-test-ready")) return;
      sessionStorage.setItem("panel-test-ready", "yes");
      localStorage.setItem(key, JSON.stringify(run));
    },
    { key, run },
  );
  await page.reload();
  await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
}

test("Survival HUD displays one stock-only transition, toggles cozy mode and preserves hotbar keyboard actions", async ({
  page,
}) => {
  await setupSurvival(page, (run) => {
    run.survival.hunger = 45;
  });
  const warmth = page.locator("#temperatureLine");
  await expect(warmth).toBeHidden();
  await expect(page.locator("#hungerValue")).toHaveText(/^(4[0-5])%$/);
  await page
    .locator("#openTech kbd")
    .evaluate((el) => Reflect.set(window, "techKbdDuringFood", el));
  await page
    .locator("#localEcology")
    .evaluate((el) => Reflect.set(window, "ecologyDuringFood", el.firstChild));
  await page.locator("#survivalSettings").click();
  await page.locator("#cozyMode").check();
  await page.locator("#closeSurvivalSettings").click();
  await expect(page.locator("#survivalSettingsDialog")).toBeHidden();
  await expect(page.locator("#survivalSettings")).toBeFocused();
  await expect(warmth).toBeVisible();
  await expect(page.locator("#gameMode")).toHaveText("Cozy Hearth");
  await page.keyboard.press("2");
  await expect(
    page.locator('#quickSlots [data-quick-slot="1"]'),
  ).toHaveAttribute("aria-pressed", "true");
  const bread = page.locator("#stock .stock-item").filter({ hasText: "Bread" });
  const qty = Number(await bread.locator("b").textContent());
  await page.keyboard.press("f");
  await expect(bread.locator("b")).toHaveText(String(qty - 1));
  await expect(page.locator("#hungerValue")).not.toHaveText(/^(4[0-5])%$/);
  expect(
    await page
      .locator("#openTech kbd")
      .evaluate((el) => Reflect.get(window, "techKbdDuringFood") === el),
  ).toBe(true);
  expect(
    await page
      .locator("#localEcology")
      .evaluate(
        (el) => Reflect.get(window, "ecologyDuringFood") === el.firstChild,
      ),
  ).toBe(true);
});

test("Research table reaches workshop and camp project donation keeps prerequisites and focus", async ({
  page,
}) => {
  await setupSurvival(page, (run) => {
    const { x, y } = run.hero;
    const id = `${Math.floor(x / 16) + 1},${Math.floor(y / 16)}`;
    run.survival.builds[id] = "jianzhu-0008";
    run.survival.campProjects.windHearth = { stone: 1 };
    run.survival.stock["cailiao-0001"] = 22;
    run.survival.stock["cailiao-0002"] = 22;
  });
  await page.keyboard.press("t");
  const dialog = page.locator("#techDialog");
  await expect(dialog).toBeVisible();
  const workshop = dialog.locator('button[data-research="workshop"]');
  const kiln = dialog.locator('button[data-donate="kiln"]');
  await expect(workshop).toBeEnabled();
  await expect(kiln).toBeDisabled();
  await expect(kiln).toContainText("Stone Windbreak Hearth");
  await workshop.click();
  await expect(workshop).toHaveText("Researched");
  const donate = dialog.locator('button[data-donate="windHearth"]');
  await expect(donate).toBeEnabled();
  const project = dialog.locator('[data-project="windHearth"]');
  const stone = project.getByRole("progressbar", {
    name: "Stone contribution to Stone Windbreak Hearth",
  });
  const wood = project.getByRole("progressbar", {
    name: "Wood contribution to Stone Windbreak Hearth",
  });
  await expect(stone).toHaveAttribute("aria-valuetext", "1 of 6 contributed");
  await expect(stone).toHaveJSProperty("value", 1);
  await expect(wood).toHaveAttribute("aria-valuetext", "0 of 2 contributed");
  await donate.click();
  await expect(project).toBeFocused();
  await expect(stone).toHaveAttribute("aria-valuetext", "6 of 6 contributed");
  await expect(wood).toHaveAttribute("aria-valuetext", "2 of 2 contributed");
  await expect(project).toHaveAttribute("data-learned", "true");
  await expect(kiln).not.toContainText("Prerequisite");
  await page.keyboard.press("t");
  await expect(dialog).toBeHidden();
  await expect(page.locator("#openTech")).toBeFocused();

  await page.reload();
  await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
  await page.locator("#openTech").click();
  await expect(stone).toHaveAttribute("aria-valuetext", "6 of 6 contributed");
  await expect(wood).toHaveAttribute("aria-valuetext", "2 of 2 contributed");
  await expect(donate).toBeDisabled();
});

test("Without a Research Table, the workshop tells the player what to build", async ({
  page,
}) => {
  await setupSurvival(page, (run) => {
    run.survival.stock["cailiao-0001"] = 22;
    run.survival.stock["cailiao-0002"] = 22;
  });
  await page.locator("#openTech").click();
  const workshop = page.locator('#techDialog button[data-research="workshop"]');
  await expect(workshop).toBeDisabled();
  await expect(workshop).toHaveText("Build a Research Table first");
});

test("Eternal prep selection, free/standard quota transition and start stay live", async ({
  page,
}) => {
  test.setTimeout(70_000);
  await page.goto("/");
  await launchAdventure(page);
  await page.locator('[data-ocid="title.eternal_button"]').click();
  const panel = page.getByRole("region", { name: "Eternal Mode loadout" });
  await expect(panel).toBeVisible();
  await expect(panel).toContainText("Weapon 0/1 · Armor / light 0/2");
  await panel.getByRole("button", { name: /Iron Snow Boots/ }).click();
  await expect(
    panel.getByRole("button", { name: /Iron Snow Boots/ }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(panel).toContainText("Weapon 0/1 · Armor / light 1/2");
  await panel.getByRole("button", { name: "Free selection" }).click();
  await panel.getByRole("button", { name: "Select all" }).click();
  const n = await panel.locator('button[aria-pressed="true"]').count();
  expect(n).toBeGreaterThan(4);
  await panel.getByRole("button", { name: "Standard allowance" }).click();
  await expect(panel).toContainText("Weapon 1/1 · Armor / light 2/2");
  await panel.getByRole("button", { name: "Start fighting" }).click();
  await expect(panel).toBeHidden();
  await expect(page.locator("[data-hud-clock]")).toContainText(
    /Survived \d{2}:\d{2}/,
  );
  await expect(page.locator("[data-hud-clock]")).toContainText("Threat 1");
});

test.describe("Equipment artwork on live cooldown", () => {
  test.use({ hasTouch: true, viewport: { width: 750, height: 540 } });
  test("Dash updates the boots status while preserving icon and accessible description", async ({
    page,
  }) => {
    await restore(page, { inventory: { iron_boots: 1 }, hero: { hunger: 80 } });
    const badge = button(page, "Iron Snow Boots");
    await expect(badge).toBeVisible();
    await expect(badge).toHaveAccessibleDescription(/Ready/);
    const art = badge.locator("img");
    await expect(art).toBeVisible();
    const tip = await badge.getAttribute("aria-describedby");
    const artSrc = await art.getAttribute("src");
    await art.evaluate((el) => Reflect.set(window, "dec2IconNode", el));
    await button(page, "Dash").tap();
    await expect(badge).toHaveAccessibleDescription(/Cool [0-9]+ s/);
    expect(
      await art.evaluate((el) => Reflect.get(window, "dec2IconNode") === el),
    ).toBe(true);
    await expect(art).toHaveAttribute("src", artSrc!);
    await expect(badge).toHaveAttribute("aria-describedby", tip!);
    await expect(badge).toHaveAccessibleDescription(/Ready/, {
      timeout: 15_000,
    });
  });
});
