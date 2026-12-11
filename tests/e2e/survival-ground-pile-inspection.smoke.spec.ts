import { expect, test } from "./browser-fixture";

const slot = "emberwood-survival-1:g6-52";
const cell = "809";
const item = "cailiao-0001";

test("ground pile details show how to collect without changing the pickup", async ({
	page,
}) => {
	await page.goto("/survival.html");
	await page.locator("#openWorld").click();
	await page.locator("#seedInput").fill("52");
	await page.locator("#createWorld").click();
	await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
	await page.locator("#saveFarm").click();
	await page.goto("/env.json");
	const start = await page.evaluate(
		({ slot, cell, item }) => {
			const save = JSON.parse(localStorage.getItem(slot)!);
			save.survival.groundItems[cell] = { items: { [item]: 2 }, landsAt: 0 };
			localStorage.setItem(slot, JSON.stringify(save));
			return save.survival.stock[item] ?? 0;
		},
		{ slot, cell, item },
	);
	await page.goto("/survival.html");
	await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
	const bounds = await page.locator("#game").boundingBox();
	if (!bounds) throw new Error("Missing the game canvas");
	await page.mouse.move(
		bounds.x + (256 * bounds.width) / 384,
		bounds.y + (112 * bounds.height) / 224,
	);
	await page.keyboard.press("F1");
	const details = page.getByRole("complementary", { name: "World details" });
	await expect(details).toContainText("Ground items");
	await expect(details).toContainText("Walk within 3 tiles to collect automatically.");
	await page.keyboard.press("Escape");

	await page.keyboard.down("d");
	try {
		await expect(page.locator("#pickupList")).toContainText("×2");
	} finally {
		await page.keyboard.up("d");
	}
	const read = () =>
		page.evaluate(
			({ slot, cell, item }) => {
				const { survival } = JSON.parse(localStorage.getItem(slot)!);
				return { stock: survival.stock[item], pile: survival.groundItems[cell] ?? null };
			},
			{ slot, cell, item },
		);
	await page.locator("#saveFarm").click();
	await expect.poll(read).toEqual({ stock: start + 2, pile: null });
	await page.reload();
	await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
	await page.locator("#saveFarm").click();
	await expect.poll(read).toEqual({ stock: start + 2, pile: null });
});
