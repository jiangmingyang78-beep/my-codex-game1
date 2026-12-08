import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

type Case = "types" | "stack" | "pack" | "processor" | "altar" | "partial";
const cases: Record<Exclude<Case, "partial">, { name: string; message: string }> = {
	types: {
		name: "A chest at 12 item types explains why it cannot accept a new type",
		message: "Chest holds only 12 item types. Remove a different item first.",
	},
	stack: {
		name: "A chest at the item limit names the full stack",
		message: "Wood is at the storage limit (99). Take some out first.",
	},
	pack: {
		name: "Taking something from a chest with a full pack explains what to free",
		message: "Pack is full. Free a slot or make room in an existing stack.",
	},
	processor: {
		name: "The charcoal kiln refuses Stone and tells the player to add Wood",
		message: "Wrong ingredient. Accepted: Wood.",
	},
	altar: {
		name: "The Agni Altar lists primary and alternative ingredients once",
		message:
			"Wrong ingredient. Accepted: Homa Ghee, Wheat, Warming Herb Pouch, Wood.",
	},
};

async function openContainer(page: Page, scenario: Case) {
	await page.goto("/survival.html");
	await page.locator("#openWorld").click();
	await page.locator("#seedInput").fill("52");
	await page.locator("#createWorld").click();
	await page.locator("#saveFarm").click();
	await page.goto("/env.json");
	const key = await page.evaluate((scenario) => {
		const key = Object.keys(localStorage).find(
			(key) => key.includes("emberwood-survival-1") && key.endsWith("-52"),
		);
		if (!key) throw new Error("Missing temporary world");
		const save = JSON.parse(localStorage.getItem(key) ?? "null");
		const { survival } = save;
		survival.builds["804"] =
			scenario === "processor"
				? "jianzhu-0015"
				: scenario === "altar"
					? "jianzhu-0020"
					: "jianzhu-0012";
		const stock: Record<string, number> = {};
		if (scenario === "types") {
			for (let id = 2; id <= 13; id++)
				stock[`cailiao-${String(id).padStart(4, "0")}`] = 1;
		}
		if (scenario === "stack") stock["cailiao-0001"] = 99;
		if (scenario === "pack") {
			stock["cailiao-0007"] = 2;
			survival.stock["cailiao-0001"] = 48 * 99;
			survival.stock["cailiao-0007"] = 0;
		}
    if (scenario === "partial") {
      for (const id of Object.keys(survival.stock)) survival.stock[id] = 0;
      stock["cailiao-0007"] = 99;
      survival.stock["cailiao-0001"] = 47 * 99;
      survival.stock["cailiao-0007"] = 97;
      survival.packSlots = Array(48).fill(null);
    }
		const machine = scenario === "processor" || scenario === "altar";
		if (machine) survival.stock["cailiao-0002"] = 3;
		survival.facilityStates["804"] = {
			hp: machine ? 100 : 40,
			stock,
		};
		localStorage.setItem(key, JSON.stringify(save));
		return key;
	}, scenario);
	await page.goto("/survival.html");
	await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
	const box = await page.locator("#game").boundingBox();
	if (!box) throw new Error("Missing game canvas");
	await page.mouse.click(
		box.x + (176 * box.width) / 384,
		box.y + (112 * box.height) / 224,
	);
	await expect(page.locator("#storagePanel")).toBeVisible();
	return () =>
		page.evaluate(
			(key) => JSON.parse(localStorage.getItem(key) ?? "null"),
			key,
		);
}

for (const scenario of Object.keys(cases) as (keyof typeof cases)[]) {
	test(cases[scenario].name, async ({ page }) => {
		const read = await openContainer(page, scenario);
		const before = await read();
		if (scenario === "pack") {
			await page.locator('#storageSlots [data-storage-item="wool"]').click();
		} else {
			const item =
				scenario === "processor" || scenario === "altar" ? "stone" : "wood";
			await page
				.locator(`#packStackSlots [data-lookup-item="${item}"]`)
				.first()
				.click({ modifiers: ["Shift"] });
		}
		await expect(page.locator("#storageStatus")).toHaveText(
			cases[scenario].message,
			{ timeout: 2500 },
		);
		await expect(page.locator("#storageStatus")).toHaveAttribute(
			"role",
			"status",
		);
		await page.locator("#closePack").click();
		await page.locator("#saveFarm").click();
		const after = await read();
		expect(after.survival.stock).toEqual(before.survival.stock);
		expect(after.survival.facilityStates["804"].stock).toEqual(
			before.survival.facilityStates["804"].stock,
		);
	});
}

test("Taking wool fills only the two spaces left in an existing stack", async ({
	page,
}) => {
	const read = await openContainer(page, "partial");
	const wool = page.locator('#storageSlots [data-storage-item="wool"]');
	await expect(wool).toContainText("×99");
	await wool.click();
	await expect(wool).toContainText("×97");
	await expect(
		page.locator('#packStackSlots button[data-lookup-item="wool"]'),
	).toHaveText(/99/);
	await wool.click();
	await expect(page.locator("#storageStatus")).toHaveText(cases.pack.message);
	await page.locator("#closePack").click();
	await page.locator("#saveFarm").click();
	const after = (await read()).survival;
	expect(after.stock["cailiao-0007"]).toBe(99);
	expect(after.facilityStates["804"].stock["cailiao-0007"]).toBe(97);
	await page.reload();
	await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
	expect((await read()).survival.stock["cailiao-0007"]).toBe(99);
});
