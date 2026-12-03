import { expect, test } from "./browser-fixture";

test("build a seismoscope, read the bead and recover its notes in the same world", async ({
	page,
}) => {
	await page.goto("/");
	await page.locator('[data-ocid="title.survival_button"]').click();
	await page.locator("#openWorld").click();
	await page.locator("#seedInput").fill("52");
	await page.locator("#createWorld").click();
	await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
	await page.keyboard.down("d");
	await page.waitForTimeout(490);
	await page.keyboard.up("d");
	await page.locator("#omenOpen").click();
	await page.getByRole("button", { name: /Build here/ }).click();
	await expect(page.locator("#omenBody h3").first()).toContainText("tier 1");
	await page.getByRole("button", { name: "Read field clue" }).click();
	const hint = await page.locator("#omenStatus").innerText();
	expect(hint).toContain("Bead falls");
	await page.getByRole("button", { name: "Take field reading" }).click();
	await expect(page.locator("#omenStatus")).toContainText("sample 1");
	await page.getByRole("button", { name: "Show compass" }).click();
	await page.locator("#omenClose").click();
	await page.reload();
	const continueButton = page.locator("#primary");
	if (await continueButton.isVisible()) await continueButton.click();
	await page.locator("#omenOpen").click();
	await expect(page.locator("#omenBody h3").first()).toContainText("tier 1");
	await expect(page.locator("#omenBody")).toContainText("1 field readings");
	await page.locator("#omenRecords").click();
	await expect(page.locator("#omenBody")).toContainText("Frost mirror");
});
