import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("The journal shows room per item and refreshes after using one berry", async ({
	page,
}) => {
	await restore(page, {
		hero: { x: 440, y: 408, hunger: 60 },
		inventory: { berry: 30, wood: 8 },
		elapsed: 30,
	});
	const pause = button(page, "Pause");
	const menu = page.getByRole("region", { name: "Pause menu" });
	const inventory = menu.getByText("Inventory", { exact: true });
	const details = inventory.locator("..");
	const stack = (name: string) =>
		details
			.locator("dt")
			.filter({ hasText: name })
			.locator("xpath=following-sibling::dd");
	await pause.click();
	await inventory.click();
	await expect(details.getByText("Stack limits are per item.")).toBeVisible();
	await expect(stack("Red Berries")).toHaveText("30 / 30 · Full");
	await expect(stack("Wood")).toHaveText("8 / 99");

	await button(page, "Resume").click();
	await button(page, "Quick slot 1: Red Berries, quantity 30").click();
	await expect(
		button(page, "Quick slot 1: Red Berries, quantity 29"),
	).toBeVisible();
	await pause.click();
	await expect(stack("Red Berries")).toHaveText("29 / 30");
	await expect(stack("Wood")).toHaveText("8 / 99");
});
