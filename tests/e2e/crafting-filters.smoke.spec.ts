import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

const runKey = "emberwood-torch:run:v1";

async function startAtCraftingCamp(page: Page) {
  const adventure = page.locator('[data-ocid="title.adventure_button"]');
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await page.goto("/");
  await adventure.click();
  await button("New Game").click();
  await expect(page.locator("canvas[data-test-webgl=ready]")).toBeVisible();
  await button("Pause").click();
  await button("Save progress").click();
  await expect
    .poll(() => page.evaluate((key) => localStorage.getItem(key), runKey))
    .not.toBeNull();
  const seed = await page.evaluate((key) => {
    const raw = localStorage.getItem(key);
    if (!raw) throw new Error("Missing crafting fixture save");
    const snapshot = JSON.parse(raw);
    // One tile south of the level-one campfire; two berries unlock the cutting.
    Object.assign(snapshot.state.hero, { x: 264, y: 408 });
    snapshot.state.inventory.berry = 2;
    snapshot.state.unlockedRecipeIds.push("craft_berry_cutting");
    snapshot.state.unreadRecipeIds = ["craft_berry_cutting"];
    return JSON.stringify(snapshot);
  }, runKey);
  await button("Return to title").click();
  await adventure.click();
  const chooserEvent = page.waitForEvent("filechooser");
  await button("Import Save").click();
  await (await chooserEvent).setFiles({
    name: "crafting-test.json",
    mimeType: "application/json",
    buffer: Buffer.from(seed),
  });
  await button("Replace Save").click();
  await expect(page.getByRole("status")).toHaveText(/Adventure save imported/);
  await button("Continue Game").click();
  await page
    .getByRole("button", { name: /^Campfire: craft(?: and upgrade)?$/i })
    .first()
    .click();
}

test("Adventure crafting search, availability, discovery and reset", async ({
  page,
}) => {
  await startAtCraftingCamp(page);
  const panel = page.getByRole("region", { name: "Campfire crafting" });
  const search = panel.getByRole("searchbox");
  const status = panel.getByRole("status");
  const recipe = (name: string) => panel.getByRole("heading", { name });
  await expect(status).toHaveText(/^\d+ recipes?$/);
  const relayHint = panel.getByText(
    "Game paused. Use a Relay Brazier at an unlit fire station.",
    { exact: true },
  );
  await expect(relayHint).toBeInViewport();

  await search.pressSequentially("BeRRy CAkes");
  await expect(search).toHaveValue("BeRRy CAkes");
  await expect(recipe("Bake Berry Cakes")).toBeVisible();
  await expect(status).toHaveText("1 recipe");
  await search.fill("  FIBER  ");
  await expect(recipe("Make Bandages")).toBeVisible();

  const helmName = "Locked · Forge a Heavy Wrought-Iron Helm";
  const helm = recipe(helmName);
  const showLocked = panel.getByLabel("Show locked recipes");
  const ready = panel.getByLabel("Craftable now");
  await search.fill("  IRON SCRAP  ");
  await expect(helm).toHaveCount(0);
  await showLocked.check();
  await expect(helm).toBeVisible();
  const lockedCard = panel.getByRole("listitem").filter({
    has: page.getByRole("heading", { name: helmName }),
  });
  await lockedCard.getByRole("button", { name: "Ingredients" }).click();
  await expect(lockedCard.getByText(/Iron Scrap 0\/2/)).toBeVisible();
  await expect(lockedCard.getByRole("button", { name: "Craft", exact: true })).toHaveCount(0);
  await ready.check();
  await expect(helm).toHaveCount(0);
  await ready.uncheck();
  await showLocked.uncheck();

  await search.fill("");
  await expect(recipe("Make Bandages")).toBeVisible();
  await ready.check();
  await expect(recipe("Bake Berry Cakes")).toBeVisible();
  await expect(recipe("Make Bandages")).toHaveCount(0);
  await expect(
    panel.getByRole("button", { name: "Craft", exact: true, disabled: true }),
  ).toHaveCount(0);
  await search.fill("no-such-recipe");
  await expect(status).toHaveText("No recipes match your filters.");
  await search.fill("");
  await ready.uncheck();
  await panel.getByLabel("New recipes only").check();
  await expect(status).toHaveText("1 recipe");
  await panel
    .getByRole("button", {
      name: "View new recipe: Propagate a Snowberry Cutting",
    })
    .click();
  await expect(panel.getByLabel("New recipes only")).toBeFocused();
  await expect(status).toHaveText(
    "No new recipes. Reset filters to browse known recipes.",
  );
  await panel.getByLabel("Show locked recipes").check();
  await panel.getByRole("button", { name: "Equipment", exact: true }).click();
  await search.fill("no-such-recipe");
  await panel.getByRole("button", { name: "Reset filters" }).click();
  await expect(search).toHaveValue("");
  await expect(panel.getByLabel("New recipes only")).not.toBeChecked();
  await expect(panel.getByLabel("Show locked recipes")).not.toBeChecked();
  await expect(
    panel.getByRole("button", { name: "All", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(recipe("Bake Berry Cakes")).toBeVisible();
  await search.focus();
  await page.keyboard.down("Escape");
  try {
    await expect(panel).toBeHidden();
  } finally {
    await page.keyboard.up("Escape");
  }
});

test("Crafting confines keyboard focus and clears search without changing filters", async ({
  page,
}) => {
  await startAtCraftingCamp(page);
  const dialog = page.getByRole("dialog", { name: "Campfire crafting" });
  const close = dialog.getByRole("button", { name: "Close" });
  const search = dialog.getByRole("searchbox");
  await expect(close).toBeFocused();
  await expect(dialog).toHaveAttribute("aria-modal", "true");
  // The background stays in the DOM, but an open modal makes it unfocusable.
  await page
    .locator('button[aria-label="Pause"]')
    .evaluate((element) => element.focus());
  await expect(close).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(
    dialog.getByRole("button", { name: "All", exact: true }),
  ).toBeFocused();
  await dialog.getByRole("button", { name: "Supplies", exact: true }).focus();
  await page.keyboard.press("Space");
  await expect(
    dialog.getByRole("button", { name: "Supplies", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await dialog.getByLabel("Craftable now").check();
  await search.fill("no-such-recipe");
  await dialog.getByRole("button", { name: "Clear search" }).click();
  await expect(search).toBeFocused();
  await expect(search).toHaveValue("");
  await expect(dialog.getByLabel("Craftable now")).toBeChecked();
  await expect(
    dialog.getByRole("button", { name: "Supplies", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await search.fill("no-such-recipe");
  await dialog.getByRole("button", { name: "Reset filters" }).click();
  await expect(search).toBeFocused();
  await expect(dialog.getByLabel("Craftable now")).not.toBeChecked();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(
    page.getByRole("button", { name: "Pause", exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("region", { name: "Pause menu" })).toBeHidden();
});

test.describe("Crafting on a touch viewport", () => {
  test.use({ hasTouch: true });

  test("Keeps the close button visible while recipe content scrolls at short heights", async ({
    page,
  }) => {
    await startAtCraftingCamp(page);
    const dialog = page.getByRole("dialog", { name: "Campfire crafting" });
    const close = dialog.getByRole("button", { name: "Close" });
    const showLocked = dialog.getByLabel("Show locked recipes");
    const search = dialog.getByRole("searchbox");
    await page.setViewportSize({ width: 390, height: 320 });
    expect(
      await page.evaluate(() => matchMedia("(pointer: coarse)").matches),
    ).toBe(true);
    for (const dimensions of [
      { width: 390, height: 320 },
      { width: 700, height: 260 },
    ]) {
      await page.setViewportSize(dimensions);
      const closeBox = await close.boundingBox();
      const searchBox = await search.boundingBox();
      if (!closeBox || !searchBox) throw new Error("Missing crafting controls");
      expect(closeBox.height).toBeGreaterThanOrEqual(44);
      expect(closeBox.width).toBeGreaterThanOrEqual(44);
      expect(searchBox.height).toBeGreaterThanOrEqual(44);
      const viewport = await dialog.boundingBox();
      if (!viewport) throw new Error("Missing crafting dialog");
      expect(viewport.x).toBeGreaterThanOrEqual(0);
      expect(viewport.x + viewport.width).toBeLessThanOrEqual(dimensions.width);
      expect(viewport.y + viewport.height).toBeLessThanOrEqual(
        dimensions.height,
      );
      if (!(await showLocked.isChecked())) await showLocked.tap();
      const last = dialog.getByRole("heading", {
        name: /Heavy Wrought-Iron Helm/,
      });
      await last.scrollIntoViewIfNeeded();
      await expect(last).toBeInViewport();
      await expect(close).toBeInViewport();
      const scroll = dialog.getByTestId("recipe-scroll");
      expect(await scroll.evaluate((node) => node.scrollTop)).toBeGreaterThan(
        0,
      );
      expect(
        await scroll.evaluate((node) => node.scrollWidth),
      ).toBeLessThanOrEqual(
        Math.ceil(
          await scroll.evaluate((node) => node.getBoundingClientRect().width),
        ),
      );
    }
    await close.tap();
    await expect(dialog).toBeHidden();
  });
});

test("Viewing a new recipe without filters leaves keyboard focus on that recipe", async ({
  page,
}) => {
  await startAtCraftingCamp(page);
  const panel = page.getByRole("region", { name: "Campfire crafting" });
  const name = "Propagate a Snowberry Cutting";
  const view = panel.getByRole("button", { name: `View new recipe: ${name}` });
  await view.press("Enter");
  await expect(view).toHaveCount(0);
  await expect(panel.getByRole("heading", { name })).toBeFocused();
});
