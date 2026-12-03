import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

type Kind = "lists" | "enemies" | "heroes" | "comparators";
const kinds: Kind[] = ["lists", "enemies", "heroes", "comparators"];

async function pauseWithRaider(page: Page) {
	await page.goto("/survival.html");
	await page.locator("#openWorld").click();
	await page.locator("#seedInput").fill("52");
	await page.locator("#createWorld").click();
	await page.locator("#saveFarm").click();
	await page.goto("/env.json");
	await page.evaluate(() => {
		const key = Object.keys(localStorage).find(
			(entry) =>
				entry.includes("emberwood-survival-1") && entry.endsWith("-52"),
		);
		if (!key) throw new Error("Missing seed 52 checkpoint");
		const save = JSON.parse(localStorage.getItem(key)!);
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
				{ id: "frost_crow", x: 136, y: 248, hp: 3, raidApproachReached: true },
			],
		});
		localStorage.setItem(key, JSON.stringify(save));
		localStorage.setItem("emberwood-auto-attack", "off");
	});
	await page.goto("/survival.html");
	await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
	await page.locator("#pause").click();
	await expect(page.locator("#pause")).toHaveText("Resume");
}

for (const kind of kinds) {
	test(`Thirty real render frames reuse the same ${kind}`, async ({ page }) => {
		await pauseWithRaider(page);
		await page.evaluate(() => {
			const probe = {
				frames: 0,
				lists: new Set(),
				enemies: new Set(),
				heroes: new Set(),
				comparators: new Set(),
			};
			Reflect.set(window, "survivalActorProbe", probe);
			const sort = Array.prototype.sort;
			Array.prototype.sort = function (compare) {
				const hero = this.at(-1);
				const enemy = this[0];
				if (
					probe.frames < 30 &&
					this.length >= 3 &&
					hero?.y === 264 &&
					Math.abs((enemy?.y ?? 0) - 248) < 8 &&
					this.every(
						(actor) =>
							typeof actor?.draw === "function" && Number.isFinite(actor.y),
					)
				) {
					probe.frames++;
					probe.lists.add(this);
					probe.enemies.add(enemy);
					probe.heroes.add(hero);
					probe.comparators.add(compare);
				}
				return sort.call(this, compare);
			};
		});
		await expect
			.poll(() =>
				page.evaluate(() => Reflect.get(window, "survivalActorProbe").frames),
			)
			.toBe(30);
		const distinct = await page.evaluate(
			(kind) => Reflect.get(window, "survivalActorProbe")[kind].size,
			kind,
		);
		expect(distinct, `Distinct ${kind} over 30 actual renderer sorts`).toBe(1);
	});
}
