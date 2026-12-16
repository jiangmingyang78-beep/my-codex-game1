import { launchAdventure } from "./launch";
import type { Page } from "@playwright/test";
import { button } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

const runKey = "emberwood-torch:run:v1";
const readSave = (page: Page) =>
	page.evaluate((key) => localStorage.getItem(key), runKey);

async function makeSave(page: Page) {
	await page.goto("/");
	await launchAdventure(page);
	await button(page, "New Game").click();
	await button(page, "Pause").click();
	await button(page, "Save progress").click();
	await expect.poll(() => readSave(page)).not.toBeNull();
	await button(page, "Return to title").click();
	await launchAdventure(page);
	const saved = await readSave(page);
	if (!saved) throw new Error("Expected disposable Adventure save");
	return saved;
}

async function choose(page: Page, json: string) {
	const ask = page.waitForEvent("filechooser");
	await button(page, "Import Save").press("Enter");
	await (await ask).setFiles({
		name: "disposable-adventure.json",
		mimeType: "application/json",
		buffer: Buffer.from(json),
	});
	await expect(page.getByText("disposable-adventure.json", { exact: true })).toBeVisible();
	await expect(button(page, "Cancel")).toBeFocused();
}

const notice = (page: Page) =>
	page.getByRole("group", { name: "Adventure save files" }).getByRole("status");

test("A successful fresh import focuses Continue Game and Enter starts the imported run", async ({
	page,
	browser,
}) => {
	// Exercise two cold Adventure starts and the import in one test.
	test.setTimeout(60_000);
	const json = await makeSave(page);
	// Release the first renderer before starting a second cold Adventure session.
	const title = new URL("/", page.url()).href;
	await page.goto("about:blank");
	const context = await browser.newContext({ reducedMotion: "reduce" });
	try {
		const fresh = await context.newPage();
		await fresh.goto(title);
		await launchAdventure(fresh);
		await expect(button(fresh, "New Game")).toBeEnabled();
		await expect(button(fresh, "Continue Game")).toBeDisabled();
		await choose(fresh, json);
		await button(fresh, "Confirm Import").press("Enter");
		await expect(notice(fresh)).toHaveText(/Adventure save imported/);
		await expect(button(fresh, "Continue Game")).toBeFocused();
		await expect(button(fresh, "Pause")).toBeHidden();
		await fresh.keyboard.press("Enter");
		await expect(button(fresh, "Pause")).toBeVisible({ timeout: 25_000 });
	} finally {
		await context.close();
	}
});

test("Rejected imports return focus to Import Save; a retry can replace the save", async ({
	page,
}) => {
	const json = await makeSave(page);
	await choose(page, "{");
	await button(page, "Replace Save").press("Enter");
	await expect(notice(page)).toHaveText(/valid Adventure save/);
	await expect(button(page, "Import Save")).toBeFocused();
	expect(await readSave(page)).toBe(json);

	await choose(page, json);
	await button(page, "Replace Save").press("Enter");
	await expect(notice(page)).toHaveText(/Adventure save imported/);
	await expect(button(page, "Continue Game")).toBeFocused();
	expect(
		await page.evaluate((key) => localStorage.getItem(key), `${runKey}:backup`),
	).toBe(json);
});

test("Finishing a queued import does not steal focus from another title control", async ({
	page,
}) => {
	const json = await makeSave(page);
	await choose(page, json);
	await page.evaluate(
		(key) =>
			new Promise<void>((held) => {
				void navigator.locks.request(
					key,
					() =>
						new Promise<void>((release) => {
							window.addEventListener("release-test-import", () => release(), {
								once: true,
							});
							held();
						}),
				);
			}),
		runKey,
	);
	const newGame = button(page, "New Game");
	try {
		await button(page, "Replace Save").press("Enter");
		await expect(button(page, "Replace Save")).toBeDisabled();
		await newGame.focus();
		await expect(newGame).toBeFocused();
	} finally {
		await page.evaluate(() =>
			window.dispatchEvent(new Event("release-test-import")),
		);
	}
	await expect(notice(page)).toHaveText(/Adventure save imported/);
	await expect(newGame).toBeFocused();
});

test("An unreadable Adventure file returns keyboard focus to Import Save for retry", async ({
	page,
}) => {
	const json = await makeSave(page);
	await page.evaluate(() => {
		const read = File.prototype.text;
		File.prototype.text = function () {
			if (this.name !== "unreadable-adventure.json") return read.call(this);
			return new Promise<string>((_resolve, reject) => {
				window.addEventListener(
					"test-release-unreadable-file",
					() =>
						reject(new DOMException("Test file became unreadable", "NotReadableError")),
					{ once: true },
				);
			});
		};
	});

	const trigger = button(page, "Import Save");
	const ask = page.waitForEvent("filechooser");
	await trigger.press("Enter");
	await (await ask).setFiles({
		name: "unreadable-adventure.json",
		mimeType: "application/json",
		buffer: Buffer.from(json),
	});
	await expect(trigger).toBeDisabled();
	await page.evaluate(() => window.dispatchEvent(new Event("test-release-unreadable-file")));
	await expect(notice(page)).toHaveText(/Could not read the save file/);
	await expect(trigger).toBeEnabled();
	await expect(trigger).toBeFocused();
	await expect(button(page, "Replace Save")).toHaveCount(0);
	expect(await readSave(page)).toBe(json);

	const retry = page.waitForEvent("filechooser");
	await page.keyboard.press("Enter");
	await (await retry).setFiles({
		name: "readable-adventure.json",
		mimeType: "application/json",
		buffer: Buffer.from(json),
	});
	await expect(button(page, "Cancel")).toBeFocused();
	await page.keyboard.press("Escape");
	await expect(trigger).toBeFocused();
	expect(await readSave(page)).toBe(json);
});
