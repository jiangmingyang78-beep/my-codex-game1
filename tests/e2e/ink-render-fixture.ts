import { launchAdventure } from "./launch";
import type { Page } from "@playwright/test";

export async function openRun(page: Page) {
	await page.addInitScript(() => {
		let seed = 1011;
		Math.random = () =>
			(seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
	});
	await page.goto("/");
	await launchAdventure(page);
	await page.locator('[data-ocid="title.new_game_button"]').click();
	await page.waitForFunction(
		() =>
			!!Reflect.get(
				window.__EMBERWOOD_TEST__?.getAdventureScene?.() ?? {},
				"view",
			),
	);
	await page.waitForFunction(() => {
		const renderer = window.__EMBERWOOD_TEST__?.getAdventureScene?.()?.game.renderer;
		return renderer && (!("gl" in renderer) || performance.getEntriesByName("adventure-shaders-ready").length > 0);
	});
	await page.evaluate(async () => {
		const path = "/src/features/ink/sim/inkPolarity.ts";
		const { getInkState } = await import(/* @vite-ignore */ path);
		const viewPath = "/src/features/ink/view/manifest.ts";
		const { inspectInkView } = await import(/* @vite-ignore */ viewPath);
		const scene = window.__EMBERWOOD_TEST__!.getAdventureScene!()!;
		const session = Reflect.get(scene, "session");
		session.setPaused(true);
		session.state.elapsedSec = 340;
		const view = Reflect.get(scene, "view");
		Object.assign(window, {
			inkFixture: getInkState(session.state),
			inkViewFixture: inspectInkView(Reflect.get(view.features, "context")),
		});
	});
}
