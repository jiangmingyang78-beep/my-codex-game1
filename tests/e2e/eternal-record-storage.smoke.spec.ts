import { adventure, button } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

const key = "emberwood-torch:meta:v1";
const warning = "New record not saved. Check browser storage.";

for (const { name, bestSec, blocked } of [
	{ name: "rejected record", bestSec: 0, blocked: true },
	{ name: "saved record", bestSec: 0, blocked: false },
	{ name: "no new record", bestSec: 100, blocked: true },
]) {
	test(`Eternal results reflect ${name} without changing the score`, async ({
		page,
	}) => {
		await page.goto("/");
		const old = JSON.stringify({
			schemaVersion: 1,
			eternalBestSec: bestSec,
			eternalBestKills: 6,
		});
		await page.evaluate(
			([id, value]) => localStorage.setItem(id, value),
			[key, old],
		);
		await adventure(page).click();
		await expect
			.poll(() => page.evaluate(() => Boolean(Reflect.get(window, "Phaser"))))
			.toBe(true);
		await page.evaluate(() => {
			const prototype = Reflect.get(window, "Phaser").Scenes.Systems.prototype;
			const step = prototype.step;
			prototype.step = function (...args: unknown[]) {
				if (this.scene.session?.eternal) {
					Reflect.set(window, "eternalStorageTestScene", this.scene);
				}
				return step.apply(this, args);
			};
		});
		await page.locator('[data-ocid="title.eternal_button"]').click();
		await button(page, "Start fighting").click();
		await expect(page.locator("[data-hud-clock]")).toContainText(
			/Survived 00:0[1-9]/,
		);
		await page.evaluate(
			({ id, blocked }) => {
				if (blocked) {
					const setItem = Storage.prototype.setItem;
					Storage.prototype.setItem = function (slot, value) {
						if (slot === id)
							throw new DOMException("Full", "QuotaExceededError");
						setItem.call(this, slot, value);
					};
				}
				Reflect.get(window, "eternalStorageTestScene").session.state.hero.hp =
					0;
			},
			{ id: key, blocked },
		);
		const result = page.getByRole("region", { name: "Run results" });
		await expect(result).toBeFocused();
		const read = () => page.evaluate((id) => localStorage.getItem(id), key);
		if (blocked) expect(await read()).toBe(old);
		else {
			const saved = JSON.parse((await read())!);
			expect(saved.eternalBestSec).toBeGreaterThanOrEqual(1);
			expect(saved.eternalBestKills).toBe(6);
		}
		const text = result.getByText(warning, { exact: true });
		if (blocked && bestSec === 0)
			await expect(text).toBeVisible({ timeout: 4000 });
		else await expect(text).toHaveCount(0);
		await expect(
			result.getByText("Time survived", { exact: true }),
		).toBeVisible();
		await expect(result.getByText("Most kills", { exact: true })).toBeVisible();
		await page.reload();
		if (blocked) expect(await read()).toBe(old);
		else
			expect(JSON.parse((await read())!).eternalBestSec).toBeGreaterThanOrEqual(
				1,
			);
	});
}
