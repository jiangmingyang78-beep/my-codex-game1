import { launchAdventure } from "./launch";
import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("Fur Cloak previews its real Health bonus and Ridge cold resistance", async ({
	page,
}) => {
	await page.goto("/");
	await launchAdventure(page);
	await page.locator('[data-ocid="title.eternal_button"]').click();
	const panel = page.getByRole("region", { name: "Eternal Mode loadout" });
	const cloak = panel.getByRole("button", { name: "Fur Cloak" });
	const health = page.getByRole("meter", { name: "Health", exact: true });
	await expect(health).toHaveAttribute("aria-valuemax", "6");
	await expect(cloak).toHaveAttribute(
		"title",
		/3 maximum Health.*25% cold resistance.*Frost Ridge Trail and Ridge Beacon/,
	);
	await cloak.click();
	await expect(health).toHaveAttribute("aria-valuemax", "9");
	await cloak.click();
	await expect(health).toHaveAttribute("aria-valuemax", "6");
	await cloak.click();
	await button(page, "Start fighting").click();
	await expect(health).toHaveAttribute("aria-valuetext", "9 of 9");
	const badge = page.locator(
		'[data-hud-equipment] [data-lookup-item="fur_cloak"]',
	);
	await badge.focus();
	await expect(badge).toHaveAccessibleDescription(
		/3 maximum Health.*25% cold resistance.*Frost Ridge Trail and Ridge Beacon/,
	);
});

test("Adventure previews the Fur Cloak before crafting and preserves its recipe cost", async ({
	page,
}) => {
	await restore(page, {
		camp: 2,
		elapsed: 40,
		hero: { x: 264, y: 408 },
		inventory: { pelt: 3, feather: 2 },
		recipes: ["craft_fur_cloak"],
	});
	await page
		.getByRole("button", { name: /Campfire: craft/i })
		.first()
		.click();
	const panel = page.getByRole("dialog", { name: "Campfire crafting" });
	await panel.getByRole("searchbox").fill("Fur Cloak");
	await expect(panel).toContainText(
		"adds 3 maximum Health and 25% cold resistance",
	);
	await panel.getByRole("button", { name: "Craft", exact: true }).click();
	await panel.getByRole("button", { name: "Close" }).click();
	const health = page.getByRole("meter", { name: "Health", exact: true });
	await expect(health).toHaveAttribute("aria-valuemax", "9");
	await button(page, "Pause").click();
	await button(page, "Save progress").click();
	await expect(
		page.getByText("Progress saved.", { exact: true }),
	).toBeVisible();
	const inventory = await page.evaluate(
		() =>
			JSON.parse(localStorage.getItem("emberwood-torch:run:v1")!).state
				.inventory,
	);
	expect(inventory.pelt ?? 0).toBe(0);
	expect(inventory.feather ?? 0).toBe(0);
	expect(inventory.fur_cloak).toBe(1);
});
