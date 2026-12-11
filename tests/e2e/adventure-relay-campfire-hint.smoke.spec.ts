import { restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("An empty fire station tells players where to craft the brazier", async ({
	page,
}) => {
	await restore(page, {
		elapsed: 60,
		weather: "clear",
		hero: { x: 872, y: 360, light: 100, invulnerableSec: 20 },
		camp: 2,
		inventory: { relay_kit: 0 },
	});
	const hint = page.getByRole("button", {
		name: /Fire station: craft a Relay Brazier at the main campfire/i,
	});
	await expect(hint).toBeVisible();
	await hint.click();
	await expect(hint).toBeVisible();
	await page.getByRole("button", { name: "Pause", exact: true }).click();
	await page
		.getByRole("button", { name: "Save progress", exact: true })
		.click();
	const lit = await page.evaluate(() => {
		const raw = localStorage.getItem("emberwood-torch:run:v1")!;
		return Boolean(JSON.parse(raw).state.changesByObjectId.old_mill_relay?.lit);
	});
	expect(lit).toBe(false);
});
