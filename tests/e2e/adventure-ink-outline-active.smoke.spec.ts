import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("Active ink outlines stay aligned without repeating frame or depth writes", async ({
	page,
}) => {
	await restore(
		page,
		{
			elapsed: 33,
			weather: "clear",
			hero: { x: 440, y: 408, light: 100, hp: 6, invulnerableSec: 30 },
		},
		false,
	);
	await page.evaluate(() => {
		const factory = Reflect.get(window, "Phaser").GameObjects.GameObjectFactory
			.prototype;
		const image = factory.image;
		const probe = {
			sample: false,
			frames: 0,
			repeatFrame: 0,
			repeatDepth: 0,
			aligned: true,
			depths: 0,
		};
		Reflect.set(window, "activeOutlineProbe", probe);
		factory.image = function (...args: unknown[]) {
			const actor = image.apply(this, args);
			if (args[2] !== "shadow") return actor;
			const scene = actor.scene;
			const attach = () => {
				const entity = scene.view?.entities;
				if (!entity || entity.heroShadow !== actor) return;
				scene.events.off("postupdate", attach);
				const art = entity.heroArt;
				const sync = art.syncInkSovereignty;
				let armed = false;
				const seenDepths = new Set<number>();
				art.syncInkSovereignty = function (stage: number, ...args: unknown[]) {
					sync.apply(this, [stage, ...args]);
					if (stage < 3 || !this.outline.length) return;
					const hero = this.hero;
					if (!armed) {
						armed = true;
						for (const img of this.outline) {
							const setFrame = img.setFrame;
							const setDepth = img.setDepth;
							img.setFrame = function (frame: string, ...rest: unknown[]) {
								if (
									probe.sample &&
									probe.frames < 24 &&
									img.frame.name === frame
								)
									probe.repeatFrame++;
								return setFrame.call(this, frame, ...rest);
							};
							img.setDepth = function (depth: number) {
								if (probe.sample && probe.frames < 24 && img.depth === depth)
									probe.repeatDepth++;
								return setDepth.call(this, depth);
							};
						}
					} else if (probe.sample) {
						if (probe.frames < 24) probe.frames++;
						const depth = hero.depth - 0.001;
						seenDepths.add(depth);
						probe.depths = seenDepths.size;
						probe.aligned &&= this.outline.every(
							(img: typeof actor) =>
								img.visible &&
								img.frame.name === hero.frame.name &&
								img.depth === depth &&
								img.flipX === hero.flipX,
						);
					}
				};
			};
			scene.events.on("postupdate", attach);
			return actor;
		};
	});
	await button(page, "Continue Game").click();
	const hud = page.locator("[data-hud-ink]");
	for (const label of [
		"1 · Faded Verdant",
		"2 · Severed Azure",
		"3 · Snuffed Crimson",
	]) {
		await expect
			.poll(
				async () => {
					if (await hud.getByText(label, { exact: true }).isVisible())
						return true;
					await page.keyboard.press("c");
					return hud.getByText(label, { exact: true }).isVisible();
				},
				{ timeout: 12000, intervals: [120] },
			)
			.toBe(true);
	}
	const read = () =>
		page.evaluate(() => Reflect.get(window, "activeOutlineProbe"));
	await page.evaluate(() => {
		Reflect.get(window, "activeOutlineProbe").sample = true;
	});
	const pristine = process.env.EMBERWOOD_PRISTINE_ACTIVE_OUTLINE === "1";
	await expect.poll(read).toMatchObject({
		frames: 24,
		...(pristine ? {} : { repeatFrame: 0 }),
		repeatDepth: pristine ? 96 : 0,
		aligned: true,
	});
	if (pristine) {
		const counts = await read();
		expect(counts.repeatFrame).toBeGreaterThan(0);
		console.log("Outline baseline:", JSON.stringify(counts));
	}
	await page.keyboard.down("s");
	try {
		await expect.poll(async () => (await read()).depths).toBeGreaterThan(1);
	} finally {
		await page.keyboard.up("s");
	}
	expect((await read()).aligned).toBe(true);
});
