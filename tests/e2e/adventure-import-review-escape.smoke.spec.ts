import { launchAdventure } from "./launch";
import { button } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

const slot = "emberwood-torch:run:v1";

test("Escape cancels only the Adventure import review and keeps both checkpoints", async ({
	page,
}) => {
	const slots = () =>
		page.evaluate(
			(key) => ({
				primary: localStorage.getItem(key),
				backup: localStorage.getItem(`${key}:backup`),
			}),
			slot,
		);
	await page.goto("/");
	await launchAdventure(page);
	await button(page, "New Game").click();
	await button(page, "Pause").click();
	await button(page, "Save progress").click();
	const paused = page.getByRole("region", { name: "Pause menu" });
	await expect(paused.getByRole("status")).toHaveText("Progress saved.");
	await button(page, "Return to title").click();
	await launchAdventure(page);
	await expect(button(page, "Continue Game")).toBeEnabled();
	const before = await slots();
	if (!before.primary || !before.backup)
		throw new Error("Expected saved checkpoints");

	async function choose() {
		const chooser = page.waitForEvent("filechooser");
		await button(page, "Import Save").click();
		await (await chooser).setFiles({
			name: "adventure-escape-checkpoint.json",
			mimeType: "application/json",
			buffer: Buffer.from(before.primary ?? ""),
		});
		await expect(button(page, "Replace Save")).toBeVisible();
		await expect(button(page, "Cancel")).toBeFocused();
	}

	await choose();
	await page.keyboard.press("Escape");
	await expect(button(page, "Replace Save")).toHaveCount(0);
	await expect(button(page, "Import Save")).toBeFocused();
	await expect(button(page, "Continue Game")).toBeEnabled();
	expect(await slots()).toEqual(before);

	await choose();
	await button(page, "Cancel").click();
	await expect(button(page, "Import Save")).toBeFocused();
	expect(await slots()).toEqual(before);
});
