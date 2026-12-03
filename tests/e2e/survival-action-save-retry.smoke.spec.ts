import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

const slot = "emberwood-survival-1:g5-52";
const saved = (page: Page) =>
	page.evaluate((key) => localStorage.getItem(key), slot);

async function seed(page: Page) {
	await page.goto("/survival.html");
	await page.locator("#openWorld").click();
	await page.locator("#seedInput").fill("52");
	await page.locator("#createWorld").click();
	await page.locator("#saveFarm").click();
	await page.goto("/env.json");
	await page.evaluate((key) => {
		const doc = JSON.parse(localStorage.getItem(key)!);
		doc.hero.hp = 3;
		doc.survival.stock["zhiliao-0001"] = 1;
		doc.survival.stock["cailiao-0039"] = 1;
		doc.survival.stock["cailiao-0002"] = 3;
		doc.survival.quickbar[4] = null;
		doc.survival.builds["804"] = "jianzhu-0012";
		doc.survival.facilityStates["804"] = {
			hp: 40,
			direction: "input",
			stock: { "cailiao-0001": 4 },
		};
		localStorage.setItem(key, JSON.stringify(doc));
	}, slot);
	await page.goto("/survival.html");
	await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
	const before = await saved(page);
	if (!before) throw new Error("Missing disposable checkpoint");
	await page.evaluate((key) => {
		const native = Storage.prototype.setItem;
		Reflect.set(window, "actionWriteBlocked", true);
		Reflect.set(window, "deniedActionWrites", 0);
		Storage.prototype.setItem = function (item, value) {
			if (
				this === localStorage &&
				item === key &&
				Reflect.get(window, "actionWriteBlocked")
			) {
				Reflect.set(
					window,
					"deniedActionWrites",
					Number(Reflect.get(window, "deniedActionWrites")) + 1,
				);
				throw new DOMException(
					"Disposable test quota reached",
					"QuotaExceededError",
				);
			}
			native.call(this, item, value);
		};
	}, slot);
	return before;
}

async function finish(page: Page, before: string, selector: string) {
	await expect(page.locator(selector)).toContainText(
		"save again before leaving",
		{ timeout: 2500 },
	);
	expect(
		await page.evaluate(() => Reflect.get(window, "deniedActionWrites")),
	).toBeGreaterThan(0);
	expect(await saved(page)).toBe(before);
	await page.evaluate(() => Reflect.set(window, "actionWriteBlocked", false));
	await page.locator("#closePack").click();
	await page.locator("#saveFarm").click();
	await expect(page.locator("#message")).toHaveText("Survival progress saved.");
	await page.reload();
	await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
	await page.locator("#saveFarm").click();
	return JSON.parse((await saved(page))!);
}

test("Using one Bandage warns about the failed checkpoint, then saves health and count exactly once", async ({
	page,
}) => {
	const before = await seed(page);
	await page.locator("#openPack").click();
	await page.locator('#packStock [data-use="bandage"]').click();
	await expect(page.locator("#packStatus")).toContainText("Used Bandage");
	const after = await finish(page, before, "#packStatus");
	expect(after.hero.hp).toBe(5);
	expect(after.survival.stock["zhiliao-0001"] ?? 0).toBe(0);
});

test("A failed checkpoint after an Old Copper Bell exchange keeps the one-time exchange recoverable", async ({
	page,
}) => {
	const before = await seed(page);
	await page.locator("#openPack").click();
	await page.locator('#packStock [data-exchange="oldCopperBell"]').click();
	await expect(page.locator("#packStatus")).toContainText(
		"Exchanged Old Copper Bell",
	);
	const after = await finish(page, before, "#packStatus");
	expect(after.survival.stock["cailiao-0039"] ?? 0).toBe(0);
	expect(after.survival.stock["cailiao-0009"]).toBe(
		(JSON.parse(before).survival.stock["cailiao-0009"] ?? 0) + 2,
	);
});

test("A failed checkpoint after transferring four Wood explains how not to lose the inventory move", async ({
	page,
}) => {
	const before = await seed(page);
	const box = (await page.locator("#game").boundingBox())!;
	await page.mouse.click(
		box.x + (176 * box.width) / 384,
		box.y + (112 * box.height) / 224,
	);
	await page.locator('#storageSlots [data-storage-item="wood"]').click();
	const after = await finish(page, before, "#storageStatus");
	expect(after.survival.stock["cailiao-0001"]).toBe(
		JSON.parse(before).survival.stock["cailiao-0001"] + 4,
	);
	expect(after.survival.facilityStates["804"].stock["cailiao-0001"] ?? 0).toBe(
		0,
	);
});

test("A failed checkpoint after a quick-slot assignment warns without losing its in-session selection", async ({
	page,
}) => {
	const before = await seed(page);
	await page.locator("#openPack").click();
	await page.locator('#packQuickSlots [data-quick-slot="4"]').click();
	await page.locator("#packQuickItem").selectOption("cailiao-0002");
	await expect(page.locator("#packStatus")).toContainText("Slot 5");
	const after = await finish(page, before, "#packStatus");
	expect(after.survival.quickbar[4]).toBe("cailiao-0002");
	expect(after.survival.stock["cailiao-0002"]).toBe(
		JSON.parse(before).survival.stock["cailiao-0002"],
	);
});
