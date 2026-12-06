import { readFile } from "node:fs/promises";
import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

const slot = "emberwood-survival-1:g6-52";

async function openWorldFiles(page: Page) {
	await page.goto("/survival.html");
	await page.locator("#openWorld").click();
	await page.locator("#seedInput").fill("52");
	await page.locator("#createWorld").click();
	await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
	await page.locator("#openWorld").click();
	await expect(page.locator("#savedWorlds")).toHaveValue("52");
}
async function downloadWorld(page: Page, id = "52") {
	const event = page.waitForEvent("download");
	await page.locator("#exportWorld").click();
	const download = await event;
	const name = `emberwood-survival-${id}.json`;
	expect(download.suggestedFilename()).toBe(name);
	await expect(page.locator("#worldFileStatus")).toHaveText(
		`Download started: ${name}`,
	);
	const file = await download.path();
	if (!file) throw new Error("Missing downloaded temporary world");
	return readFile(file);
}
function choose(page: Page, name: string, buffer: Buffer) {
	return page
		.locator("#worldImport")
		.setInputFiles({ name, mimeType: "application/json", buffer });
}
const checkpoint = (page: Page) =>
	page.evaluate((key) => localStorage.getItem(key), slot);

test("Cancel Import returns keyboard focus to the file input without modifying the world", async ({
	page,
}) => {
	await openWorldFiles(page);
	const bytes = await downloadWorld(page);
	const before = await checkpoint(page);
	await choose(page, "original.json", bytes);
	await expect(page.locator("#cancelWorldImport")).toBeFocused();
	await page.keyboard.press("Space");
	await expect(page.locator("#worldImportReview")).toBeHidden();
	await expect(page.locator("#worldImport")).toBeFocused({ timeout: 2200 });
	expect(await checkpoint(page)).toBe(before);
});

test("A changed local world retires its stale confirmation and preserves the newer checkpoint", async ({
	page,
}) => {
	await openWorldFiles(page);
	const bytes = await downloadWorld(page);
	await choose(page, "previous.json", bytes);
	await expect(page.locator("#worldImportReview")).toBeVisible();
	const newer = await page.evaluate((key) => {
		const doc = JSON.parse(localStorage.getItem(key)!);
		doc.survival.stock["cailiao-0001"] += 7;
		const newer = JSON.stringify(doc);
		localStorage.setItem(key, newer);
		return newer;
	}, slot);
	await page.locator("#confirmWorldImport").click();
	await expect(page.locator("#worldFileStatus")).toContainText(
		"changed in another tab",
	);
	await expect(page.locator("#worldImportReview")).toBeHidden({
		timeout: 2200,
	});
	await expect(page.locator("#worldImport")).toBeFocused();
	expect(await checkpoint(page)).toBe(newer);
	await choose(page, "reselected.json", bytes);
	await expect(page.locator("#worldImportReview")).toBeVisible();
	await expect(page.locator("#worldImportPrompt")).toContainText(
		"reselected.json",
	);
});

test("A late file-read failure cannot overwrite the newer valid file review", async ({
	page,
}) => {
	await openWorldFiles(page);
	const bytes = await downloadWorld(page);
	await page.evaluate(() => {
		const nativeRead = File.prototype.text;
		File.prototype.text = function () {
			if (this.name !== "old-read.json") return nativeRead.call(this);
			return new Promise((_resolve, reject) => {
				Reflect.set(window, "rejectOldRead", () =>
					reject(new Error("Old read failed.")),
				);
			});
		};
	});
	await choose(page, "old-read.json", bytes);
	await expect
		.poll(() =>
			page.evaluate(() => typeof Reflect.get(window, "rejectOldRead")),
		)
		.toBe("function");
	await choose(page, "new-valid.json", bytes);
	await expect(page.locator("#worldImportPrompt")).toContainText(
		"new-valid.json",
	);
	await page.evaluate(async () => {
		Reflect.get(window, "rejectOldRead")();
		await new Promise<void>((resolve) =>
			requestAnimationFrame(() => resolve()),
		);
	});
	await expect(page.locator("#worldFileStatus")).toHaveText("", {
		timeout: 2200,
	});
	await expect(page.locator("#worldImportReview")).toBeVisible();
});

test("A denied checkpoint explains how to retry export and never downloads a stale world", async ({
	page,
}) => {
	await openWorldFiles(page);
	const before = await checkpoint(page);
	await page.evaluate((key) => {
		const put = Storage.prototype.setItem;
		Storage.prototype.setItem = function (name, value) {
			if (this === localStorage && name === key)
				throw new DOMException("Test storage is full", "QuotaExceededError");
			put.call(this, name, value);
		};
		Reflect.set(window, "restoreWorldWrites", () => {
			Storage.prototype.setItem = put;
		});
	}, slot);
	let downloads = 0;
	page.on("download", () => {
		downloads++;
	});
	await page.locator("#exportWorld").click();
	await expect(page.locator("#worldFileStatus")).toContainText(
		"Then retry Export World.",
		{ timeout: 2200 },
	);
	expect(downloads).toBe(0);
	expect(await checkpoint(page)).toBe(before);
	await page.evaluate(() => Reflect.get(window, "restoreWorldWrites")());
	const file = JSON.parse((await downloadWorld(page)).toString("utf8"));
	expect(file.checksum).toMatch(/^[0-9a-f]{8}$/);
	expect(downloads).toBe(1);
});

test("Export names and downloads the selected saved world rather than the active one", async ({
	page,
}) => {
	await openWorldFiles(page);
	await page.locator("#seedInput").fill("73");
	await page.locator("#createWorld").click();
	await expect(page.locator("#worldSeed")).toHaveText("Seeds 73");
	await page.locator("#openWorld").click();
	await page.locator("#savedWorlds").selectOption("52");
	const file = JSON.parse((await downloadWorld(page)).toString("utf8"));
	expect(file.mode).toBe("survival");
	expect(file.payload.survival.seed).toBe(52);
	await page.locator("#closeWorld").click();
	await expect(page.locator("#worldSeed")).toHaveText("Seeds 73");
});
