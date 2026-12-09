import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test.use({ hasTouch: true });
test("the campfire touch prompt stops advertising upgrades at the cap", async ({
	page,
}) => {
	await restore(page, {
		camp: 2,
		hero: { x: 264, y: 408 },
		inventory: { wood: 6, stone: 4, ingot: 1 },
	});
	const upgradePrompt = page.getByRole("button", {
		name: /Campfire: craft and upgrade/i,
	});
	const cappedPrompt = page.getByRole("button", {
		name: /Max-level campfire: craft/i,
	});
	await expect(upgradePrompt).toBeVisible();
	await upgradePrompt.tap();
	const panel = page.getByRole("dialog", { name: "Campfire crafting" });
	await panel.getByRole("searchbox").fill("Upgrade Campfire to Level 3");
	await panel.getByRole("button", { name: "Craft", exact: true }).tap();
	await expect(panel.getByText(/^Campfire level 3 \/ 3/)).toBeVisible();
	await panel.getByRole("button", { name: "Close" }).tap();
	await expect(cappedPrompt).toBeVisible({ timeout: 5000 });
	await expect(upgradePrompt).toHaveCount(0);
	await cappedPrompt.tap();
	await expect(panel).toBeVisible();
	await panel.getByRole("button", { name: "Close" }).tap();
	await button(page, "Pause").click();
	await button(page, "Save progress").click();
	const inv = await page.evaluate(() => {
		const run = JSON.parse(localStorage.getItem("emberwood-torch:run:v1")!);
		return [
			run.state.campLevel,
			...["wood", "stone", "ingot"].map((id) => run.state.inventory[id] ?? 0),
		];
	});
	expect(inv).toEqual([3, 0, 0, 0]);
});
