import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

for (const [elapsed, active] of [
	[14.25, false],
	[21.25, true],
] as const) {
	test(`Ice Gorge journal displays the gust timer from ${elapsed}s`, async ({
		page,
	}) => {
		await restore(page, {
			hero: { x: 2664, y: 376, invulnerableSec: 15 },
			elapsed,
			weather: "clear",
		});
		await button(page, "Pause").click();
		await button(page, "Save progress").click();
		const phase = await page.evaluate(() => {
			const save = JSON.parse(localStorage.getItem("emberwood-torch:run:v1")!);
			return save.state.elapsedSec % 25;
		});
		expect(phase >= 21).toBe(active);
		const remaining = Math.ceil((active ? 25 : 21) - phase);
		const countdown = active
			? `Gust underway · ends in ${remaining} s.`
			: `Next gust in ${remaining} s.`;
		const pause = page.getByRole("region", { name: "Pause menu" });
		const current = pause.getByText("Current region", { exact: true });
		await current.click();
		const entry = current.locator("..");
		await expect(
			entry.getByRole("heading", { name: "Ice Gorge", exact: true }),
		).toBeVisible();
		const sentence = entry.getByText(countdown);
		await expect(sentence).toBeVisible();
		const frozen = await sentence.innerText();
		await page.waitForTimeout(1100);
		await expect(sentence).toHaveText(frozen);
		await expect(entry.getByText(/Stay inside a fire station/)).toBeVisible();
	});
}
