import { expect, test } from "./browser-fixture";

const slot = "emberwood-survival-1:g6-52";
const remaining = 4 - 2 * 1.35;

test("Survival F1 shows readable health without changing the saved raider", async ({
	page,
}) => {
	await page.goto("/survival.html");
	await page.locator("#openWorld").click();
	await page.locator("#seedInput").fill("52");
	await page.locator("#createWorld").click();
	await page.locator("#saveFarm").click();
	await page.goto("/env.json");
	await page.evaluate(
		({ slot, remaining }) => {
			const raw = localStorage.getItem(slot);
			if (!raw) throw new Error("Missing Survival 52 checkpoint");
			const save = JSON.parse(raw);
			Object.assign(save.hero, { x: 88, y: 264, hp: 6 });
			Object.assign(save.survival, {
				age: 160,
				peacefulNight: false,
				cozyMode: false,
				raid: {
					day: 1,
					stage: "active",
					warning: 3,
					budget: 1,
					remaining: 0,
					retryAt: 0,
				},
				raiders: [
					{
						id: "ash_wolf",
						x: 136,
						y: 248,
						hp: remaining,
						raidApproachReached: true,
					},
				],
			});
			localStorage.setItem(slot, JSON.stringify(save));
			localStorage.setItem("emberwood-auto-attack", "off");
		},
		{ slot, remaining },
	);
	await page.clock.install();
	await page.clock.pauseAt(await page.evaluate(() => Date.now() + 100));
	await page.goto("/survival.html");
	await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
	await page.clock.runFor(48);
	const box = (await page.locator("#game").boundingBox())!;
	await page.mouse.move(
		box.x + (240 * box.width) / 384,
		box.y + (90 * box.height) / 224,
	);
	await page.keyboard.press("F1");
	const details = page.getByRole("complementary", { name: "World details" });
	await expect(
		details.getByRole("heading", { name: "Ash Wolf" }),
	).toBeVisible();
	await expect(
		details.locator("dt", { hasText: /^Health$/ }).locator("+ dd"),
	).toHaveText("1.3 / 4");
	await expect(
		details.locator("dt", { hasText: /^Wood$/ }).locator("+ dd"),
	).toHaveText("×1 · Guaranteed drop");
	await page.keyboard.press("Escape");
	const saveButton = (await page.locator("#saveFarm").boundingBox())!;
	await page.mouse.click(
		saveButton.x + saveButton.width / 2,
		saveButton.y + saveButton.height / 2,
	);
	await expect(page.locator("#message")).toHaveText("Survival progress saved.");
	const savedHealth = await page.evaluate((slot) => {
		const raiders = JSON.parse(localStorage.getItem(slot)!).survival.raiders;
		return raiders.find((raider: { id: string }) => raider.id === "ash_wolf")
			?.hp;
	}, slot);
	expect(savedHealth).toBe(remaining);
});
