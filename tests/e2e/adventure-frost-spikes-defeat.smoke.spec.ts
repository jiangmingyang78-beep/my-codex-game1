import type { Page } from "@playwright/test";
import { restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

async function restoreOnBrookIce(page: Page) {
	await restore(page, {
		hero: { x: 1016, y: 1080, hp: 1, light: 100, invulnerableSec: 0 },
		elapsed: 24,
		weather: "clear",
		// Keep this disposable save focused on terrain rather than resident combat.
		defeatedResidents: [
			"brook_ash_wolf",
			"brook_shield_guard",
			"brook_woodcutter_a",
		],
	});
}

async function reachStage(page: Page, name: string) {
	const stage = page.locator("[data-hud-ink]").getByText(name, { exact: true });
	await expect
		.poll(
			async () => {
				if (await stage.isVisible()) return true;
				await page.keyboard.press("c");
				return stage.isVisible();
			},
			{ timeout: 7_000, intervals: [100] },
		)
		.toBe(true);
}

async function expectFrostSpikesDefeat(page: Page) {
	const results = page.getByRole("region", { name: "Run results" });
	await expect(results).toBeVisible({ timeout: 12_000 });
	await expect(
		results.getByText("Frost spikes took your last Health."),
	).toBeVisible();
	await expect(
		results.getByText(
			"Next run: Step off ice or water, or stand inside a Cinnabar Seal.",
		),
	).toBeVisible();
}

test("fatal frost spikes on Frozen Brook ice explain the cause and escape", async ({
	page,
}) => {
	await restoreOnBrookIce(page);
	await reachStage(page, "1 · Faded Verdant");
	await reachStage(page, "2 · Severed Azure");
	await expectFrostSpikesDefeat(page);
});

test("a Cinnabar Seal protects the same ice until toggled off", async ({
	page,
}) => {
	await restoreOnBrookIce(page);
	const seal = page
		.locator("[data-hud-ink]")
		.getByText("Cinnabar Seal", { exact: true });
	await reachStage(page, "1 · Faded Verdant");
	await page.keyboard.press("z");
	await expect(seal).toBeVisible();
	await reachStage(page, "2 · Severed Azure");
	// Require more than two spike intervals on the simulation's storm clock.
	const clock = page.locator("[data-hud-clock]").getByText(/Storm \d+:\d{2}/);
	const remaining = async () => {
		const time = (await clock.innerText()).match(/Storm (\d+):(\d{2})/);
		if (!time) throw new Error("Missing Adventure storm clock");
		return Number(time[1]) * 60 + Number(time[2]);
	};
	const start = await remaining();
	await expect
		.poll(remaining, { timeout: 12_000 })
		.toBeLessThanOrEqual(start - 4);
	await expect(page.getByRole("region", { name: "Run results" })).toBeHidden();
	await page.keyboard.press("z");
	await expect(seal).toBeHidden();
	await expectFrostSpikesDefeat(page);
});
