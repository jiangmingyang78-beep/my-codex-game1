import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

const slot = "emberwood-survival-1:g6-52";
const mapSave = (page: Page) =>
	page.evaluate((key) => JSON.parse(localStorage.getItem(key)!).survival, slot);

async function begin(page: Page) {
	await page.goto("/survival.html");
	await page.locator("#openWorld").click();
	await page.locator("#seedInput").fill("52");
	await page.locator("#createWorld").click();
	await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
}

async function mark(page: Page, kind: string) {
	await page.locator("#landmarkKind").selectOption(kind);
	await page.locator("#addLandmark").click();
}

test("A new named marker confirms its actual cell and survives a reload", async ({
	page,
}) => {
	await begin(page);
	await mark(page, "crossing");
	await expect(page.locator("#message")).toHaveText(
		"Added The ferry at 5, 16.",
		{ timeout: 2500 },
	);
	const save = await mapSave(page);
	expect(save.landmarks).toEqual([{ x: 5, y: 16, kind: "crossing" }]);
	await page.reload();
	await expect(page.locator("#landmarkTarget")).toHaveValue("5,16");
	await expect(page.locator("#landmarkTarget option:checked")).toContainText(
		"The ferry",
	);
});

test("Changing the marker at the same spot names both types and keeps only one marker", async ({
	page,
}) => {
	await begin(page);
	await mark(page, "mine");
	await mark(page, "shelter");
	await expect(page.locator("#message")).toHaveText(
		"Changed Mine to Temporary camp at 5, 16.",
		{ timeout: 2500 },
	);
	expect((await mapSave(page)).landmarks).toEqual([
		{ x: 5, y: 16, kind: "shelter" },
	]);
});

test("Removing the current marker identifies the removed marker and restores the camp route", async ({
	page,
}) => {
	await begin(page);
	await mark(page, "shelter");
	await page.locator("#removeLandmark").click();
	await expect(page.locator("#message")).toHaveText(
		"Removed Temporary camp. Tracking Campfire Camp.",
		{ timeout: 2500 },
	);
	await expect(page.locator("#landmarkTarget")).toBeFocused();
	await expect(page.locator("#landmarkTarget")).toHaveValue("camp");
	await expect(page.locator("#removeLandmark")).toBeDisabled();
	const saved = await mapSave(page);
	expect(saved.landmarks).toEqual([]);
	expect(saved.landmarkTarget).toBe("camp");
});

test("Selecting another destination names the active route without creating another marker", async ({
	page,
}) => {
	await begin(page);
	await mark(page, "mine");
	await page.locator("#landmarkTarget").selectOption("camp");
	await expect(page.locator("#message")).toHaveText("Tracking Campfire Camp.", {
		timeout: 2500,
	});
	await page.locator("#landmarkTarget").selectOption("5,16");
	await expect(page.locator("#message")).toHaveText(/^Tracking Mine.*5, 16\.$/);
	const saved = await mapSave(page);
	expect(saved.landmarks).toEqual([{ x: 5, y: 16, kind: "mine" }]);
	expect(saved.landmarkTarget).toBe("5,16");
});

test("The map names the reached marker and uses singular and plural distance", async ({
	page,
}) => {
	await begin(page);
	const bearing = page.locator("#landmarkBearing");
	await expect(bearing).toHaveText("East · 1 tile");

	await mark(page, "mine");
	await expect(bearing).toHaveText("At Mine");
	await page.reload();
	await expect(bearing).toHaveText("At Mine");

	await page.locator("#game").focus();
	await page.keyboard.down("a");
	try {
		await page.waitForFunction(
			() => {
				const text = document.getElementById("mapCoordinates")?.textContent;
				return text && Number(text.split(",")[0]) < 5;
			},
			undefined,
			{ timeout: 6_000 },
		);
	} finally {
		await page.keyboard.up("a");
	}
	await page.locator("#landmarkTarget").selectOption("camp");
	const [x, y] = (await page.locator("#mapCoordinates").innerText())
		.split(",")
		.map(Number);
	expect(y).toBe(16);
	expect(x).toBeLessThanOrEqual(4);
	await expect(bearing).toHaveText(`East · ${6 - x} tiles`);
	expect((await mapSave(page)).landmarks).toEqual([{ x: 5, y: 16, kind: "mine" }]);
});
