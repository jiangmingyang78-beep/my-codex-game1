import { launchAdventure } from "./launch";
import type { Page } from "@playwright/test";
import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

const alert = "adventure-pinecache-nutcracker";
const cache = `${alert}-cache`;
const sprite = {
	name: "Pinecache Nutcracker",
	x: 792,
	y: 1144,
	width: 14,
	height: 9,
	interactive: false,
};

async function enter(page: Page, weather: string, elapsed = 24) {
	await restore(
		page,
		{ hero: { x: 792, y: 1112, invulnerableSec: 30 }, elapsed, weather },
		false,
	);
	await page.evaluate((key) => {
		const factory = Reflect.get(window, "Phaser").GameObjects.GameObjectFactory
			.prototype;
		const create = factory.image;
		const birds: ReturnType<typeof create>[] = [];
		Reflect.set(window, "pinecacheBirds", birds);
		factory.image = function (...args: unknown[]) {
			const image = create.apply(this, args);
			if (args[2] === key) birds.push(image);
			return image;
		};
	}, alert);
	await button(page, "Continue Game").click();
}

function view(page: Page) {
	return page.evaluate(() =>
		(Reflect.get(window, "pinecacheBirds") ?? [])
			.filter((bird) => bird.scene)
			.map((bird) => {
				const camera = bird.scene.cameras.main;
				return {
					name: bird.name,
					x: bird.x,
					y: bird.y,
					width: bird.width,
					height: bird.height,
					texture: bird.texture.key,
					visible:
						camera.worldView.contains(bird.x, bird.y) &&
						bird.willRender(camera),
					interactive: Boolean(bird.input || bird.body),
				};
			}),
	);
}

test("a live nutcracker tucks a seed beside the Frozen Brook trail", async ({
	page,
}, info) => {
	await enter(page, "clear");
	await expect
		.poll(() => view(page))
		.toMatchObject([{ ...sprite, visible: true }]);
	await expect
		.poll(() => view(page), { timeout: 16_000, intervals: [70] })
		.toMatchObject([{ texture: cache, visible: true }]);
	await page.screenshot({
		path: info.outputPath("pinecache-nutcracker-cache.png"),
	});
	await expect
		.poll(() => view(page), { timeout: 12_000, intervals: [100] })
		.toMatchObject([{ texture: alert, visible: true }]);

	await page.emulateMedia({ reducedMotion: "reduce" });
	const keys = await page.evaluate(() => {
		const [bird] = Reflect.get(window, "pinecacheBirds");
		const changed = new Set([bird.texture.key]);
		const setTexture = bird.setTexture;
		bird.setTexture = function (key: string) {
			changed.add(key);
			return setTexture.call(this, key);
		};
		return new Promise<string[]>((resolve) =>
			setTimeout(() => resolve([...changed]), 7000),
		);
	});
	expect(keys).toEqual([alert]);
	const read = () =>
		page.evaluate(() => localStorage.getItem("emberwood-torch:run:v1"));
	const before = await read();
	await button(page, "Pause").click();
	await button(page, "Save progress").click();
	await expect.poll(read).not.toBe(before);
	const raw = await read();
	expect(raw).not.toMatch(/nutcracker|pinecache/i);
	expect(JSON.parse(raw ?? "{}").state.inventory).toEqual(
		JSON.parse(before ?? "{}").state.inventory,
	);
	await button(page, "Return to title").click();
	await expect.poll(() => view(page)).toEqual([]);
	await launchAdventure(page);
	await button(page, "Continue Game").click();
	await expect
		.poll(() => view(page))
		.toMatchObject([{ ...sprite, texture: alert, visible: true }]);
});

for (const [weather, elapsed] of [
	["light_snow", 24],
	["blizzard", 24],
	["clear", 311],
] as const) {
	test(`the nutcracker follows its daylight habitat: ${weather}, ${elapsed}s`, async ({
		page,
	}) => {
		await enter(page, weather, elapsed);
		await expect
			.poll(() => view(page))
			.toMatchObject([
				{
					...sprite,
					visible: weather === "light_snow",
				},
			]);
	});
}

test("stable nutcracker visibility does not rewrite Phaser render flags", async ({
	page,
}) => {
	await enter(page, "clear");
	await expect.poll(() => view(page)).toMatchObject([{ visible: true }]);

	const readout = await page.evaluate(() => {
		const [bird] = Reflect.get(window, "pinecacheBirds");
		const events = bird.scene.sys.events;
		const setVisible = bird.setVisible;
		const before = bird.renderFlags;
		let writes = 0;
		let frames = 0;
		bird.setVisible = function (visible: boolean) {
			writes++;
			return setVisible.call(this, visible);
		};
		return new Promise((resolve) => {
			const afterUpdate = () => {
				if (++frames !== 24) return;
				events.off("postupdate", afterUpdate);
				bird.setVisible = setVisible;
				resolve({
					writes,
					visible: bird.visible,
					sameFlags: before === bird.renderFlags,
				});
			};
			events.on("postupdate", afterUpdate);
		});
	});
	expect(readout).toEqual({ writes: 0, visible: true, sameFlags: true });
});
