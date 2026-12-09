import {
	deserializeWorld,
	packSparse,
	serializeWorld,
} from "../../src/frontend/src/core/rleSaveCodec";
import { expect, test } from "./browser-fixture";

const slot = "emberwood-survival-1:g6-52";

test("Snow shelter inspection separates embers and shelter after reload", async ({
	page,
}) => {
	const details = page.getByRole("complementary", { name: "World details" });
	const saved = () =>
		page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), slot);
	const stage = (world: object) =>
		page.evaluate(
			({ slot, world }) => localStorage.setItem(slot, JSON.stringify(world)),
			{ slot, world },
		);
	const shelterPoint = async () => {
		const box = (await page.locator("#game").boundingBox())!;
		return {
			x: box.x + (208 * box.width) / 384,
			y: box.y + (128 * box.height) / 224,
		};
	};
	await page.goto("/survival.html");
	await page.locator("#openWorld").click();
	await page.locator("#seedInput").fill("52");
	await page.locator("#createWorld").click();
	await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
	await page.locator("#saveFarm").click();
	const fixture = await saved();
	fixture.survival.age = 3 * 192 + 10;
	fixture.survival.peacefulNight = true;
	Object.assign(fixture.survival.stock, {
		"cailiao-0001": 8,
		"cailiao-0003": 2,
	});
	const grid = deserializeWorld(fixture.worldGrid);
	grid.terrain = packSparse([[6, 17, 6]]);
	await page.goto("/env.json");
	await stage(serializeWorld(fixture, grid));
	await page.goto("/survival.html");
	await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
	await page.keyboard.press("4");
	await page.locator("#blueprintBtn").click();
	await page.locator('#blueprintList [data-plan="kamakura_dome"]').click();
	const at = await shelterPoint();
	await page.mouse.click(at.x, at.y, { button: "right" });
	await expect(page.locator("#message")).toHaveText(
		"Built Kamakura Snow Shelter.",
	);
	await page.locator("#saveFarm").click();

	async function inspect(embers: string) {
		const at = await shelterPoint();
		await page.mouse.move(at.x, at.y);
		await page.keyboard.press("F1");
		await expect(details).toContainText("Kamakura Snow Shelter");
		await expect(details).toContainText("Intact");
		await expect(details).toContainText("Shelter radius");
		await expect(details).toContainText("1.5 tiles");
		await expect(details).toContainText(embers);
	}

	await inspect("Lit · Gives warmth");
	const warmth = details
		.locator("dt", { hasText: /^Warmth left$/ })
		.locator("xpath=following-sibling::dd[1]");
	await expect(warmth).toHaveText(/^[1-9]\d* s$/);
	const initial = Number.parseInt(await warmth.innerText(), 10);
	expect(initial).toBeGreaterThan(180);
	expect(initial).toBeLessThanOrEqual(192);
	await expect
		.poll(async () => Number.parseInt(await warmth.innerText(), 10))
		.toBeLessThan(initial);
	await page.keyboard.press("Escape");

	const expired = await saved();
	const shelter = expired.survival.myth.facilitiesByTile["6,17"];
	expect(shelter.embersUntilAgeSec).toBeGreaterThan(expired.survival.age);
	shelter.embersUntilAgeSec = expired.survival.age;
	await page.goto("/env.json");
	await stage(expired);
	await page.goto("/survival.html");
	await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
	await inspect("Out · No warmth");
	await expect(warmth).toHaveCount(0);
	await page.keyboard.press("Escape");
	await page.locator("#saveFarm").click();
	expect((await saved()).survival.myth.facilitiesByTile["6,17"]).toEqual(
		shelter,
	);
});
