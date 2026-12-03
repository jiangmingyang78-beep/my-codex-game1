import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

const slot = "emberwood-survival-1:g6-52";
const url = "/survival.html?omenDebug=1";

// Use the production slot format to enter a climate boundary without waiting in real time.
async function enterDay(
	page: Page,
	day: number,
	cell: { x: number; y: number },
	seconds: number,
	legacy = false,
) {
	await page.locator("#saveFarm").click();
	await page.goto("/env.json");
	await page.evaluate(
		({ day, cell, seconds, slot, legacy }) => {
			const save = JSON.parse(localStorage.getItem(slot)!);
			save.survival.age = (day - 1) * seconds + 1;
			if (legacy) {
				delete save.survival.omens;
				save.survival.stock["cailiao-0001"] = 37;
			}
			Object.assign(save.hero, { x: 16 * cell.x + 8, y: 16 * cell.y + 8 });
			localStorage.setItem(slot, JSON.stringify(save));
		},
		{ day, cell, seconds, slot, legacy },
	);
	await page.goto(url, { waitUntil: "domcontentloaded" });
	await page.waitForFunction(
		() => window.emberwoodSurvey?.snapshot().journal?.sites?.length,
	);
}
test("load a pre-survey slot, preserve camp stock and collect a single reward across three wind days", async ({
	page,
}) => {
	test.setTimeout(90000);
	await page.goto(url);
	await page.locator("#openWorld").click();
	await page.locator("#seedInput").fill("52");
	await page.locator("#createWorld").click();
	await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
	const seconds = await page.evaluate(
		() => window.emberwoodSurvey.snapshot().daySeconds,
	);
	await enterDay(page, 1, { x: 5, y: 16 }, seconds, true);
	await page.locator("#saveFarm").click();
	expect(
		await page.evaluate(
			(key) =>
				JSON.parse(localStorage.getItem(key)!).survival.stock["cailiao-0001"],
			slot,
		),
	).toBe(37);
	const scar = await page.evaluate(() => {
		const j = window.emberwoodSurvey.snapshot().journal;
		return j.sites.find((s) => s.id === j.wind.site)!;
	});
	await enterDay(page, 2, scar.decoy, seconds);
	await page.locator("#omenOpen").click();
	await page.getByRole("button", { name: "Collect wind seeds" }).click();
	await expect(page.locator("#omenStatus")).toContainText(
		"Four windborne seeds",
	);
	await page.locator("#omenClose").click();
	await page.reload();
	await page.waitForFunction(
		() => window.emberwoodSurvey?.snapshot().journal?.wind?.choice === "seeds",
	);
	const edge = await page.evaluate(
		() => window.emberwoodSurvey.snapshot().journal.wind.edge,
	);
	await enterDay(page, 3, scar, seconds);
	// The shelf is passable only after day three begins. Restore a checkpoint on it now.
	await enterDay(page, 3, edge, seconds);
	await page.locator("#omenOpen").click();
	await page.getByRole("button", { name: "Read wind / examine shelf" }).click();
	await expect(page.locator("#omenStatus")).toContainText("one coal");
	await page.locator("#omenClose").click();
	await page.reload();
	await page.locator("#omenOpen").click();
	await page.getByRole("button", { name: "Read wind / examine shelf" }).click();
	await expect(page.locator("#omenStatus")).not.toContainText("yields");
});
