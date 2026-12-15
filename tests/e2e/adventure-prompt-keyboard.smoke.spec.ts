import { restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("A locked Old Mill prompt keeps keyboard focus and accepts Space without leaking to gameplay", async ({
	page,
}) => {
	await restore(page, { camp: 1, hero: { x: 744, y: 400 } });
	const prompt = page.getByRole("button", {
		name: "Old Mill gate: requires Campfire Lv. 2",
		exact: true,
	});
	await expect(prompt).toBeVisible();
	await expect(prompt).toHaveAttribute("aria-keyshortcuts", "E");
	await expect(prompt.locator("kbd")).toHaveText("E");
	await prompt.evaluate((element) => {
		element.dataset.keyboardActivations = "0";
		element.dataset.leakedSpace = "0";
		element.addEventListener("click", (event) => {
			if (event.detail !== 0) return;
			element.dataset.keyboardActivations = String(
				Number(element.dataset.keyboardActivations) + 1,
			);
		});
		for (const phase of ["keydown", "keyup"]) {
			window.addEventListener(phase, (event) => {
				if ((event as KeyboardEvent).code !== "Space") return;
				element.dataset.leakedSpace = String(
					Number(element.dataset.leakedSpace) + 1,
				);
			});
		}
	});
	await prompt.focus();
	await page.keyboard.press("Enter");
	await expect(prompt).toBeFocused();
	await expect(prompt).toHaveAttribute("data-keyboard-activations", "1");
	await page.keyboard.press("Space");
	await expect(prompt).toBeFocused();
	await expect(prompt).toHaveAttribute("data-keyboard-activations", "2");
	await expect(prompt).toHaveAttribute("data-leaked-space", "0");
	await expect(prompt).toHaveCSS("outline-width", "2px");
	// A Space press started in gameplay must still release in gameplay.
	await prompt.blur();
	await page.keyboard.down("Space");
	await prompt.focus();
	await page.keyboard.up("Space");
	await expect(prompt).toHaveAttribute("data-leaked-space", "2");
	await expect(prompt).toHaveAttribute("data-keyboard-activations", "2");
	await prompt.click();
	await expect(prompt).toBeVisible();
	await expect(prompt).not.toBeFocused();
});

for (const { key, description } of [
	{ key: "Enter", description: "Enter" },
	{ key: "Space", description: "Space" },
	{ key: "e", description: "E" },
]) {
	test(`${description} opens an eligible Old Mill gate once and removes the prompt`, async ({
		page,
	}) => {
		await restore(page, { camp: 2, hero: { x: 744, y: 400 } });
		const prompt = page.getByRole("button", {
			name: "Open the Old Mill gate",
			exact: true,
		});
		await expect(prompt).toBeVisible();
		await expect(prompt).toHaveAttribute("aria-keyshortcuts", "E");
		await prompt.focus();
		await page.keyboard.down(key);
		try {
			// Phaser polls raw shortcuts on the next frame. Native buttons activate on keyup.
			if (key === "e") await expect(prompt).toHaveCount(0);
		} finally {
			await page.keyboard.up(key);
		}
		await expect(prompt).toHaveCount(0);
		await expect(page.getByText(/^Objective:/).first()).toContainText(
			"Iron Spear",
		);
	});
}
