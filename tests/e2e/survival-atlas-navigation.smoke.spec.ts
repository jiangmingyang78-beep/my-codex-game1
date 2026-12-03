import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

async function openAtlas(page: Page) {
	await page.goto("/survival.html?atlas=1");
	const atlas = page.getByRole("dialog", {
		name: "Texture and Lighting Showcase",
	});
	await expect(atlas).toBeVisible();
	return atlas;
}

test("F9 showcase starts keyboard focus on Asset category", async ({
	page,
}) => {
	const atlas = await openAtlas(page);
	await expect(
		atlas.getByRole("combobox", { name: "Asset category" }),
	).toBeFocused({ timeout: 2200 });
	await page.keyboard.press("Tab");
	await expect(
		atlas.getByRole("combobox", { name: "Display mode" }),
	).toBeFocused();
	await page.keyboard.press("Escape");
	await expect(atlas).toHaveCount(0);
});

test("Page actions reflect the actual first and last page without trapping keyboard focus", async ({
	page,
}) => {
	const atlas = await openAtlas(page);
	const category = atlas.getByRole("combobox", { name: "Asset category" });
	const previous = atlas.getByRole("button", { name: "Previous page" });
	const next = atlas.getByRole("button", { name: "Next page" });
	await category.selectOption("Player");
	await expect(atlas.getByRole("status")).toHaveText("1/1");
	await expect(previous).toBeDisabled({ timeout: 2200 });
	await expect(next).toBeDisabled();
	await category.selectOption("Terrain");
	await expect(next).toBeEnabled();
	await next.focus();
	await page.keyboard.press("Enter");
	await expect(atlas.getByRole("status")).toHaveText(/^2\/\d+/);
	await previous.focus();
	await page.keyboard.press("Enter");
	await expect(previous).toBeDisabled();
	await expect(next).toBeFocused();
});

test("A case-insensitive asset name filter updates the page and empty state", async ({
	page,
}) => {
	const atlas = await openAtlas(page);
	const search = atlas.getByRole("searchbox", { name: "Filter asset names" });
	await expect(search).toBeVisible({ timeout: 2200 });
	await atlas
		.getByRole("combobox", { name: "Asset category" })
		.selectOption("Resources");
	await search.fill("  ORE VEIN 3 ");
	await expect(atlas.getByRole("status")).toHaveText("1/1");
	await search.fill("not-in-the-catalog");
	await expect(atlas.getByRole("status")).toHaveText(
		"No assets match this filter.",
	);
	await expect(atlas.getByRole("button", { name: "Next page" })).toBeDisabled();
	await search.clear();
	await expect(atlas.getByRole("status")).toHaveText(/^1\/\d+/);
	await expect(atlas.getByRole("button", { name: "Next page" })).toBeEnabled();
});

test("Campfire and weather buttons expose and update their on/off states", async ({
	page,
}) => {
	const atlas = await openAtlas(page);
	const fire = atlas.getByRole("button", { name: "Campfire" });
	const rain = atlas.getByRole("button", { name: "Rain", exact: true });
	const storm = atlas.getByRole("button", { name: "Thunderstorm" });
	const cold = atlas.getByRole("button", { name: "Cold" });
	await expect(fire).toHaveAttribute("aria-pressed", "true", { timeout: 2200 });
	await fire.click();
	await expect(fire).toHaveAttribute("aria-pressed", "false");
	for (const toggle of [rain, storm, cold]) {
		await expect(toggle).toHaveAttribute("aria-pressed", "false");
		await toggle.focus();
		await page.keyboard.press("Space");
		await expect(toggle).toHaveAttribute("aria-pressed", "true");
	}
});
