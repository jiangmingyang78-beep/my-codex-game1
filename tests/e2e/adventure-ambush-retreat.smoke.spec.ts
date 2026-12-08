import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("Leaving a live Adventure ambush explains why no cache was awarded", async ({
	page,
}) => {
	await restore(
		page,
		{
			camp: 3,
			elapsed: 1225,
			weather: "clear",
			hero: { x: 2056, y: 408, light: 100, invulnerableSec: 30 },
		},
		false,
	);
	await page.evaluate(() => {
		const phaser = Reflect.get(window, "Phaser");
		const text = phaser.GameObjects.Text.prototype;
		const lines: string[] = [];
		Reflect.set(window, "testAmbushNotices", lines);
		const setText = text.setText;
		text.setText = function (...args: unknown[]) {
			if (typeof args[0] === "string" && /ambush|shadows lost/i.test(args[0]))
				lines.push(args[0].replace(/\s+/g, " "));
			return setText.apply(this, args);
		};
		const proto = phaser.Scenes.Systems.prototype;
		const step = proto.step;
		proto.step = function (...args: unknown[]) {
			if (this.scene.session?.state && !this.scene.session.eternal)
				Reflect.set(window, "testAmbushScene", this.scene);
			return step.apply(this, args);
		};
	});
	await button(page, "Continue Game").click();
	await expect(page.locator("[data-hud-clock]")).toContainText(
		"Shadowed Frost Bog",
	);
	await expect
		.poll(() =>
			page.evaluate(() => Boolean(Reflect.get(window, "testAmbushScene"))),
		)
		.toBe(true);
	const observed = await page.evaluate(() => {
		const scene = Reflect.get(window, "testAmbushScene");
		const { session } = scene;
		const state = session.state;
		const input = {
			moveX: 0,
			moveY: 0,
			attackPressed: false,
			interactPressed: false,
			dashPressed: false,
			pausePressed: false,
			itemId: null,
		};
		state.tension = { phase: "build", timerSec: 0, value: 1, peakIds: [] };
		let spawned = 0;
		for (let i = 0; i < 25; i++) {
			const step = session.advance(0.05, input);
			if (state.tension.phase !== "peak") continue;
			spawned = state.tension.peakIds.length;
			scene.present(step);
			break;
		}
		if (!spawned)
			throw new Error("The actual tension director did not spawn an ambush");
		// Place the disposable hero back at the distant camp, then let the real simulation observe the retreat.
		Object.assign(state.hero, { x: 264, y: 408 });
		const step = session.advance(0.05, input);
		scene.present(step);
		return {
			spawned,
			phase: state.tension.phase,
			reward: step.events.some(
				(e: { type: string }) => e.type === "tension.reward",
			),
		};
	});
	expect(observed.spawned).toBeGreaterThan(0);
	expect(observed.phase).toBe("relief");
	expect(observed.reward).toBe(false);
	await expect
		.poll(() => page.evaluate(() => Reflect.get(window, "testAmbushNotices")))
		.toContain("Ambush ended. No cache earned.");
});
