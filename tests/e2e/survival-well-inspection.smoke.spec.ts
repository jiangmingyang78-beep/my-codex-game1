import { expect, test } from "./browser-fixture";

test("the camp well explains manual refill and the upgrade's equipped-can radius", async ({
	page,
}) => {
	const details = page.getByRole("complementary", { name: "World details" });
	const water = page.locator("#quickSlots").getByRole("button", {
		name: /Watering Can/i,
	});
	const start = async () => {
		await page.goto("/survival.html");
		await expect(page.locator("#mapCoordinates")).toHaveText("9, 13");
	};
	await page.goto("/survival.html");
	await page.locator("#openWorld").click();
	await page.locator("#seedInput").fill("52");
	await page.locator("#createWorld").click();
	await expect(page.locator("#worldSeed")).toContainText("52");
	await page.locator("#saveFarm").click();
	await page.goto("/env.json");
	const slot = await page.evaluate(() =>
		Object.keys(localStorage).find((key) =>
			/^emberwood-survival-1:g\d+-52$/.test(key),
		),
	);
	if (!slot) throw new Error("Seed 52 save is missing");
	const stage = (restored: boolean) =>
		page.evaluate(
			({ slot, restored }) => {
				const serialized = localStorage.getItem(slot);
				if (!serialized) throw new Error("Seed 52 save is missing");
				const save = JSON.parse(serialized);
				Object.assign(save.hero, { x: 9 * 16 + 8, y: 13 * 16 + 8 });
				save.survival.stock["cailiao-0005"] = 0;
				save.survival.campProjects = restored
					? { wellhead: { wood: 6, stone: 5 } }
					: {};
				localStorage.setItem(slot, JSON.stringify(save));
			},
			{ slot, restored },
		);
	const read = () =>
		page.evaluate((key) => {
			const serialized = localStorage.getItem(key);
			if (!serialized) throw new Error("Seed 52 save is missing");
			return JSON.parse(serialized).survival;
		}, slot);

	async function wellPoint() {
		const box = await page.locator("#game").boundingBox();
		if (!box) throw new Error("Survival canvas is missing");
		return {
			x: box.x + (208 * box.width) / 384,
			y: box.y + box.height / 2,
		};
	}

	async function inspect(automatic: string) {
		const at = await wellPoint();
		await page.mouse.move(at.x, at.y);
		await page.keyboard.press("F1");
		await expect(details).toContainText("Well");
		await expect(details).toContainText("Manual refill");
		await expect(details).toContainText("Use the Watering Can on this well.");
		await expect(details).toContainText("Automatic refill");
		await expect(details).toContainText(automatic);
		await page.keyboard.press("Escape");
	}

	await stage(false);
	await start();
	await water.click();
	await inspect("Complete Restore the Well in Camp.");
	await page.locator("#saveFarm").click();
	expect((await read()).stock["cailiao-0005"]).toBe(0);
	const at = await wellPoint();
	await page.mouse.click(at.x, at.y);
	await expect(page.locator("#message")).toHaveText("Watering Can refilled: 6/6.");
	await page.mouse.click(at.x, at.y);
	await expect(page.locator("#message")).toHaveText("Watering Can is already full: 6/6.");
	await page.locator("#saveFarm").click();
	expect((await read()).stock["cailiao-0005"]).toBe(6);

	await page.goto("/env.json");
	await stage(true);
	await start();
	await inspect("Within 2 tiles with the Watering Can equipped.");
	await water.click();
	await expect(water).toHaveAccessibleName(/Watering Can · Water 6\/6$/);
	await page.locator("#saveFarm").click();
	const state = await read();
	expect(state.stock["cailiao-0005"]).toBe(6);
	expect(state.campProjects.wellhead).toEqual({ wood: 6, stone: 5 });
});
