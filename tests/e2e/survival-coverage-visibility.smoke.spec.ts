import { expect, test } from "./browser-fixture";

test.use({ hasTouch: true, viewport: { width: 430, height: 850 } });

declare global {
	interface Window {
		coverageHiddenWrites: number;
	}
}

test("Coverage visibility writes only when the button changes", async ({
	page,
}) => {
	await page.addInitScript(() => {
		const hidden = Object.getOwnPropertyDescriptor(
			HTMLElement.prototype,
			"hidden",
		)!;
		window.coverageHiddenWrites = 0;
		Object.defineProperty(HTMLElement.prototype, "hidden", {
			...hidden,
			set(value) {
				if (this.id === "cycleCoverage") window.coverageHiddenWrites++;
				hidden.set?.call(this, value);
			},
		});
	});
	await page.goto("/survival.html");
	const toggle = page.locator("#cycleCoverage");
	await expect(toggle).toBeVisible();
	const steadyWrites = () =>
		page.evaluate(async () => {
			const before = window.coverageHiddenWrites;
			for (let i = 0; i < 24; i++) await new Promise(requestAnimationFrame);
			return window.coverageHiddenWrites - before;
		});
	expect(await steadyWrites()).toBe(0);
	await toggle.click();
	await expect(page.locator("#coverageStatus")).toHaveAttribute(
		"data-mode",
		"light",
	);
	await page.locator("#openTech").click();
	await expect(toggle).toHaveJSProperty("hidden", true);
	expect(await steadyWrites()).toBe(0);
	await page.locator("#closeTech").click();
	await expect(toggle).toBeVisible();
	await toggle.click();
	await expect(page.locator("#coverageStatus")).toHaveAttribute(
		"data-mode",
		"influence",
	);
	expect(await steadyWrites()).toBe(0);
});
