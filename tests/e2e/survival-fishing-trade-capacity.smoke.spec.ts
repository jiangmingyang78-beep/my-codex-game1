import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

const bag = "emberwood-survival-1:g6-52";
const chestCell = "804";
const wood = "cailiao-0001";
const quartz = "cailiao-0008";
const copper = "cailiao-0009";
const pocketWatch = "cailiao-0040";

async function prepareTrade(page: Page) {
	await page.goto("/survival.html");
	await page.locator("#openWorld").click();
	await page.locator("#seedInput").fill("52");
	await page.locator("#createWorld").click();
	await page.locator("#saveFarm").click();
	await page.goto("/env.json");
	await page.evaluate(
		({ bag, chestCell, wood, pocketWatch }) => {
			const doc = JSON.parse(localStorage.getItem(bag)!);
			const { survival } = doc;
			for (const key of Object.keys(survival.stock)) survival.stock[key] = 0;
			survival.stock[wood] = 47 * 99;
			survival.stock[pocketWatch] = 1;
			survival.packSlots = Array(48).fill(null);
			survival.builds[chestCell] = "jianzhu-0012";
			survival.facilityStates[chestCell] = { hp: 40, stock: {} };
			localStorage.setItem(bag, JSON.stringify(doc));
		},
		{ bag, chestCell, wood, pocketWatch },
	);
	await page.goto("/survival.html");
	await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
	return () =>
		page.evaluate(
			(slot) => JSON.parse(localStorage.getItem(slot)!).survival,
			bag,
		);
}

test("A fishing trade needs room for both rewards and can be retried without losing the watch", async ({
	page,
}) => {
	const read = await prepareTrade(page);
	const start = await read();
	const trade = page.locator('#packStock [data-exchange="oldPocketWatch"]');
	const slots = page.locator("#packStackSlots [data-pack-cell]");
	await page.locator("#openPack").click();
	await expect(slots).toHaveCount(48);
	await expect(trade).toContainText("Trade needs 1 more pack slot.");
	await expect(trade).toHaveAccessibleName(/Trade needs 1 more pack slot/);
	await trade.click();
	await expect(page.locator("#packStatus")).toHaveText(
		"Trade needs 1 more pack slot.",
	);
	await expect(slots).toHaveCount(48);
	await expect(trade).toBeVisible();
	await page.locator("#closePack").click();
	await page.locator("#saveFarm").click();
	expect((await read()).stock).toEqual(start.stock);

	const game = (await page.locator("#game").boundingBox())!;
	await page.mouse.click(
		game.x + (176 * game.width) / 384,
		game.y + (112 * game.height) / 224,
	);
	await expect(page.locator("#storagePanel")).toBeVisible();
	await page
		.locator('#packStackSlots [data-lookup-item="wood"]')
		.first()
		.click({ modifiers: ["Shift"] });
	await expect(
		page.locator('#storageSlots [data-storage-item="wood"]'),
	).toContainText("×99");
	await page.locator("#closePack").click();

	await page.locator("#openPack").click();
	await expect(trade).not.toContainText("more pack slot");
	await expect(trade).not.toHaveAccessibleName(/more pack slot/);
	await trade.click();
	await expect(page.locator("#packStatus")).toContainText(
		"Exchanged Old Pocket Watch",
	);
	await expect(slots).toHaveCount(48);
	await expect(trade).toHaveCount(0);
	await page.locator("#closePack").click();
	await page.reload();
	await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
	const after = await read();
	expect(after.stock[wood]).toBe(46 * 99);
	expect(after.stock[pocketWatch]).toBe(0);
	expect(after.stock[copper]).toBe(1);
	expect(after.stock[quartz]).toBe(1);
	expect(after.facilityStates[chestCell].stock[wood]).toBe(99);
});
