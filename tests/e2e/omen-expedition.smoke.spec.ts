import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

type Tile = { x: number; y: number };
declare global {
	interface Window {
		emberwoodSurvey: {
			snapshot(): {
				daySeconds: number;
				phase: string;
				position: Tile;
				hero: Tile;
				camera: Tile;
				journal: {
					wind: { site: string; choice: string | null; edge: Tile };
					sites: (Tile & { id: string; decoy: Tile })[];
					pieces: Record<string, unknown>;
					display?: Tile;
				};
			};
			walkable(x: number, y: number): boolean;
		};
	}
}

// Drive normal movement through the keyboard. The optional inspector only reads the world.
async function walkTo(page: Page, destination: Tile) {
	await page.waitForFunction(
		() => window.emberwoodSurvey?.snapshot().phase === "play",
	);
	await page.evaluate(async (dest) => {
		const debug = window.emberwoodSurvey;
		const start = debug.snapshot().position;
		const key = (p: Tile) => p.x + "," + p.y;
		const queue = [start],
			parents = new Map<string, Tile | null>([[key(start), null]]);
		for (let i = 0; i < queue.length && !parents.has(key(dest)); i++) {
			const p = queue[i];
			for (const [dx, dy] of [
				[1, 0],
				[0, 1],
				[-1, 0],
				[0, -1],
			]) {
				const q = { x: p.x + dx, y: p.y + dy };
				if (
					Math.hypot(q.x - 6, q.y - 16) > 45 ||
					parents.has(key(q)) ||
					!debug.walkable(q.x, q.y)
				)
					continue;
				parents.set(key(q), p);
				queue.push(q);
			}
		}
		if (!parents.has(key(dest))) throw Error("No reachable survey route");
		const path: Tile[] = [];
		for (let t: Tile | null = dest; t; t = parents.get(key(t)) ?? null)
			path.unshift(t);
		const press = (type: string, key: string) =>
			document.body.dispatchEvent(
				new KeyboardEvent(type, { key, bubbles: true }),
			);
		for (const t of path) {
			for (const [axis, back, forward] of [
				["x", "a", "d"],
				["y", "w", "s"],
			] as const) {
				const target = t[axis] * 16 + 8,
					sign = Math.sign(target - debug.snapshot().hero[axis]);
				if (Math.abs(target - debug.snapshot().hero[axis]) < 3) continue;
				const k = sign > 0 ? forward : back,
					end = performance.now() + 7500;
				press("keydown", k);
				try {
					while (sign * (target - debug.snapshot().hero[axis]) > 2.5) {
						if (performance.now() > end)
							throw Error(
								"Movement blocked at " +
									key(t) +
									" / " +
									k +
									" / " +
									JSON.stringify(debug.snapshot().hero) +
									" / " +
									debug.snapshot().phase,
							);
						press("keydown", k);
						await new Promise(requestAnimationFrame);
					}
				} finally {
					press("keyup", k);
				}
			}
		}
	}, destination);
}

test("walk from the hearth to the generated inscription and exhibit the recovered dragon head", async ({
	page,
}) => {
	test.setTimeout(150000);
	await page.goto("/survival.html?omenDebug=1");
	await page.locator("#openWorld").click();
	await page.locator("#seedInput").fill("52");
	await page.locator("#createWorld").click();
	await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
	const book = () => page.locator("#omenOpen").click();
	const back = () => page.locator("#omenClose").click();
	await walkTo(page, { x: 8, y: 16 });
	await book();
	const progress = page.getByText(/^Listening Disc · [0-3]\/3 parts/);
	await expect(progress).toContainText(
		"0/3 parts. Next: Find the copper dragon head",
	);
	await page.getByRole("button", { name: /Build here/ }).click();
	await page.getByRole("button", { name: "Read field clue" }).click();
	await page.getByRole("button", { name: "Take field reading" }).click();
	await back();
	await walkTo(page, { x: 11, y: 16 });
	await page.keyboard.press("j");
	const site = await page.evaluate(
		() => window.emberwoodSurvey.snapshot().journal.sites[0],
	);
	await walkTo(page, { x: site.x, y: site.y });
	await book();
	await page.getByRole("button", { name: "Take field reading" }).click();
	await page.getByRole("button", { name: "Examine seam" }).click();
	await expect(page.locator("#omenStatus")).toContainText(
		"Copper dragon head uncovered",
	);
	await expect(progress).toContainText(
		"1/3 parts. Next: Rub the slab for the eight-way scale",
	);
	await page.getByRole("button", { name: "Rub slab" }).click();
	await expect(progress).toContainText(
		"2/3 parts. Next: Cast the collecting pan at the hearth",
	);
	await back();
	await walkTo(page, { x: 7, y: 16 });
	await book();
	await page.getByRole("button", { name: "Exhibit at camp" }).click();
	await expect(page.locator("#omenStatus")).toContainText("Copper head placed");
	await expect(progress).toContainText("2/3 parts · Copper head displayed");
	await page.getByRole("button", { name: "Inspect exhibit" }).click();
	await expect(page.locator("#omenStatus")).toContainText("1 lit heads");
	await back();
	await page.reload();
	await book();
	await expect(progress).toContainText("2/3 parts · Copper head displayed");
	await page.getByRole("button", { name: "Inspect exhibit" }).click();
	await expect(page.locator("#omenStatus")).toContainText("1 lit heads");
	await back();

	// Stage only the two remaining raw materials; cast and exhibit normally.
	await page.goto("/env.json");
	await page.evaluate(() => {
		const key = "emberwood-survival-1:g6-52";
		const save = JSON.parse(localStorage.getItem(key)!);
		Object.assign(save.survival.stock, {
			"cailiao-0002": 2,
			"cailiao-0003": 1,
		});
		localStorage.setItem(key, JSON.stringify(save));
	});
	await page.goto("/survival.html?omenDebug=1");
	await book();
	await page.getByRole("button", { name: /^Cast pan/ }).click();
	await expect(progress).toContainText(
		"3/3 parts · Copper head displayed. Next: Exhibit the assembled disc at camp",
	);
	await page.getByRole("button", { name: "Exhibit at camp" }).click();
	await expect(progress).toContainText("3/3 parts · Restored and displayed");
	await back();
	await page.reload();
	await book();
	await expect(progress).toContainText("3/3 parts · Restored and displayed");
});
