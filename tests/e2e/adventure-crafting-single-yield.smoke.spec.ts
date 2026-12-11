import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("The recipe distinguishes one compost craft from its available batch", async ({
	page,
}) => {
	await restore(page, {
		elapsed: 40,
		weather: "clear",
		hero: { x: 264, y: 408 },
		inventory: { fiber: 6, charcoal: 2, berry: 2 },
		recipes: ["craft_ash_compost"],
	});
	await page
		.getByRole("button", { name: /Campfire: craft/i })
		.first()
		.click();
	const panel = page.getByRole("dialog", { name: "Campfire crafting" });
	const search = panel.getByRole("searchbox");
	await search.fill("Mix Ash Compost");
	const yieldHint = panel.getByText(/One craft makes Ash Compost ×2\./);
	const craft = panel.getByRole("button", { name: "Craft", exact: true });
	await expect(yieldHint).toBeVisible();
	await expect(panel.getByText("Batch ×4 (Shift-click)")).toBeVisible();
	await craft.click();
	await expect(yieldHint).toBeVisible();
	await expect(panel.getByText("Batch ×2 (Shift-click)")).toBeVisible();
	await craft.click();
	await expect(yieldHint).toBeVisible();
	await expect(craft).toBeDisabled();
	await expect(panel.getByText(/Missing .*Charcoal/)).toBeVisible();

	await search.fill("Bake Berry Cakes");
	await expect(
		panel.getByRole("heading", { name: "Bake Berry Cakes" }),
	).toBeVisible();
	await expect(panel.getByText(/One craft makes/)).toHaveCount(0);
	await panel.getByRole("button", { name: "Close", exact: true }).click();
	await button(page, "Pause").click();
	await button(page, "Save progress").click();
	await expect(
		page.getByText("Progress saved.", { exact: true }),
	).toBeVisible();
	const stock = await page.evaluate(
		() =>
			JSON.parse(localStorage.getItem("emberwood-torch:run:v1")!).state
				.inventory,
	);
	expect(stock.ash_compost).toBe(4);
	expect(stock.fiber).toBe(2);
	expect(stock.charcoal ?? 0).toBe(0);
	expect(stock.berry ?? 0).toBe(0);
});
