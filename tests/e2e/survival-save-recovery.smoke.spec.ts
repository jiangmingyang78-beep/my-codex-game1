import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

const slot = "emberwood-survival-1:g6-52";
const start = (page: Page) =>
	page.locator('[data-ocid="title.survival_button"]');
const retryHelp = /only in the current tab.*save again before leaving/i;

async function begin(page: Page) {
	await page.goto("/");
	await start(page).click();
	await page.locator("#openWorld").click();
	await page.locator("#seedInput").fill("52");
	await page.locator("#createWorld").click();
	await expect(page.locator("#worldSeed")).toContainText("52");
	await page.locator("#saveFarm").click();
	await expect(page.locator("#message")).toHaveText("Survival progress saved.");
}

async function blockCheckpoint(page: Page) {
	return page.evaluate((key) => {
		const before = localStorage.getItem(key);
		const native = Storage.prototype.setItem;
		Reflect.set(window, "stopCheckpoint", true);
		Reflect.set(window, "rejectedCheckpoint", 0);
		Storage.prototype.setItem = function (item, value) {
			if (
				this === localStorage &&
				item === key &&
				Reflect.get(window, "stopCheckpoint")
			) {
				Reflect.set(
					window,
					"rejectedCheckpoint",
					Number(Reflect.get(window, "rejectedCheckpoint")) + 1,
				);
				throw new DOMException(
					"Test checkpoint storage full",
					"QuotaExceededError",
				);
			}
			native.call(this, item, value);
		};
		return before;
	}, slot);
}
const recover = (page: Page) =>
	page.evaluate(() => Reflect.set(window, "stopCheckpoint", false));
const saved = (page: Page) =>
	page.evaluate((key) => localStorage.getItem(key), slot);

test("Manual checkpoint failure tells the player to retry before leaving", async ({
	page,
}) => {
	await begin(page);
	const bytes = await saved(page);
	await blockCheckpoint(page);
	await page.locator("#saveFarm").click();
	const message = page.locator("#message");
	await expect(message).toContainText("cannot write");
	await expect(message).toHaveText(retryHelp);
	expect(await saved(page)).toBe(bytes);
	await recover(page);
	await page.locator("#saveFarm").click();
	await expect(message).toHaveText("Survival progress saved.");
});

test("A crafted item is usable in the active session but warns when not saved", async ({
	page,
}) => {
	await begin(page);
	const bytes = await saved(page);
	await blockCheckpoint(page);
	await page.locator("#openPack").click();
	await page.locator('#recipeList [data-craft="seed"]').click();
	const nextControl = page.locator("#packQuickItem");
	await nextControl.focus();
	await expect(nextControl).toBeFocused();
	const status = page.locator("#packStatus");
	await expect(status).toContainText("Crafted 2 Seeds.");
	await expect(nextControl).toBeFocused();
	expect(
		await page.evaluate(() => Reflect.get(window, "rejectedCheckpoint")),
	).toBeGreaterThan(0);
	await expect(status).toHaveText(retryHelp);
	expect(await saved(page)).toBe(bytes);
	await recover(page);
	await page.locator("#closePack").click();
	await page.locator("#saveFarm").click();
	const stock = JSON.parse((await saved(page)) ?? "{}").survival.stock;
	const previous = JSON.parse(bytes ?? "{}").survival.stock;
	expect(stock["cailiao-0004"]).toBe((previous["cailiao-0004"] ?? 0) + 2);
	expect(stock["cailiao-0006"] ?? 0).toBe(previous["cailiao-0006"] - 1);
	await page.reload();
	await expect(page.locator("#worldSeed")).toContainText("52");
	await page.locator("#saveFarm").click();
	expect(JSON.parse((await saved(page)) ?? "{}").survival.stock).toEqual(stock);
});

test("A caravan delivery warns when not saved and does not repeat the reward", async ({
	page,
}) => {
	await begin(page);
	await page.goto("/");
	await page.evaluate((key) => {
		const save = JSON.parse(localStorage.getItem(key) ?? "{}");
		for (const id of [
			"cailiao-0001",
			"cailiao-0002",
			"cailiao-0006",
			"shiwu-0004",
			"cailiao-0025",
			"cailiao-0026",
		]) {
			save.survival.stock[id] = 10;
		}
		localStorage.setItem(key, JSON.stringify(save));
	}, slot);
	await start(page).click();
	await expect(page.locator("#worldSeed")).toContainText("52");
	const bytes = await blockCheckpoint(page);
	await page.locator("#openTech").click();
	const order = page.locator('#supplyOrders [data-route="hearth"]');
	await order.click();
	const status = page.locator("#techStatus");
	await expect(status).toContainText("You received");
	await expect(status).toHaveText(retryHelp);
	await expect(order).toBeDisabled();
	expect(await saved(page)).toBe(bytes);
	await recover(page);
	await page.locator("#closeTech").click();
	await page.locator("#saveFarm").click();
	const ledger = JSON.parse((await saved(page)) ?? "{}").survival.supplyLedger;
	expect(ledger.deliveries.hearth).toBe(1);
});

test("A comfort preference reports failed storage inside its dialog and clears on retry", async ({
	page,
}) => {
	await begin(page);
	const bytes = await saved(page);
	await blockCheckpoint(page);
	await page.locator("#survivalSettings").click();
	const modal = page.locator("#survivalSettingsDialog");
	const cozy = modal.locator("#cozyMode");
	const original = await cozy.isChecked();
	await cozy.setChecked(!original);
	const status = modal.locator("#survivalSettingsSaveStatus");
	await expect(status).toHaveAttribute("role", "status");
	await expect(status).toBeVisible();
	await expect(status).toHaveText(retryHelp);
	expect(await saved(page)).toBe(bytes);
	await recover(page);
	await cozy.setChecked(original);
	await expect(status).toHaveText("");
	expect(JSON.parse((await saved(page)) ?? "{}").survival.cozyMode).toBe(
		original,
	);
	await page.locator("#closeSurvivalSettings").click();
	await expect(page.locator("#survivalSettings")).toBeFocused();
});

test("Craft batch still spends the available wheat once and keeps its yield on reload", async ({
	page,
}) => {
	await begin(page);
	const before = JSON.parse((await saved(page)) ?? "{}").survival.stock;
	expect(before["cailiao-0006"]).toBe(2);
	await page.locator("#openPack").click();
	await page
		.locator('#recipeList [data-craft="seed"]')
		.click({ modifiers: ["Shift"] });
	await expect(page.locator("#packStatus")).toHaveText("Crafted 4 Seeds.");
	const after = JSON.parse((await saved(page)) ?? "{}").survival.stock;
	expect(after["cailiao-0006"] ?? 0).toBe(0);
	expect(after["cailiao-0004"]).toBe((before["cailiao-0004"] ?? 0) + 4);
	await page.reload();
	await expect(page.locator("#worldSeed")).toContainText("52");
	await page.locator("#saveFarm").click();
	expect(JSON.parse((await saved(page)) ?? "{}").survival.stock).toEqual(after);
});
