import { expect, test } from "./browser-fixture";

test("Research keeps keyboard focus on the completed technology without spending twice", async ({
	page,
}) => {
	const survival = page.locator('[data-ocid="title.survival_button"]');
	const slot = "emberwood-survival-1:g6-52";
	await page.goto("/");
	await survival.click();
	await page.locator("#openWorld").click();
	await page.locator("#seedInput").fill("52");
	await page.locator("#survivalPreset").selectOption("standard");
	await page.locator("#createWorld").click();
	await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
	await page.locator("#saveFarm").click();
	await page.goto("/");
	await page.evaluate((slot) => {
		const saved = JSON.parse(localStorage.getItem(slot)!);
		const { x, y } = saved.hero;
		const tile = `${Math.floor(x / 16) + 1},${Math.floor(y / 16)}`;
		saved.survival.builds[tile] = "jianzhu-0008";
		saved.survival.stock["cailiao-0001"] = 3;
		saved.survival.stock["cailiao-0002"] = 1;
		localStorage.setItem(slot, JSON.stringify(saved));
	}, slot);
	await survival.click();
	const open = page.locator("#openTech");
	await open.click();

	const workshop = page
		.locator(".tech-node")
		.filter({
			has: page.getByRole("heading", { name: "Woodworking", exact: true }),
		});
	const research = workshop.getByRole("button", {
		name: "Research",
		exact: true,
	});
	const following = page.locator('button[data-research="herbalism"]');
	await expect(following).toHaveText("Research required: Woodworking");
	await research.focus();
	await page.keyboard.press("Enter");

	await expect(workshop).toHaveAttribute("data-learned", "true");
	await expect(workshop).toBeFocused({ timeout: 3000 });
	await expect(workshop.getByRole("button")).toBeDisabled();
	await expect(page.locator("#techStatus")).toContainText(
		"Researched Woodworking.",
	);
	await expect(following).not.toHaveText("Research required: Woodworking");
	await page.keyboard.press("Escape");
	await expect(open).toBeFocused();
	await page.reload();
	await open.click();
	await expect(workshop).toHaveAttribute("data-learned", "true");
	expect(
		await page.evaluate((slot) => {
			const { survival } = JSON.parse(localStorage.getItem(slot)!);
			return [
				survival.stock["cailiao-0001"] ?? 0,
				survival.stock["cailiao-0002"] ?? 0,
			];
		}, slot),
	).toEqual([1, 0]);
});
