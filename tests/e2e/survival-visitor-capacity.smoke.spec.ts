import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

const wood = "cailiao-0001";
const berry = "shiwu-0004";

async function loadGuest(page: Page, berries: number) {
	await page.goto("/survival.html");
	await page.locator("#openWorld").click();
	await page.locator("#seedInput").fill("52");
	await page.locator("#createWorld").click();
	await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
	await page.locator("#saveFarm").click();
	await page.goto("/env.json");
	const key = await page.evaluate(
		({ berries, wood, berry }) => {
			const slot = Object.keys(localStorage).find((id) =>
				/^emberwood-survival-1:g\d+-52$/.test(id),
			);
			if (!slot) throw new Error("Missing disposable seed 52");
			const file = JSON.parse(localStorage.getItem(slot) ?? "null");
			const { survival } = file;
			Object.assign(survival, {
				age: 2 * 192 + 160,
				winterDay: 3,
				peacefulNight: true,
				fuel: 120,
				peacefulVisit: {
					day: 3,
					visitors: [{ id: 0, kind: "night_owl", x: 72, y: 264 }],
				},
				packSlots: Array(48).fill(null),
			});
			for (const id of Object.keys(survival.stock)) survival.stock[id] = 0;
			survival.stock[wood] = 47 * 99;
			survival.stock[berry] = berries;
			localStorage.setItem(slot, JSON.stringify(file));
			return slot;
		},
		{ berries, wood, berry },
	);
	await page.goto("/survival.html");
	const offer = page.locator("#visitorOffer");
	const message = page.locator("#message");
	await expect(offer).toBeVisible();
	const read = () =>
		page.evaluate((key) => localStorage.getItem(key) ?? "null", key);
	return { offer, message, read };
}

test("A full pack keeps the quiet visitor and its offering when the gift will not fit", async ({
	page,
}) => {
	const { offer, message, read } = await loadGuest(page, 2);
	const before = await read();
	await offer.click();
	await expect(message).toHaveText(
		"Make room in your pack for the visitor's gift.",
	);
	await expect(offer).toBeVisible();
	expect(await read()).toBe(before);
	await page.locator("#saveFarm").click();
	const after = JSON.parse(await read()).survival;
	const original = JSON.parse(before).survival;
	expect(after.stock).toEqual(original.stock);
	expect(after.peacefulVisit).toEqual(original.peacefulVisit);
});

test("A quiet visitor's gift can replace the final offering in the same slot", async ({
	page,
}) => {
	const { offer, message, read } = await loadGuest(page, 1);
	const before = JSON.parse(await read()).survival;
	await offer.click();
	await expect(message).toHaveText(/^Curious Night Owl left you .+\.$/);
	await expect(offer).toBeHidden();
	await page.reload();
	await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
	await expect(offer).toBeHidden();
	const after = JSON.parse(await read()).survival;
	expect(after.stock[berry]).toBe(0);
	expect(after.stock[wood]).toBe(47 * 99);
	const differences = Object.entries<number>(after.stock)
		.map(([id, count]) => count - (before.stock[id] ?? 0))
		.filter(Boolean)
		.sort((a, b) => a - b);
	expect(differences).toEqual([-1, 1]);
	expect(after.peacefulVisit.visitors).toEqual([]);
});
