import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

const wood = "cailiao-0001";
const source = "902"; // Seed 52 tile (2,18), outside the fire's two-tile depot radius.
const slot = "emberwood-survival-1:g6-52";

async function restoreHelper(page: Page, fuel: number) {
	await page.clock.install();
	await page.goto("/survival.html");
	await page.locator("#openWorld").click();
	await page.locator("#seedInput").fill("52");
	await page.locator("#createWorld").click();
	const seed = page.locator("#worldSeed");
	await expect(seed).toContainText("52");
	const save = page.locator("#saveFarm");
	await save.click();
	await page.goto("/env.json");
	await page.evaluate(
		({ fuel, slot, source, wood }) => {
			const file = JSON.parse(localStorage.getItem(slot)!);
			const { survival } = file;
			Object.assign(file.hero, { x: 88, y: 200 });
			survival.fuel = fuel;
			survival.campProjects.berryFeeder = { wood: 2, berry: 2 };
			survival.critterWorkClock = { nextAt: survival.age + 4, round: 1 };
			survival.weather = { weatherId: "clear", remainingSec: 120 };
			survival.groundItems = { [source]: { items: { [wood]: 1 }, landsAt: 0 } };
			localStorage.setItem(slot, JSON.stringify(file));
		},
		{ fuel, slot, source, wood },
	);
	await page.goto("/survival.html");
	await expect(seed).toContainText("52");
	const status = page.locator("#critterWorkStatus");
	await expect(status).toHaveText(/Next work check/);
	const read = () =>
		page.evaluate(
			(key) => JSON.parse(localStorage.getItem(key)!).survival,
			slot,
		);
	return { status, save, read };
}

for (const { fuel, task, receipt } of [
	{ fuel: 30, task: "fuel", receipt: "bringing wood for the campfire" },
	{ fuel: 220, task: "haul", receipt: "hauling wood to camp" },
]) {
	test(`Camp helper names its ${task} task while carrying the same wood`, async ({
		page,
	}) => {
		test.setTimeout(75_000);
		const camp = await restoreHelper(page, fuel);
		const before = await camp.read();
		expect(before.groundItems[source].items[wood]).toBe(1);
		await page.clock.runFor(4200);
		let seen = "";
		for (let tick = 0; tick < 32; tick++) {
			const text = await camp.status.textContent();
			if (text && /carrying a twig|bringing wood|hauling wood/.test(text)) {
				seen = text;
				break;
			}
			await page.clock.runFor(250);
		}
		expect(seen).toMatch(new RegExp(`^(Fox|Squirrel) · ${receipt}$`));
		await page.clock.runFor(4700);
		await expect(camp.status).toHaveText(/Next work check/);
		await camp.save.click();
		const after = await camp.read();
		expect(after.groundItems[source]).toBeUndefined();
		expect(after.stock[wood]).toBe(before.stock[wood]);
		const woodOnGround = Object.values(
			after.groundItems as Record<string, { items: Record<string, number> }>,
		).reduce((sum, pile) => sum + (pile.items[wood] ?? 0), 0);
		expect(woodOnGround).toBe(task === "fuel" ? 0 : 1);
		if (task === "fuel") expect(after.fuel).toBeGreaterThan(fuel + 8);
		else expect(after.fuel).toBeLessThan(fuel);
		await page.reload();
		await expect(camp.status).toHaveText(/Next work check/);
		const restored = await camp.read();
		expect(restored.groundItems).toEqual(after.groundItems);
		expect(restored.stock[wood]).toBe(before.stock[wood]);
	});
}
