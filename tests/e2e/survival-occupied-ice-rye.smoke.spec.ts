import {
	deserializeWorld,
	packSparse,
	serializeWorld,
} from "../../src/frontend/src/core/rleSaveCodec";
import { expect, test } from "./browser-fixture";

test("Ice rye already growing on suitable shore does not use a second root", async ({
	page,
}) => {
	const title = page.locator('[data-ocid="title.survival_button"]');
	const saveButton = page.locator("#saveFarm");
	const key = "emberwood-survival-1:g6-52";
	const reed = "cailiao-0034";
	const read = () =>
		page.evaluate((slot) => JSON.parse(localStorage.getItem(slot)!), key);
	await page.goto("/");
	await title.click();
	await page.locator("#openWorld").click();
	await page.locator("#seedInput").fill("52");
	await page.locator("#createWorld").click();
	await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
	await saveButton.click();

	const starting = await read();
	starting.survival.stock[reed] = 2;
	starting.survival.quickbar[5] = reed;
	const grid = deserializeWorld(starting.worldGrid);
	// Terrain IDs are stored plus two. Water is 5, two tiles north of the shore.
	grid.terrain = packSparse([[4, 14, 7]]);
	await page.goto("/");
	await page.evaluate(
		({ slot, data }) => localStorage.setItem(slot, JSON.stringify(data)),
		{ slot: key, data: serializeWorld(starting, grid) },
	);
	await title.click();
	await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
	const plantWest = async () => {
		await page
			.locator("#quickSlots")
			.getByRole("button", { name: /Ice Bog Reed Root/i })
			.click();
		const canvas = page.locator("#game");
		const box = (await canvas.boundingBox())!;
		const width = await canvas.evaluate(
			(game: HTMLCanvasElement) => game.width,
		);
		await page.mouse.click(
			box.x + box.width / 2 - (16 * box.width) / width,
			box.y + box.height / 2,
			{ button: "right" },
		);
	};
	const countPlants = (save: Awaited<ReturnType<typeof read>>) =>
		save.survival.plants.filter(
			([plant, x, y]: [string, number, number]) =>
				plant === "mire_reed" && x === 4 && y === 16,
		).length;

	await plantWest();
	await saveButton.click();
	const planted = await read();
	expect(planted.survival.stock[reed]).toBe(1);
	expect(countPlants(planted)).toBe(1);
	await page.reload();
	await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
	await plantWest();
	await expect(page.locator("#message")).toHaveText(
		"This tile is occupied. Choose an empty swamp or shore tile near water.",
		{ timeout: 4_000 },
	);
	await saveButton.click();
	const rejected = await read();
	expect(rejected.survival.stock[reed]).toBe(1);
	expect(countPlants(rejected)).toBe(1);
});
