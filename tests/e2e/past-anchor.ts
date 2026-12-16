import type { Page } from "@playwright/test";
import { expect } from "./browser-fixture";

// Follow the live tile directions. Stop on the same row before turning west
// so the fire pit never blocks the walk from the original hero spawn.
export async function collectPastBlueprint(page: Page) {
	const hint = page.locator("[data-past-anchor]");
	await expect(hint).toContainText("Ancient canal blueprint", {
		timeout: 45_000,
	});
	for (const [key, arrow] of [
		["w", "↑"],
		["a", "←"],
	]) {
		await page.keyboard.down(key);
		try {
			await page.waitForFunction(
				(arrow) => {
					const hint =
						document.querySelector("[data-past-anchor]")?.textContent;
					return hint && !hint.includes(arrow);
				},
				arrow,
				{ timeout: 10_000 },
			);
		} finally {
			await page.keyboard.up(key);
		}
	}
	await expect(hint).toContainText("E ·");
	await page.keyboard.down("e");
	try {
		await expect(hint).toContainText("Blueprint collected", {
			timeout: 15_000,
		});
	} finally {
		await page.keyboard.up("e");
	}
}
