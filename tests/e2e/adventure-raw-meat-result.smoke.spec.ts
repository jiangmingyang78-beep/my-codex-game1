import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("A lethal Raw Meat use explains the defeat and how to avoid it", async ({
	page,
}) => {
	await restore(page, {
		elapsed: 10,
		weather: "clear",
		hero: { hp: 1, hunger: 30 },
		inventory: { raw_meat: 1 },
	});
	const result = page.getByRole("region", { name: "Run results" });
	await expect(result).toHaveCount(0);
	await button(page, "Quick slot 8: Raw Meat, quantity 1").click();
	await expect(
		result.getByText("Eating Raw Meat cost your last point of Health."),
	).toBeVisible();
	await expect(
		result.getByText("Cook Raw Meat at the main campfire before eating it."),
	).toBeVisible();
});

test("Raw Meat still uses one item, costs one Health and restores eight Fullness", async ({
	page,
}) => {
	await restore(page, {
		elapsed: 10,
		weather: "clear",
		hero: { hp: 2, hunger: 30 },
		inventory: { raw_meat: 1 },
	});
	const meat = button(page, "Quick slot 8: Raw Meat, quantity 1");
	await meat.click();
	await expect(meat).toHaveCount(0);
	await expect(page.getByRole("region", { name: "Run results" })).toHaveCount(
		0,
	);
	await button(page, "Pause").click();
	await button(page, "Save progress").click();
	await expect
		.poll(() =>
			page.evaluate(() => {
				const save = JSON.parse(
					localStorage.getItem("emberwood-torch:run:v1")!,
				);
				return {
					hp: save.state.hero.hp,
					fullness: Math.ceil(save.state.hero.hunger),
					meat: save.state.inventory.raw_meat ?? 0,
				};
			}),
		)
		.toEqual({ hp: 1, fullness: 38, meat: 0 });
});
