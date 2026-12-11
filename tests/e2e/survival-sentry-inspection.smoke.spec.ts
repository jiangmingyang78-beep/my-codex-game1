import { expect, test } from "./browser-fixture";

const slot = "emberwood-survival-1:g6-52";

test("Survival F1 distinguishes a ready sentry from a worn-out one", async ({
	page,
}) => {
	const read = () =>
		page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), slot);
	await page.goto("/survival.html");
	await page.locator("#openWorld").click();
	await page.locator("#seedInput").fill("52");
	await page.locator("#createWorld").click();
	await page.locator("#saveFarm").click();
	const original = await read();
	const cell = "754";
	original.survival.peacefulNight = true;
	original.survival.builds[cell] = "jianzhu-0014";
	const details = page.getByRole("complementary", { name: "World details" });
	for (const [hp, status] of [
		[100, "Ready · Waiting for a target"],
		[2, "Ready · Waiting for a target"],
		[0, "Worn out · Cannot fire"],
	] as const) {
		original.survival.facilityStates[cell] = { hp, progress: 2, stock: {} };
		await page.goto("/env.json");
		await page.evaluate(
			({ key, save }) => localStorage.setItem(key, JSON.stringify(save)),
			{ key: slot, save: original },
		);
		await page.goto("/survival.html");
		await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
		const box = (await page.locator("#game").boundingBox())!;
		await page.mouse.move(
			box.x + ((192 + 72 - original.hero.x) * box.width) / 384,
			box.y + ((112 + 248 - original.hero.y) * box.height) / 224,
		);
		await page.keyboard.press("F1");
		await expect(details).toContainText("Watch Sentry");
		await expect(details).toContainText(`${hp} / 100`);
		await expect(details).toContainText("5 tiles");
		await expect(details).toContainText(status);
		await expect(
			details
				.locator("dt", { hasText: "Shots before repair" })
				.locator("xpath=following-sibling::dd[1]"),
		).toHaveText(String(hp));
		await page.keyboard.press("Escape");
		await page.locator("#saveFarm").click();
		const saved = await read();
		expect(saved.survival.facilityStates[cell]).toEqual({
			hp,
			progress: 2,
			stock: {},
		});
	}
});
