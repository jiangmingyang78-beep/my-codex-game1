import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

const slot = "emberwood-survival-1:g6-52";
const wood = "cailiao-0001";

async function inspectHearth(page: Page) {
	const canvas = await page.locator("#game").boundingBox();
	if (!canvas) throw new Error("Missing Survival canvas");
	await page.mouse.move(
		canvas.x + (208 * canvas.width) / 384,
		canvas.y + canvas.height / 2,
	);
	await page.keyboard.press("F1");
	return page.getByRole("complementary", { name: "World details" });
}

test("F1 explains how to relight an out campfire and reports the live radius afterward", async ({
	page,
}) => {
	await page.goto("/survival.html");
	await page.locator("#openWorld").click();
	await page.locator("#seedInput").fill("52");
	await page.locator("#createWorld").click();
	const coords = page.locator("#mapCoordinates");
	await expect(coords).toHaveText("5, 16");
	const save = page.locator("#saveFarm");
	await save.click();
	await page.goto("/env.json");
	await page.evaluate(
		({ slot, wood }) => {
			const checkpoint = JSON.parse(localStorage.getItem(slot)!);
			checkpoint.survival.fuel = 0;
			checkpoint.survival.stock[wood] = 1;
			localStorage.setItem(slot, JSON.stringify(checkpoint));
		},
		{ slot, wood },
	);
	await page.goto("/survival.html");
	await expect(coords).toHaveText("5, 16");
	const details = await inspectHearth(page);
	await expect(details).toContainText("0 / 240");
	await expect(details).toContainText(
		"Out · Add fuel in the Technology tree.",
		{ timeout: 4000 },
	);
	await page.keyboard.press("Escape");
	await page.locator("#openTech").click();
	await page.locator('#hearthControls [data-fuel="wood"]').click();
	await page.locator("#closeTech").click();

	const lit = await inspectHearth(page);
	await expect(lit.getByText(/^[1-9]\d*\.\d tiles$/)).toBeVisible();
	await expect(lit).not.toContainText("Add fuel");
	await page.keyboard.press("Escape");
	await save.click();
	const after = await page.evaluate(
		(key) => JSON.parse(localStorage.getItem(key)!).survival,
		slot,
	);
	expect(after.stock[wood]).toBe(0);
	expect(after.fuel).toBeGreaterThan(20);
	expect(after.fuel).toBeLessThanOrEqual(30);
	await page.reload();
	await expect(coords).toHaveText("5, 16");
	await expect(
		(await inspectHearth(page)).getByText(/^[1-9]\d*\.\d tiles$/),
	).toBeVisible();
});
