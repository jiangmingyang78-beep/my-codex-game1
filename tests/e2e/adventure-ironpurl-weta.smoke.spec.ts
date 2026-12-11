import type { Page } from "@playwright/test";
import {
	type AdventureSceneImage,
	button,
	restore,
} from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

const settled = "ironpurl-weta:settled";
const hop = "ironpurl-weta:hop";
const x = 155.5 * 16;
const y = 43.6 * 16;

async function visit(page: Page, elapsed: number, weather: string) {
	await page.emulateMedia({ reducedMotion: "reduce" });
	await restore(
		page,
		{
			elapsed,
			weather,
			camp: 3,
			hero: { x: 2472, y: 680, light: 100, invulnerableSec: 40 },
		},
		false,
	);
	await page.evaluate((key) => {
		const factory = Reflect.get(window, "Phaser").GameObjects.GameObjectFactory
			.prototype;
		const create = factory.image;
		factory.image = function (...args: unknown[]) {
			const actor = create.apply(this, args);
			if (args[2] === key) Reflect.set(window, "ironpurlActor", actor);
			return actor;
		};
	}, settled);
	await button(page, "Continue Game").click();
	await expect(page.locator("[data-hud-clock]")).toContainText("Ice Gorge", {
		timeout: 20_000,
	});
}

const read = (page: Page) =>
	page.evaluate(() => {
		const actor = Reflect.get(window, "ironpurlActor") as AdventureSceneImage;
		if (!actor?.scene) return null;
		const camera = actor.scene.cameras.main;
		return {
			name: actor.name,
			x: actor.x,
			y: actor.y,
			pose: actor.texture.key,
			drawn:
				camera.worldView.contains(actor.x, actor.y) && actor.willRender(camera),
			interactive: Boolean(actor.body || actor.input),
		};
	});

test("The stone weta hops at the Ice Gorge cliff, then stays still with reduced motion", async ({
	page,
}, info) => {
	await visit(page, 325, "clear");
	const rest = {
		name: "Ironpurl Stone Weta",
		x,
		y,
		pose: settled,
		drawn: true,
		interactive: false,
	};
	await expect.poll(() => read(page)).toEqual(rest);
	await page.emulateMedia({ reducedMotion: "no-preference" });
	const trace = await page.evaluate(async () => {
		const a = Reflect.get(window, "ironpurlActor") as AdventureSceneImage;
		const xs = new Set<number>(),
			ys = new Set<number>(),
			poses = new Set<string>();
		const sample = () => {
			xs.add(a.x);
			ys.add(a.y);
			poses.add(a.texture.key);
		};
		a.scene.events.on("postupdate", sample);
		try {
			await new Promise((resolve) => setTimeout(resolve, 6900));
		} finally {
			a.scene.events.off("postupdate", sample);
		}
		return {
			minX: Math.min(...xs),
			maxX: Math.max(...xs),
			minY: Math.min(...ys),
			poses: [...poses],
		};
	});
	expect(trace).toMatchObject({ minX: x - 5, maxX: x, minY: y - 2 });
	expect(trace.poses.sort()).toEqual([hop, settled]);
	await page.emulateMedia({ reducedMotion: "reduce" });
	await expect.poll(() => read(page)).toEqual(rest);
	await page
		.locator("canvas")
		.first()
		.screenshot({ path: info.outputPath("ironpurl-weta.png") });
	await button(page, "Pause").click();
	await button(page, "Save progress").click();
	await expect(
		page.getByText("Progress saved.", { exact: true }),
	).toBeVisible();
	const save = await page.evaluate(() =>
		localStorage.getItem("emberwood-torch:run:v1"),
	);
	expect(save).not.toMatch(/ironpurl|weta/i);
});

for (const [elapsed, weather, drawn] of [
	[40, "clear", false],
	[325, "light_snow", true],
	[325, "blizzard", false],
] as const) {
	test(`The stone weta visibility at ${elapsed}s in ${weather}`, async ({
		page,
	}) => {
		await visit(page, elapsed, weather);
		await expect
			.poll(() => read(page))
			.toMatchObject({ x, y, drawn, interactive: false });
	});
}
