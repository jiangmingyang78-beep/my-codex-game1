import { launchAdventure } from "./launch";
import { button } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";
import { advanceEternalScene, observeEternalScene } from "./eternal-scene-fixture";

for (const automatic of [false, true]) {
	test(`Eternal forecasts night and announces combat when ${automatic ? "preparation expires" : "the player starts fighting"}`, async ({
		page,
	}) => {
		test.setTimeout(60_000);
		if (automatic) await page.setViewportSize({ width: 390, height: 690 });
		await page.addInitScript(() => {
			const lines: string[] = [];
			Reflect.set(window, "eternalNightToastLines", lines);
			const draw = CanvasRenderingContext2D.prototype.fillText;
			CanvasRenderingContext2D.prototype.fillText = function (text, ...rest) {
				lines.push(text);
				draw.call(this, text, ...rest);
			};
		});

		await page.goto("/");
		await launchAdventure(page);
		if (automatic) await observeEternalScene(page);
		await page.locator('[data-ocid="title.eternal_button"]').click();

		const clock = page.locator("[data-hud-clock]");
		const prep = page.getByRole("region", { name: "Eternal Mode loadout" });
		const timing = /^Combat starts automatically in \d+s$/;
		const forecast = prep.getByText(timing);
		const start = button(page, "Start fighting");
		const notice = "Night has fallen. Survive the waves.";
		const drawnText = () =>
			page.evaluate(() =>
				(Reflect.get(window, "eternalNightToastLines") as string[]).join(" "),
			);

		await expect(prep).toHaveAccessibleDescription(timing);
		await forecast.scrollIntoViewIfNeeded();
		await expect(forecast).toBeInViewport();
		await expect(start).toBeVisible();
		expect(await drawnText()).not.toContain(notice);

		if (automatic) await advanceEternalScene(page, 21_000);
		else await start.click();
		await expect(start).toBeHidden({ timeout: 45_000 });
		await expect(forecast).toHaveCount(0);
		await expect(clock).toContainText(/Survived 00:\d{2}/);
		await expect(
			page.getByText(/^Next boss wave in \d{2}:\d{2}$/),
		).toBeVisible();
		await expect.poll(drawnText).toContain(notice);
	});
}
