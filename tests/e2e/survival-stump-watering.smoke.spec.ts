import { expect, test } from "./browser-fixture";

const slot = "emberwood-survival-1:g6-52";

test("Watering a stump explains the obstacle without draining the can", async ({
	page,
}) => {
	await page.goto("/survival.html");
	await page.locator("#openWorld").click();
	await page.locator("#seedInput").fill("52");
	await page.locator("#createWorld").click();
	const coords = page.locator("#mapCoordinates");
	await expect(coords).toHaveText("5, 16");
	const save = page.locator("#saveFarm");
	await save.click();

	await page.goto("/env.json");
	await page.evaluate((key) => {
		const checkpoint = JSON.parse(localStorage.getItem(key)!);
		checkpoint.survival.plants.push(
			["frost_pine", 4, 16, 2, 0, 1, true],
			["frost_pine", 4, 15, 2],
		);
		localStorage.setItem(key, JSON.stringify(checkpoint));
	}, slot);
	await page.goto("/survival.html");
	await expect(coords).toHaveText("5, 16");
	const can = page
		.locator("#quickSlots")
		.getByRole("button", { name: /Watering Can/ });
	await can.click();
	await expect(can).toHaveAttribute("aria-pressed", "true");
	const frame = await page.locator("#game").boundingBox();
	if (!frame) throw new Error("Survival canvas is missing");
	const waterAt = (dy: number) =>
		page.mouse.click(
			frame.x + ((192 - 16) * frame.width) / 384,
			frame.y + ((112 + dy * 16) * frame.height) / 224,
			{ button: "right" },
		);

	await waterAt(-1);
	const log = page.locator("#message");
	await expect(log).toHaveText("This plant does not need water.");
	await waterAt(0);
	await expect(log).toHaveText(
		"A stump won't grow back. Clear it before planting.",
		{
			timeout: 5000,
		},
	);
	await expect(can).toHaveAccessibleName(/Water 6\/6$/);
	await save.click();
	const after = await page.evaluate(
		(key) => JSON.parse(localStorage.getItem(key)!).survival,
		slot,
	);
	expect(after.plants).toContainEqual(
		expect.arrayContaining(["frost_pine", 4, 16, 2, 0, 1, true, 0]),
	);
	await page.reload();
	await expect(coords).toHaveText("5, 16");
	await expect(can).toHaveAccessibleName(/Water 6\/6$/);
});
