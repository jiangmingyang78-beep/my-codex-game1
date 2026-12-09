import { expect, test } from "./browser-fixture";

test("F1 explains why wheat near a mature Fusang has a shorter harvest estimate", async ({
	page,
}, testInfo) => {
	await page.clock.install();
	await page.goto("/survival.html");
	await page.locator("#openWorld").click();
	await page.locator("#seedInput").fill("52");
	await page.locator("#createWorld").click();
	await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
	await page.locator("#saveFarm").click();
	await page.goto("/env.json");
	const slot = await page.evaluate(() => {
		const key = Object.keys(localStorage).find((k) =>
			/^emberwood-survival-1:g\d+-52$/.test(k),
		);
		if (!key) throw new Error("Missing seed 52 save");
		const save = JSON.parse(localStorage.getItem(key) ?? "null");
		save.survival.age = 20;
		save.survival.plants = [["fusang_sapling", 3, 15, 2]];
		const plot = { crop: "zuowu-0001", water: 30, growth: 0 };
		Object.assign(save.survival.plots, { "804": plot, "806": plot });
		localStorage.setItem(key, JSON.stringify(save));
		return key;
	});
	await page.goto("/survival.html");
	await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");

	const bounds = await page.locator("#game").boundingBox();
	if (!bounds) throw new Error("Missing Survival canvas");
	const read = () =>
		page.evaluate((key) => {
			const { age, plots } = JSON.parse(
				localStorage.getItem(key) ?? "null",
			).survival;
			return { age, near: plots["804"].growth, far: plots["806"].growth };
		}, slot);
	const details = page.getByRole("complementary", { name: "World details" });
	const remaining = details.locator("dd").first();
	const inspect = async (offset: number) => {
		await page.mouse.move(
			bounds.x + ((192 + offset) * bounds.width) / 384,
			bounds.y + bounds.height / 2,
		);
		await page.keyboard.press("F1");
		await expect(details).toContainText("Wheat Plant");
		const value = await remaining.textContent();
		expect(value).toMatch(/^~\d+ s at current rate$/);
		return Number(value?.match(/\d+/)?.[0]);
	};

	await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1_000));
	const near = await inspect(-16);
	await expect(details).toContainText(/Nearby tree warmth\s*×1\.25/);
	await page.keyboard.press("Escape");
	const far = await inspect(16);
	await expect(details).not.toContainText("Nearby tree warmth");
	expect(near).toBeLessThan(far);
	await page.keyboard.press("Escape");

	const checkpoint = () =>
		page
			.locator("#saveFarm")
			.evaluate((button) => (button as HTMLElement).click());
	await checkpoint();
	const before = await read();
	await page.clock.runFor(1_000);
	await checkpoint();
	const after = await read();
	const ordinary = after.far - before.far;
	expect(ordinary).toBeGreaterThan(0);
	expect((after.near - before.near) / ordinary).toBeCloseTo(1.25, 8);
	const ordinaryPerSecond = ordinary / (after.age - before.age);
	expect(near).toBe(Math.ceil((24 - before.near) / (ordinaryPerSecond * 1.25)));
	expect(far).toBe(Math.ceil((24 - before.far) / ordinaryPerSecond));
	await testInfo.attach("wheat growth comparison", {
		contentType: "application/json",
		body: JSON.stringify({ near, far, before, after }),
	});
});
