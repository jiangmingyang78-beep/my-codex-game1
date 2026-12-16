import { advanceSurvival, freezeBeforeLoad } from "./fixture-clock";
import { launchSurvival } from "./launch";
import { expect, test } from "./browser-fixture";

test("Keeps a planted seedling across a chunk seam and a save reload", async ({
	page,
}) => {
	test.setTimeout(75_000);
	await launchSurvival(page);
	await page.locator("#openWorld").click();
	await page.locator("#seedInput").fill("42");
	await page.locator("#createWorld").click();
	await expect(page.locator("#worldSeed")).toContainText("42");
	const coordinates = page.locator("#mapCoordinates");
	await expect(coordinates).toHaveText("5, 16");
	const saveButton = page.locator("#saveFarm");
	const saveKey = "emberwood-survival-1:g6-42";
	const seedling = ["snow_berry_bush", 4, 14, 0, 0, 2, false, 0, 0, 1, 0, 0, false];
	await saveButton.click();
	await freezeBeforeLoad(page);
	await page.evaluate(
		({ key, plant }) => {
			const save = JSON.parse(localStorage.getItem(key)!);
			save.survival.plants.push(plant);
			localStorage.setItem(key, JSON.stringify(save));
		},
		{ key: saveKey, plant: seedling },
	);
	await launchSurvival(page);
	await advanceSurvival(page, 256);
	await expect(coordinates).toHaveText("5, 16");

	async function expectSavedSeedling() {
		const present = await page.evaluate(
			(key) =>
				JSON.parse(localStorage.getItem(key)!).survival.plants.some(
					(plant: unknown[]) =>
						plant[0] === "snow_berry_bush" &&
						plant[1] === 4 &&
						plant[2] === 14 &&
						plant[3] === 0 &&
						plant[12] === false,
				),
			saveKey,
		);
		expect(present).toBe(true);
	}

	async function walk(key: string, reached: (x: number, y: number) => boolean) {
		await page.keyboard.down(key);
		try {
			await expect
				.poll(
					async () => {
						await advanceSurvival(page, 128);
						const [x, y] = (await coordinates.innerText())
							.split(",")
							.map(Number);
						return reached(x, y);
					},
					{ timeout: 20_000, intervals: [50, 100] },
				)
				.toBe(true);
		} finally {
			await page.keyboard.up(key);
		}
	}
	await walk("d", (x, y) => x >= 22 && y === 16);
	await walk("a", (x, y) => x <= 5 && y === 16);
	// Draw the minimap after keyup (120 ms cadence) before recording the save position.
	await advanceSurvival(page, 256);
	const returned = await coordinates.innerText();
	await saveButton.click();
	await expect(page.locator("#message")).toContainText("saved");
	await expect(coordinates).toHaveText(returned);
	await expectSavedSeedling();
	await page.reload();
	await advanceSurvival(page, 256);
	await expect(coordinates).toHaveText(returned);
	await saveButton.click();
	await expectSavedSeedling();
});
