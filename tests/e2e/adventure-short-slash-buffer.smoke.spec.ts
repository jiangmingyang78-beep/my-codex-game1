import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("A sprite-only slash leaves its unused graphics empty and an ink arc still clears", async ({
	page,
}) => {
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await restore(page, { elapsed: 31, weather: "clear" }, false);
	await page.evaluate(() => {
		const system = Reflect.get(window, "Phaser").Scenes.Systems.prototype;
		const original = system.step;
		system.step = function (...args: unknown[]) {
			const result = original.apply(this, args);
			const slashes = this.scene.view?.combatMotion?.slashes;
			if (slashes?.sprite) Reflect.set(window, "slashProbeView", slashes);
			return result;
		};
	});
	await button(page, "Continue Game").click();
	await expect
		.poll(() =>
			page.evaluate(() => Boolean(Reflect.get(window, "slashProbeView"))),
		)
		.toBe(true);
	const result = await page.evaluate(() => {
		const slashes = Reflect.get(window, "slashProbeView");
		const g = slashes.graphics;
		const original = g.clear;
		original.call(g);
		const texture = g.scene.children
			.getAll()
			.find(
				(item: Phaser.GameObjects.Image) =>
					item.texture?.key === "adventure-short-cut",
			);
		let clears = 0;
		g.clear = function () {
			clears++;
			return original.call(this);
		};
		const draw = (progress: number, ink: boolean) =>
			slashes.draw(440, 408, 0, 22, 1.1, progress, true, false, ink, 0, 0);
		const frames = [];
		for (let index = 0; index < 24; index++) {
			draw(index / 24, false);
			frames.push(texture.visible ? texture.frame.name : -1);
		}
		const normalClears = clears;
		const normalCommands = g.commandBuffer.length;
		draw(0.4, true);
		const inkCommands = [...g.commandBuffer];
		const spriteHiddenDuringInk = !texture.visible;
		const beforeCleanup = clears;
		draw(1, true);
		const cleanup = clears - beforeCleanup;
		const remainingCommands = g.commandBuffer.length;
		g.clear = original;
		return {
			normalClears,
			frames,
			normalCommands,
			inkCommands,
			spriteHiddenDuringInk,
			cleanup,
			remainingCommands,
		};
	});
	const baseline = process.env.EMBERWOOD_PRISTINE_SLASH_BUFFER === "1";
	expect(result.normalClears).toBe(baseline ? 24 : 0);
	expect(result.frames).toEqual(
		Array.from({ length: 24 }, (_, i) => Math.floor((i * 5) / 24)),
	);
	expect(result.normalCommands).toBe(0);
	expect(result.inkCommands.length).toBeGreaterThan(0);
	expect(result.spriteHiddenDuringInk).toBe(true);
	expect(result.cleanup).toBe(1);
	expect(result.remainingCommands).toBe(0);
	console.log("Slash trace", JSON.stringify(result.inkCommands));
});
