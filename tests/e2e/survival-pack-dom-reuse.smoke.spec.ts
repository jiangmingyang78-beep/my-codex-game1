import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

async function reopenChest(page: Page) {
	await page.goto("/survival.html");
	await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
	const box = (await page.locator("#game").boundingBox())!;
	await page.mouse.click(
		box.x + (176 * box.width) / 384,
		box.y + (112 * box.height) / 224,
	);
	await expect(page.locator("#storageDirection")).toHaveValue("input");
}

async function openChest(page: Page) {
	await page.goto("/survival.html");
	await page.locator("#openWorld").click();
	await page.locator("#seedInput").fill("52");
	await page.locator("#createWorld").click();
	await page.locator("#saveFarm").click();
	await page.goto("/env.json");
	const key = await page.evaluate(() => {
		const key = Object.keys(localStorage).find(
			(name) => name.includes("emberwood-survival-1") && name.endsWith("-52"),
		);
		if (!key) throw new Error("Missing temporary seed 52 save");
		const save = JSON.parse(localStorage.getItem(key)!);
		save.survival.builds["804"] = "jianzhu-0012";
		save.survival.facilityStates["804"] = {
			hp: 40,
			direction: "input",
			stock: { "cailiao-0001": 4 },
		};
		localStorage.setItem(key, JSON.stringify(save));
		return key;
	});
	await reopenChest(page);
	return key;
}

const surfaces = [
	{ label: "stock rows", selector: "#packStock" },
	{ label: "recipe controls", selector: "#recipeList" },
	{ label: "chest items", selector: "#storageSlots" },
	{ label: "selected ingredient tray", selector: "#craftSlots" },
] as const;

for (const { label, selector } of surfaces) {
	test(`Changing the automation role preserves unchanged ${label}`, async ({
		page,
	}) => {
		const key = await openChest(page);
		if (selector === "#craftSlots")
			await page
				.getByRole("button", { name: "Preview Bandage ingredients" })
				.click();
		const surface = page.locator(selector);
		expect(await surface.locator(":scope > *").count()).toBeGreaterThan(0);
		const initial = await surface.evaluate((element) => {
			const probe = { first: element.firstElementChild, replaces: 0 };
			const observer = new MutationObserver((records) => {
				for (const record of records)
					probe.replaces += record.removedNodes.length;
			});
			observer.observe(element, { childList: true });
			Reflect.set(window, "packDomProbe", probe);
			return element.children.length;
		});
		await page.locator("#storageDirection").selectOption("output");
		await expect(page.locator("#storageDirection")).toHaveValue("output");
		expect(
			await page.evaluate(
				(key) =>
					JSON.parse(localStorage.getItem(key)!).survival.facilityStates["804"]
						.direction,
				key,
			),
		).toBe("output");
		const final = await surface.evaluate((element) => {
			const probe = Reflect.get(window, "packDomProbe");
			return {
				same: element.firstElementChild === probe.first,
				replacements: probe.replaces,
				children: element.children.length,
			};
		});
		expect(final, `Compare the repaint of ${label}`).toEqual({
			same: true,
			replacements: 0,
			children: initial,
		});
	});
}

test("Taking the last stack shows an empty chest and persists the transfer", async ({
	page,
}) => {
	const key = await openChest(page);
	const storedWood = page.locator('#storageSlots [data-storage-item="wood"]');
	const packWood = page
		.locator("#packStock > .stock-item")
		.filter({ has: page.locator('[data-lookup-item="wood"]') })
		.locator(".count");
	const before = Number(await packWood.textContent());
	const status = page.locator("#storageStatus");
	await expect(status).toHaveText("1 / 12 item types");
	await expect(storedWood).toContainText("4");
	await storedWood.click();
	await expect(storedWood).toHaveCount(0);
	await expect(packWood).toHaveText(String(before + 4));
	const empty = "Chest empty · Holds up to 12 item types";
	await expect(status).toHaveText(empty);
	expect(
		await page.evaluate(
			(key) =>
				JSON.parse(localStorage.getItem(key)!).survival.stock["cailiao-0001"],
			key,
		),
	).toBe(before + 4);
	await reopenChest(page);
	await expect(storedWood).toHaveCount(0);
	await expect(status).toHaveText(empty);
	const packStack = page
		.locator('#packStackSlots [data-pack-cell][data-lookup-item="wood"]')
		.first();
	await packStack.click({ modifiers: ["Shift"] });
	await expect(storedWood).toBeVisible();
	await expect(status).toHaveText("1 / 12 item types");
});
