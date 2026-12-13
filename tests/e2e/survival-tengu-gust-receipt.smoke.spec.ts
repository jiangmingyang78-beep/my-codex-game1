import { expect, test } from "./browser-fixture";

test("Tengu Fan does not claim to extinguish a fire in clear Survival camp", async ({
	page,
}) => {
	const slot = "emberwood-survival-1:g6-52";
	const item = "gongju-0011";
	const saveButton = page.locator("#saveFarm");
	const read = () =>
		page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), slot);
	await page.goto("/survival.html");
	await page.locator("#openWorld").click();
	await page.locator("#seedInput").fill("52");
	await page.locator("#createWorld").click();
	await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
	await saveButton.click();
	const starting = await read();
	const { survival } = starting;
	Object.assign(survival, {
		hunger: 80,
		weather: { weatherId: "clear", remainingSec: 90 },
		peacefulNight: true,
	});
	survival.stock[item] = 1;
	survival.quickbar[2] = item;
	await page.goto("/env.json");
	await page.evaluate(
		([key, data]) => localStorage.setItem(key, JSON.stringify(data)),
		[slot, starting],
	);
	await page.goto("/survival.html");
	const equipped = page.locator('#quickSlots [data-quick-slot="2"]');
	await expect(equipped).toHaveAccessibleName(/Tengu Fan/);
	await equipped.click();
	await saveButton.click();
	const before = (await read()).survival;
	await page.locator("#game").click({ button: "right" });
	// The next game tick consumes the click and shows the receipt after saving.
	await expect(page.locator("#message")).toHaveText(
		"Tengu Fan: Gust released.",
		{
			timeout: 3500,
		},
	);

	const saved = (await read()).survival;
	expect(saved.stock[item]).toBe(1);
	expect(before.hunger - saved.hunger).toBeCloseTo(4, 0);
	const fan = saved.myth.equipment.tengu_uchiwa;
	expect(fan.readyAtAgeSec - saved.age).toBeCloseTo(6, 2);
	expect(fan.fogUntilAgeSec - saved.age).toBeCloseTo(15, 2);
	await page.reload();
	await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
	await saveButton.click();
	expect((await read()).survival.myth.equipment.tengu_uchiwa).toEqual(fan);
});
