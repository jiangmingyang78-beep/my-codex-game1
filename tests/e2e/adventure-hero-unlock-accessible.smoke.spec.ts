import { launchAdventure } from "./launch";
import { expect, test } from "./browser-fixture";

test("Locked heroes expose the unlock condition before keyboard selection", async ({
	page,
}) => {
	await page.goto("/");
	await launchAdventure(page);

	const roster = page.getByRole("group", { name: "Choose a hero" });
	const gale = roster.getByRole("button", { name: /Gale.*Locked/ });
	const lin = roster.getByRole("button", { name: /Lin.*Unlocked/ });
	const condition = page.locator("#hero-unlock-condition");
	const start = page.getByRole("button", { name: "New Game", exact: true });
	const eternal = page.locator('[data-ocid="title.eternal_button"]');
	await expect(start).toBeEnabled();
	await expect(lin).toHaveAccessibleDescription("");
	await expect(gale).toHaveAccessibleDescription(/Unlock requirement: .+/);
	await expect(condition).toHaveCount(0);
	await gale.focus();
	await expect(gale).toHaveAttribute("aria-pressed", "false");
	await page.keyboard.press("Enter");
	await expect(gale).toBeFocused();
	await expect(start).toBeDisabled();
	await expect(condition).toBeVisible();
	await expect(eternal).toBeDisabled();
	await expect(eternal).toHaveAccessibleDescription(/Unlock requirement .+/);
	const requirement = (await condition.innerText()).replace(
		/^Unlock requirement · /,
		"",
	);
	await expect(gale).toHaveAccessibleDescription(
		`Unlock requirement: ${requirement}`,
	);
	await lin.focus();
	await page.keyboard.press("Space");
	await expect(start).toBeEnabled();
	await expect(eternal).toBeEnabled();
	await expect(eternal).toHaveAccessibleDescription("");
});
