import { expect, test } from "./browser-fixture";

test("Animal Pen placement needs one open side for the chicken", async ({
	page,
}) => {
	await page.goto("/survival.html");
	await page.locator("#openWorld").click();
	await page.locator("#seedInput").fill("52");
	await page.locator("#createWorld").click();
	await page.locator("#saveFarm").click();
	await page.goto("/env.json");
	const key = await page.evaluate(() => {
		const slot = Object.keys(localStorage).find(
			(name) => name.includes("emberwood-survival-1") && name.endsWith("-52"),
		);
		if (!slot) throw new Error("Missing seed 52 test save");
		const run = JSON.parse(localStorage.getItem(slot)!);
		Object.assign(run.survival.stock, {
			"cailiao-0001": 12,
			"cailiao-0002": 4,
		});
		for (const id of ["753", "755", "704", "804"]) {
			run.survival.builds[id] = "jianzhu-0002";
		}
		localStorage.setItem(slot, JSON.stringify(run));
		return slot;
	});

	const read = () =>
		page.evaluate((slot) => {
			const { survival } = JSON.parse(localStorage.getItem(slot)!);
			return {
				pen: survival.builds["754"],
				animals: survival.animals.length,
				roost: survival.animals.at(-1)?.roost,
				wood: survival.stock["cailiao-0001"],
				stone: survival.stock["cailiao-0002"],
			};
		}, key);

	async function placePen() {
		const hero = await page.evaluate(
			(slot) => JSON.parse(localStorage.getItem(slot)!).hero,
			key,
		);
		await page.goto("/survival.html");
		await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
		const canvas = (await page.locator("#game").boundingBox())!;
		await page.keyboard.press("4");
		await page.locator("#blueprintBtn").click();
		await page.locator('#blueprintList [data-plan="coop"]').click();
		await page.mouse.click(
			canvas.x + ((192 + 72 - hero.x) * canvas.width) / 384,
			canvas.y + ((112 + 248 - hero.y) * canvas.height) / 224,
			{ button: "right" },
		);
	}

	const before = await read();
	await placePen();
	await expect(page.locator("#message")).toHaveText(
		"Leave one side of the Animal Pen open for the chicken.",
	);
	await page.locator("#saveFarm").click();
	expect(await read()).toEqual(before);

	await page.goto("/env.json");
	await page.evaluate((slot) => {
		const run = JSON.parse(localStorage.getItem(slot)!);
		Reflect.deleteProperty(run.survival.builds, "804");
		Reflect.deleteProperty(run.survival.builds, "755");
		localStorage.setItem(slot, JSON.stringify(run));
	}, key);
	await placePen();
	await expect(page.locator("#message")).toHaveText("Built Animal Pen.");
	await page.locator("#saveFarm").click();
	expect(await read()).toEqual({
		pen: "jianzhu-0006",
		animals: before.animals + 1,
		roost: { x: 88, y: 248 },
		wood: before.wood - 6,
		stone: before.stone - 2,
	});
});
