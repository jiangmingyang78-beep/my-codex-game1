import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

for (const { width, height, coarse } of [
	{ width: 1024, height: 640, coarse: false },
	{ width: 390, height: 690, coarse: false },
	{ width: 390, height: 690, coarse: true },
]) {
	test.describe(`${width}px / ${coarse ? "coarse" : "mouse"}`, () => {
		test.use({ hasTouch: coarse });
		test("Adventure F1 leaves HUD controls reachable", async ({ page }) => {
			await page.setViewportSize({ width, height });
			await restore(page, {
				elapsed: 60,
				weather: "clear",
				hero: { x: 872, y: 360, light: 100, invulnerableSec: 20 },
				camp: 2,
				inventory: { relay_kit: 2 },
			});
			const prompt = page.getByRole("button", {
				name: /Light the fire station|Place 1 Relay Brazier/,
			});
			await expect(prompt).toBeVisible();
			const position = await prompt.evaluate((element) => {
				const hud = element.closest(".emberwood-ui");
				const canvas = document.querySelector("canvas");
				if (!hud || !canvas) throw new Error("Missing game viewport");
				const bounds = hud.getBoundingClientRect();
				const canvasBounds = canvas.getBoundingClientRect();
				const x = Number.parseFloat(
					element.style.getPropertyValue("--prompt-x"),
				);
				const y = Number.parseFloat(
					element.style.getPropertyValue("--prompt-y"),
				);
				return {
					x: bounds.left + x,
					y: bounds.top + y + (14 * canvasBounds.height) / canvas.height,
				};
			});
			const details = page.getByRole("complementary", {
				name: "World details",
			});
			const inspect = async () => {
				await page.mouse.move(position.x, position.y);
				await page.keyboard.press("F1");
				await expect(details.getByRole("heading")).toHaveText("Fire station");
			};
			await inspect();
			const pause = button(page, "Pause");
			const mute = page
				.locator("[data-hud-actions]")
				.getByRole("button", { name: /^(?:Mute|Unmute)$/ });
			const box = await details.boundingBox();
			const toolbar = await page.locator("[data-hud-actions]").boundingBox();
			if (!box || !toolbar) throw new Error("Missing F1 panel or toolbar");
			expect(box.y).toBeGreaterThanOrEqual(toolbar.y + toolbar.height);
			await expect(details).toBeInViewport();
			if (coarse) {
				expect(
					await page.evaluate(
						() => matchMedia("(any-pointer: coarse)").matches,
					),
				).toBe(true);
				const coverage = button(page, "Coverage");
				const chip = await coverage.boundingBox();
				if (!chip) throw new Error("Missing touch Coverage control");
				expect(box.y).toBeGreaterThanOrEqual(chip.y + chip.height);
				await coverage.click({ timeout: 3_000 });
				await expect(
					page.getByText("Light coverage · H", { exact: true }),
				).toBeVisible();
				await expect(details).toBeVisible();
			}

			const wasMuted = (await mute.getAttribute("aria-label")) === "Unmute";
			await mute.click({ timeout: 3_000 });
			await expect(mute).toHaveAccessibleName(wasMuted ? "Mute" : "Unmute");
			await expect(details).toBeVisible();
			await mute.click();
			await expect(mute).toHaveAccessibleName(wasMuted ? "Unmute" : "Mute");
			await pause.click({ timeout: 3_000 });
			await expect(button(page, "Resume")).toBeVisible();
			await expect(details).toBeHidden();
			await button(page, "Resume").click();
			await expect(prompt).toBeVisible();
			await inspect();
			await details
				.getByRole("button", { name: "Close world details" })
				.click();
			await expect(details).toBeHidden();
		});
	});
}
