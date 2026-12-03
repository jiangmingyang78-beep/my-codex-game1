import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

const slot = "emberwood-survival-1:g5-52";
const seedRecipe = (page: Page) =>
	page.locator('#recipeList [data-recipe="seed"]');
const stock = (page: Page) =>
	page.evaluate(
		(key) => JSON.parse(localStorage.getItem(key)!).survival.stock,
		slot,
	);

async function openPack(page: Page, crowded = false) {
	await page.goto("/survival.html");
	await page.locator("#openWorld").click();
	await page.locator("#seedInput").fill("52");
	await page.locator("#createWorld").click();
	await page.locator("#saveFarm").click();
	if (crowded) {
		await page.goto("/env.json");
		await page.evaluate((key) => {
			const save = JSON.parse(localStorage.getItem(key)!);
			const inventory = save.survival.stock;
			for (const id of Object.keys(inventory)) inventory[id] = 0;
			inventory["cailiao-0001"] = 46 * 99;
			inventory["cailiao-0002"] = 1;
			inventory["cailiao-0006"] = 2;
			save.survival.packSlots = [];
			localStorage.setItem(key, JSON.stringify(save));
		}, slot);
		await page.goto("/survival.html");
	}
	await page.locator("#openPack").click();
}

test("A desktop keyboard player can Tab to Craft batch and activate it without a modifier", async ({
	page,
}) => {
	await openPack(page);
	const recipe = seedRecipe(page);
	await recipe.locator("[data-craft]").focus();
	await page.keyboard.press("Tab");
	const batch = recipe.locator("[data-craft-batch]");
	await expect(batch).toBeFocused({ timeout: 2000 });
	await page.keyboard.press("Enter");
	await expect(page.locator("#packStatus")).toHaveText("Crafted 4 Seeds.");
	expect((await stock(page))["cailiao-0006"] ?? 0).toBe(0);
});

test("The active ingredient tray shows the total wheat needed by a batch", async ({
	page,
}) => {
	await openPack(page);
	await seedRecipe(page)
		.locator("[data-craft]")
		.click({ modifiers: ["Shift"] });
	await expect(
		page.locator('#craftSlots li[data-lookup-item="wheat"]'),
	).toHaveAttribute("aria-label", "Wheat, need 2, missing 0", { timeout: 750 });
});

test("Batch progress identifies the planned result before it settles", async ({
	page,
}) => {
	await openPack(page);
	const before = await stock(page);
	await seedRecipe(page)
		.locator("[data-craft]")
		.click({ modifiers: ["Shift"] });
	const status = page.locator("#packStatus");
	await expect(status).toHaveText("Crafting 4 Seeds…", { timeout: 750 });
	await expect(status).toHaveText("Crafted 4 Seeds.");
	await page.reload();
	await page.locator("#saveFarm").click();
	const after = await stock(page);
	expect(after["cailiao-0006"] ?? 0).toBe(before["cailiao-0006"] - 2);
	expect(after["cailiao-0004"]).toBe(before["cailiao-0004"] + 4);
});

test("An otherwise full pack explains disabled single craft but permits a batch that frees its wheat slot", async ({
	page,
}) => {
	await openPack(page, true);
	const recipe = seedRecipe(page);
	const craft = recipe.locator("[data-craft]");
	await expect(craft).toHaveText("Pack is full.", { timeout: 2500 });
	await expect(craft).toBeDisabled();
	await recipe.locator("[data-craft-batch]").click();
	await expect(page.locator("#packStatus")).toHaveText("Crafted 4 Seeds.");
	const after = await stock(page);
	expect(after["cailiao-0004"]).toBe(4);
	expect(after["cailiao-0006"] ?? 0).toBe(0);
});

test.describe("touch batch craft", () => {
	test.use({ hasTouch: true, viewport: { width: 640, height: 850 } });
	test("Touch preserves the tap-sized Craft batch target", async ({ page }) => {
		await openPack(page);
		const batch = seedRecipe(page).locator("[data-craft-batch]");
		await expect(batch).toBeVisible();
		expect((await batch.boundingBox())?.height).toBeGreaterThanOrEqual(44);
		await batch.tap();
		await expect(page.locator("#packStatus")).toHaveText("Crafted 4 Seeds.");
	});
});
