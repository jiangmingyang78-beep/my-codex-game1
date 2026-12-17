import { expect, test } from "./browser-fixture";

for (const unlocked of [false, true]) {
	test(`A worn kiln shows ${unlocked ? "its real dawn repair" : "why it cannot process"}`, async ({
		page,
	}) => {
		await page.goto("/survival.html");
		await page.locator("#openWorld").click();
		await page.locator("#seedInput").fill("52");
		await page.locator("#createWorld").click();
		await page.locator("#saveFarm").click();
		await page.goto("/env.json");
		const key = await page.evaluate((unlocked) => {
			const key = Object.keys(localStorage).find(
				(id) => id.startsWith("emberwood-survival-1") && id.endsWith("-52"),
			);
			if (!key) throw new Error("Missing disposable world");
			const file = JSON.parse(localStorage.getItem(key)!);
			const { survival } = file;
			Object.assign(survival, {
				age: 160,
				winterDay: 1,
				dawnWeatherShift: 0,
				hunger: 80,
				fuel: 90,
				peacefulNight: false,
				cozyMode: false,
				weather: { weatherId: "clear", remainingSec: 100 },
			});
			file.hero.hp = 3;
			survival.raid.day = 2;
			Object.assign(survival.builds, {
				"804": "jianzhu-0015",
				"855": "jianzhu-0007",
			});
			survival.facilityStates["804"] = { hp: 0, progress: 0, stock: {} };
			survival.bundleProgress.unlocked = unlocked ? ["tri_myth_sanctuary"] : [];
			localStorage.setItem(key, JSON.stringify(file));
			return key;
		}, unlocked);
		await page.goto("/survival.html");
		await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
		const clickLocal = async (x: number, y: number) => {
			const canvas = page.locator("#game");
			// The dawn HUD can move the canvas between measuring and clicking.
			const { width, height, clientWidth, clientHeight } = await canvas.evaluate(
				(c: HTMLCanvasElement) => ({
					width: c.width,
					height: c.height,
					clientWidth: c.clientWidth,
					clientHeight: c.clientHeight,
				}),
			);
			await canvas.click({
				position: {
					x: (0.5 + x / width) * clientWidth,
					y: (0.5 + y / height) * clientHeight,
				},
			});
		};
		const read = () =>
			page.evaluate(
				(slot) => JSON.parse(localStorage.getItem(slot)!).survival,
				key,
			);
		const kilnStatus = page.locator("#storageStatus");
		await clickLocal(-16, 0);
		await expect(page.locator("#storagePanel")).toBeVisible();
		await expect(kilnStatus).toHaveText(
			unlocked
				? "Kiln Charcoal · 0% · Worn out · Repairs at dawn (+8 durability)"
				: "Kiln Charcoal · 0% · Worn out",
		);
		await page.locator("#closePack").click();
		expect((await read()).facilityStates["804"]).toMatchObject({
			hp: 0,
			stock: {},
		});

		await clickLocal(0, 16);
		await expect.poll(async () => (await read()).winterDay).toBe(2);
		expect((await read()).facilityStates["804"]).toMatchObject({
			hp: unlocked ? 8 : 0,
			stock: {},
		});
		await clickLocal(-16, 0);
		await expect(page.locator("#storagePanel")).toBeVisible();
		await expect(kilnStatus).toHaveText(
			unlocked
				? "Kiln Charcoal · 0% · Waiting · Need Wood ×2"
				: "Kiln Charcoal · 0% · Worn out",
		);
	});
}
