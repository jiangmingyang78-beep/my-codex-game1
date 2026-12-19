import { launchAdventure, launchSurvival } from "./launch";
import { expect, test } from "./browser-fixture";

test.use({ hasTouch: true, viewport: { width: 430, height: 850 } });

test("Survival touch controls cover lookup, batch craft, split, deposit and coverage", async ({ page }) => {
  test.setTimeout(60_000);
  await launchSurvival(page);
  await expect(page.locator("#openPack")).toBeVisible();
  await page.locator("#saveFarm").tap();
  await page.goto("/");
  const key = await page.evaluate(() => {
    const key = Object.keys(localStorage).find((id) => id.includes("emberwood-survival-1"))!;
    const save = JSON.parse(localStorage.getItem(key)!);
    Object.assign(save.hero, { x: 88, y: 264 });
    save.survival.builds["855"] = "jianzhu-0012";
    save.survival.facilityStates["855"] = { hp: 40, progress: 0, stock: { "cailiao-0001": 2 } };
    localStorage.setItem(key, JSON.stringify(save));
    return key;
  });
  await launchSurvival(page);
  await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");

  for (const mode of ["light", "influence", "automation", "off", "light"]) {
    await page.locator("#cycleCoverage").tap();
    await expect(page.locator("#coverageStatus")).toHaveAttribute("data-mode", mode);
  }

  const canvas = page.locator("#game");
  await canvas.scrollIntoViewIfNeeded();
  const box = (await canvas.boundingBox())!;
  await canvas.tap({ position: { x: box.width / 2, y: box.height * 128 / 224 } });
  await expect(page.locator("#storageTitle")).toHaveText("Storage Chest");

  const slots = page.locator("#packStackSlots");
  const seed = slots.locator('[data-pack-cell][data-lookup-item="seed"]');
  await seed.tap();
  const details = page.getByRole("button", { name: "Item details", exact: true });
  await details.tap();
  const lookup = page.getByRole("dialog", { name: "Item lookup" });
  await expect(lookup).toBeVisible();
  const name = await lookup.locator("h2").textContent();
  await lookup.locator("li").filter({ hasText: "Crafting · Seeds" })
    .getByRole("button", { name: /^Wheat ×1$/i }).tap();
  await expect(lookup.locator("h2")).toHaveText("Wheat");
  await lookup.getByRole("button", { name: "Back", exact: true }).tap();
  await expect(lookup.locator("h2")).toHaveText(name!);
  await lookup.getByRole("button", { name: "Uses · U", exact: true }).tap();
  await expect(lookup.getByRole("button", { name: "Uses · U", exact: true })).toHaveAttribute("aria-pressed", "true");
  await lookup.getByRole("button", { name: "Close item lookup" }).tap();
  await expect(lookup).toBeHidden();
  await expect(details).toBeFocused();
  await expect(page.locator("#packDialog")).toBeVisible();

  const recipe = page.locator('[data-recipe="seed"]');
  await recipe.getByRole("button", { name: "Craft batch" }).tap();
  await expect(page.locator("#packStatus")).toContainText("Crafted 4");
  await expect(seed).toHaveAttribute("aria-label", /×8$/);
  await recipe.getByRole("button", { name: /^Preview/ }).tap();
  const wheat = page.locator('#craftSlots li[data-lookup-item="wheat"]');
  await expect(wheat.locator("b")).toHaveText("1 short");
  await expect(wheat).toHaveAttribute("aria-label", "Wheat, need 1, missing 1");

  const wood = slots.locator('[data-pack-cell][data-lookup-item="wood"]');
  await wood.tap();
  await page.getByRole("button", { name: "Split stack", exact: true }).tap();
  const empty = slots.getByRole("button", { name: /^Empty slot/ });
  const first = Number(await empty.nth(0).getAttribute("data-pack-cell"));
  const second = Number(await empty.nth(1).getAttribute("data-pack-cell"));
  const destination = (index: number) => slots.locator(`[data-pack-cell="${index}"]`);
  await destination(first).tap();
  await destination(second).tap();
  await page.getByRole("button", { name: "Apply split (2)", exact: true }).tap();
  await expect(destination(first)).toHaveAttribute("aria-label", "Wood ×2");
  await expect(destination(second)).toHaveAttribute("aria-label", "Wood ×1");

  await destination(second).tap();
  await page.getByRole("button", { name: "Deposit stack", exact: true }).tap();
  const storedWood = page.locator('#storageSlots [data-storage-item="wood"]');
  await expect(storedWood).toHaveText(/Wood ×3/);
  await expect(destination(first)).toHaveAttribute("aria-label", "Wood ×2");
  await expect(destination(second)).toHaveAttribute("aria-label", /^Empty slot/);
  await page.getByRole("button", { name: "Stack matching items" }).tap();
  await expect(storedWood).toHaveText(/Wood ×5/);
  await expect(wood).toHaveCount(0);
  await page.reload();
  await expect(page.locator("#openPack")).toBeVisible();
  const saved = await page.evaluate((id) => JSON.parse(localStorage.getItem(id)!).survival, key);
  expect(saved.facilityStates["855"].stock).toEqual({ "cailiao-0001": 5 });
  expect(saved.stock["cailiao-0002"]).toBe(1);
});

test("Adventure touch toggles its coverage layer", async ({ page }) => {
  await page.goto("/");
  await launchAdventure(page);
  await page.getByRole("button", { name: "New Game", exact: true }).tap();
  await expect(page.locator("[data-adventure-touch]")).toBeVisible();
  const button = page.getByRole("button", { name: "Coverage", exact: true });
  await button.tap();
  await expect(page.locator(".coverage-status")).toHaveText("Light coverage · H");
  await button.tap();
  await expect(page.locator(".coverage-status")).toHaveText("Coverage off · H");
});

test("Survival keeps touch targets stable across in-gesture HUD updates", async ({ page }) => {
  await launchSurvival(page);
  const button = page.locator("#cycleCoverage");
  const status = page.locator("#coverageStatus");
  await expect(page.locator("#mapCoordinates")).toHaveText(/^\d+, \d+$/);
  await expect(page.locator("#weatherLabel")).toBeVisible();

  // Change only displayed text during a real tap. The browser must deliver the
  // click to Coverage even if a weather tick lands between press and release.
  for (const width of [430, 360]) {
    await page.setViewportSize({ width, height: 850 });
    for (const [mode, weather, zone, message] of [
      ["light", "Cold, Clear Breeze", "The meadow", "Dawn"],
      ["influence", "Cold, Clear Breeze", "The meadow", "Back at camp."],
      ["automation", "Fox Wedding Sunshower", "The meadow", "Fox Wedding Sunshower"],
      ["off", "Cold, Clear Breeze", "Campfire Camp", "A cold wind crosses the meadow. ".repeat(9)],
    ]) {
      await button.evaluate((node, labels) => {
        const canvas = document.querySelector("#game")!;
        node.addEventListener("touchstart", () => {
          const top = canvas.getBoundingClientRect().top;
          const weather = document.querySelector("#weatherLabel")!;
          if (labels.weather === "Fox Wedding Sunshower") {
            weather.textContent = "Cold, Clear Breeze";
            const rect = () => {
              const { x, y, width, height } = node.getBoundingClientRect();
              return [x, y, width, height, canvas.getBoundingClientRect().top];
            };
            const before = rect();
            weather.textContent = labels.weather;
            node.dataset.weatherStable = String(rect().every((v, i) => v === before[i]));
          } else {
            weather.textContent = labels.weather;
          }
          document.querySelector("#zone")!.textContent = labels.zone;
          document.querySelector("#message")!.textContent = labels.message;
          node.dataset.testShift = String(canvas.getBoundingClientRect().top - top);
        }, { once: true, passive: true });
        delete node.dataset.weatherStable;
        delete node.dataset.testShift;
      }, { weather, zone, message });
      await button.tap();
      if (mode === "automation")
        await expect(button).toHaveAttribute("data-weather-stable", "true");
      await expect(button).toHaveAttribute("data-test-shift", "0");
      await expect(status).toHaveAttribute("data-mode", mode);
    }
  }
});
