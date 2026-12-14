import type { Page } from "@playwright/test";
import { restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";
import { holdKey } from "./hold-key";

async function reachCrimson(page: Page) {
	await restore(page, {
		hero: { hp: 1, light: 100, invulnerableSec: 0 },
		elapsed: 24,
		weather: "clear",
	});
	const hud = page.locator("[data-hud-ink]");
	for (const [stage, name] of [
		[1, "Faded Verdant"],
		[2, "Severed Azure"],
		[3, "Snuffed Crimson"],
	] as const) {
		const text = hud.getByText(`${stage} · ${name}`, { exact: true });
		await expect(hud).toHaveAttribute("data-ink-shift-ready", "true");
		await holdKey(page, "KeyC", () => expect(text).toBeVisible());
	}
}

test("ink drain names the cause and explains the Cinnabar Seal", async ({
	page,
}) => {
	await reachCrimson(page);
	const results = page.getByRole("region", { name: "Run results" });
	await expect(results).toBeVisible({ timeout: 20_000 });
	await expect(
		results.getByText("The ink shift drained your last Health."),
	).toBeVisible();
	await expect(
		results.getByText(
			"Next run: Stand inside a Cinnabar Seal to slow the drain.",
		),
	).toBeVisible();
});

test("fatal color restoration is distinguished from ongoing ink drain", async ({
	page,
}) => {
	await reachCrimson(page);
	const results = page.getByRole("region", { name: "Run results" });
	await holdKey(page, "KeyV", () => expect(results).toBeVisible());
	await expect(
		results.getByText("Restoring color triggered a fatal ink backlash."),
	).toBeVisible();
	await expect(
		results.getByText(
			"Next run: Leave higher ink stages while you still have Health to spare.",
		),
	).toBeVisible();
});
