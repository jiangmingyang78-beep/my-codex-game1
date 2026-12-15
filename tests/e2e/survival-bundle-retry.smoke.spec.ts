import { expect, test } from "./browser-fixture";

const key = "emberwood-survival-1:g6-52";

test("A rejected bundle donation confirms nothing was taken and remains retryable", async ({
	page,
}) => {
	await page.goto("/survival.html");
	await page.locator("#openWorld").click();
	await page.locator("#seedInput").fill("52");
	await page.locator("#createWorld").click();
	await page.locator("#saveFarm").click();

	const stock = {
		"cailiao-0001": 45 * 99,
		"cailiao-0002": 7,
		"shiwu-0004": 5,
		"cailiao-0014": 3,
	};
	async function setStock(items: Record<string, number>) {
		await page.goto("/env.json");
		await page.evaluate(
			({ key, items }) => {
				const save = JSON.parse(localStorage.getItem(key)!);
				save.survival.stock = items;
				save.survival.packSlots = [];
				localStorage.setItem(key, JSON.stringify(save));
			},
			{ key, items },
		);
		await page.goto("/survival.html");
		await page.locator("#openTech").click();
		await page.locator("#bundleBoardSummary").click();
	}
	const read = () =>
		page.evaluate(
			(key) => JSON.parse(localStorage.getItem(key)!).survival,
			key,
		);
	const board = page.locator(".bundle-card").filter({
		has: page.getByRole("heading", { name: "Forest Goods", exact: true }),
	});
	const donate = board.getByRole("button", {
		name: "Donate available items to Forest Goods",
		exact: true,
	});

	await setStock(stock);
	await donate.click();
	await expect(page.locator("#bundleStatus")).toHaveText(
		"Make room for the reward, then try again. Nothing was donated.",
	);
	await expect(board).toContainText("0 / 4 donated");
	await expect(donate).toBeFocused();
	await page.locator("#closeTech").click();
	await page.locator("#saveFarm").click();
	const before = await read();
	expect(before.bundleProgress.completed).not.toContain("forest-goods");
	for (const [id, count] of Object.entries(stock))
		expect(before.stock[id]).toBe(count);

	await setStock({ ...stock, "cailiao-0001": 43 * 99 });
	await donate.click();
	await expect(board).toContainText("Complete");
	const after = await read();
	expect(after.bundleProgress.completed).toContain("forest-goods");
	expect(after.stock["cailiao-0001"]).toBe(43 * 99 - 8);
	await page.reload();
	await page.locator("#openTech").click();
	await page.locator("#bundleBoardSummary").click();
	await expect(donate).toBeDisabled();
	expect((await read()).stock).toEqual(after.stock);
});
