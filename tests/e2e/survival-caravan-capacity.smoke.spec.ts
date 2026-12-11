import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

const wood = "cailiao-0001";
const resin = "cailiao-0026";
const coal = "cailiao-0003";
const herb = "cailiao-0014";
const chest = "804";

async function readyCaravan(page: Page) {
	await page.goto("/survival.html");
	await page.locator("#openWorld").click();
	await page.locator("#seedInput").fill("42");
	await page.locator("#createWorld").click();
	await page.locator("#saveFarm").click();
	await page.goto("/env.json");
	const slot = await page.evaluate(
		({ wood, resin, chest }) => {
			const key = Object.keys(localStorage).find(
				(name) => name.includes("emberwood-survival-1") && name.endsWith("-42"),
			);
			if (!key) throw new Error("Missing seed 42");
			const save = JSON.parse(localStorage.getItem(key)!);
			const { survival } = save;
			for (const id of Object.keys(survival.stock)) survival.stock[id] = 0;
			survival.stock[wood] = 47 * 99;
			survival.stock[resin] = 1;
			survival.packSlots = Array(48).fill(null);
			survival.peacefulNight = true;
			survival.age = 40;
			survival.builds[chest] = "jianzhu-0012";
			survival.facilityStates[chest] = { hp: 40, stock: {} };
			localStorage.setItem(key, JSON.stringify(save));
			return key;
		},
		{ wood, resin, chest },
	);
	await page.goto("/survival.html");
	await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
	const raw = () => page.evaluate((key) => localStorage.getItem(key)!, slot);
	return { raw, read: async () => JSON.parse(await raw()).survival };
}

test("A Ridge order previews the one slot needed and preserves the choice until it fits", async ({
	page,
}) => {
	const { raw, read } = await readyCaravan(page);
	const tech = page.locator("#openTech");
	const status = page.locator("#techStatus");
	const supplyOrders = page.locator("#supplyOrders");
	const ridge = supplyOrders.locator('[data-route="ridge"]');
	const hearth = supplyOrders.locator('[data-route="hearth"]');
	await tech.click();
	await expect(ridge.locator("..")).toContainText("Lamp crew");
	const before = await raw();
	const hearthLabel = await hearth.textContent();
	const hearthWasEnabled = await hearth.isEnabled();
	await expect(ridge).toBeDisabled();
	await expect(ridge).toHaveText("Free 1 pack slot");
	// Check the normal disabled control and the underlying settlement guard.
	await ridge.dispatchEvent("click");
	await expect(status).toHaveText("Free 1 pack slot for the delivery rewards.");
	await expect(ridge.locator("..")).toContainText("Lamp crew");
	expect(await hearth.textContent()).toBe(hearthLabel);
	expect(await hearth.isEnabled()).toBe(hearthWasEnabled);
	expect(await raw()).toBe(before);

	await page.locator("#closeTech").click();
	await page.locator("#saveFarm").click();
	const afterRefusal = await read();
	const original = JSON.parse(before).survival;
	expect(afterRefusal.stock).toEqual(original.stock);
	expect(afterRefusal.supplyLedger).toEqual(original.supplyLedger);
	const box = (await page.locator("#game").boundingBox())!;
	await page.mouse.click(
		box.x + (176 * box.width) / 384,
		box.y + box.height / 2,
	);
	await expect(page.locator("#storagePanel")).toBeVisible();
	await expect(page.locator("#packStackSlots [data-pack-cell]")).toHaveCount(
		48,
	);
	await page
		.locator('#packStackSlots [data-lookup-item="wood"]')
		.first()
		.click({ modifiers: ["Shift"] });
	await expect(
		page.locator('#storageSlots [data-storage-item="wood"]'),
	).toContainText("×99");
	await page.locator("#closePack").click();

	await tech.click();
	await expect(ridge).toBeEnabled();
	await expect(ridge).toHaveText("Deliver");
	await ridge.click();
	await expect(status).toContainText("Ridge Caravan received Lamp crew.");
	await expect(ridge).toBeDisabled();
	await expect(hearth).toBeDisabled();
	await page.locator("#closeTech").click();
	await page.reload();
	await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
	const after = await read();
	expect(after.supplyLedger).toEqual({
		lastDay: 1,
		deliveries: { hearth: 0, ridge: 1 },
	});
	expect(after.stock[wood]).toBe(46 * 99);
	expect(after.stock[resin]).toBe(0);
	expect(after.stock[coal]).toBe(2);
	expect(after.stock[herb]).toBe(1);
	expect(after.facilityStates[chest].stock[wood]).toBe(99);
	await page.locator("#openPack").click();
	await expect(page.locator("#packStackSlots [data-pack-cell]")).toHaveCount(
		48,
	);
});
