import type { Page } from "@playwright/test";

export async function openRun(page: Page) {
	await page.addInitScript(() => {
		let seed = 1011;
		Math.random = () =>
			(seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
	});
	await page.goto("/");
	await page.locator('[data-ocid="title.adventure_button"]').click();
	await page.locator('[data-ocid="title.new_game_button"]').click();
	await page.waitForFunction(
		() =>
			!!Reflect.get(
				window.__EMBERWOOD_TEST__?.getAdventureScene?.() ?? {},
				"view",
			),
	);
	await page.evaluate(async () => {
		const path = "/src/systems/ink/inkPolarity.ts";
		const { getInkState } = await import(/* @vite-ignore */ path);
		const scene = window.__EMBERWOOD_TEST__!.getAdventureScene!()!;
		const session = Reflect.get(scene, "session");
		session.setPaused(true);
		session.state.elapsedSec = 340;
		Object.assign(window, { inkFixture: getInkState(session.state) });
	});
}
