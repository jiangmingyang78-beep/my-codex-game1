import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

async function openSurvival(page: Page) {
	await page.goto("/survival.html");
	await page.locator("#openWorld").click();
	await page.locator("#seedInput").fill("52");
	await page.locator("#createWorld").click();
	await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
}

test("Space pauses Survival on the focused Pause button and resumes without opening menus", async ({
	page,
}) => {
	await openSurvival(page);
	const pause = page.locator("#pause");
	await pause.focus();
	await page.keyboard.press("Space");
	await expect(pause).toHaveText("Resume", { timeout: 2500 });
	await page.keyboard.press("Escape");
	await expect(pause).toHaveText("Pause");
});

test("Space opens the focused Pack button and I still closes the pack dialog", async ({
	page,
}) => {
	await openSurvival(page);
	await page.locator("#openPack").focus();
	await page.keyboard.press("Space");
	await expect(page.locator("#packDialog")).toBeVisible({ timeout: 2500 });
	await page.keyboard.press("i");
	await expect(page.locator("#packDialog")).toBeHidden();
	await expect(page.locator("#openPack")).toBeFocused();
});

test("Space on the Save button writes a real Survival checkpoint", async ({
	page,
}) => {
	await openSurvival(page);
	const slot = "emberwood-survival-1:g6-52";
	const readSlot = () => page.evaluate((key) => localStorage.getItem(key), slot);
	const before = await readSlot();
	expect(before).not.toBeNull();
	// Keep the original checkpoint intact so the stale-tab guard stays active.
	await page.keyboard.down("a");
	try {
		await page.waitForFunction(() => {
			const label = document.querySelector("#mapCoordinates")?.textContent;
			return label && Number.parseInt(label, 10) < 5;
		});
	} finally {
		await page.keyboard.up("a");
	}
	await page.locator("#saveFarm").focus();
	await page.keyboard.press("Space");
	await expect(page.locator("#message")).toHaveText(
		"Survival progress saved.",
		{ timeout: 2500 },
	);
	const after = await readSlot();
	expect(after).not.toBeNull();
	expect(after).not.toBe(before);
	expect(JSON.parse(after!).hero.x).toBeLessThan(JSON.parse(before!).hero.x);
});

test("Typeahead chooses The ferry from the focused map selector without opening Technology", async ({
	page,
}) => {
	await openSurvival(page);
	const kind = page.locator("#landmarkKind");
	await kind.selectOption("mine");
	await kind.focus();
	await page.keyboard.press("t");
	await expect(page.locator("#techDialog")).toBeHidden();
	await expect(kind).toHaveValue("crossing", { timeout: 2500 });
	await expect(kind).toBeFocused();
	await page.locator("#addLandmark").focus();
	await page.keyboard.press("Space");
	await expect(page.locator("#landmarkTarget option:checked")).toContainText(
		"The ferry",
	);
});

test("Space outside native controls still reaches the gameplay handler", async ({
	page,
}) => {
	await openSurvival(page);
	await page.locator("#openPack").focus();
	await page.locator("#openPack").evaluate((node) => node.blur());
	await page.evaluate(() => {
		window.addEventListener("keydown", (event) => {
			if (event.code === "Space")
				Reflect.set(window, "survivalKeyProbe", {
					trusted: event.isTrusted,
					consumed: event.defaultPrevented,
				});
		});
	});
	await page.keyboard.press("Space");
	expect(
		await page.evaluate(() => Reflect.get(window, "survivalKeyProbe")),
	).toEqual({ trusted: true, consumed: true });
	await expect(page.locator("#packDialog")).toBeHidden();
});
