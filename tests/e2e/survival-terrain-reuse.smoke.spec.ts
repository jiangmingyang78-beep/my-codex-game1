import { expect, test } from "./browser-fixture";

test("Reuses the terrain overlap while walking across the seed 42 chunk seam", async ({
	page,
}) => {
	await page.addInitScript(() => {
		const terrain = { base: 0, copies: 0 };
		Object.defineProperty(window, "terrainProbe", { value: terrain });
		const drawImage = CanvasRenderingContext2D.prototype.drawImage;
		CanvasRenderingContext2D.prototype.drawImage = new Proxy(drawImage, {
			apply(target, context: CanvasRenderingContext2D, args: unknown[]) {
				const { canvas } = context;
				if (
					!canvas.isConnected &&
					canvas.width === 432 &&
					canvas.height === 272
				) {
					if (args.length === 3) terrain.base += 1;
					if (args.length === 9) terrain.copies += 1;
				}
				return Reflect.apply(target, context, args);
			},
		});
	});
	const read = (reset = false) =>
		page.evaluate((reset) => {
			const terrain = (
				window as Window & {
					terrainProbe: { base: number; copies: number };
				}
			).terrainProbe;
			const sample = { ...terrain };
			if (reset) {
				terrain.base = 0;
				terrain.copies = 0;
			}
			return sample;
		}, reset);
	await page.goto("/");
	await page.locator('[data-ocid="title.survival_button"]').click();
	await page.locator("#openWorld").click();
	await page.locator("#seedInput").fill("42");
	await page.locator("#createWorld").click();
	await expect(page.locator("#worldSeed")).toContainText("42");
	const coordinates = page.locator("#mapCoordinates");
	await expect(coordinates).toHaveText("5, 16");
	await expect.poll(async () => (await read()).base).toBeGreaterThan(0);
	await read(true);
	await page.keyboard.down("d");
	try {
		await expect
			.poll(async () => Number((await coordinates.innerText()).split(",")[0]), {
				timeout: 12_000,
			})
			.toBeGreaterThanOrEqual(22);
	} finally {
		await page.keyboard.up("d");
	}
	const terrain = await read();
	expect(terrain.copies).toBeGreaterThan(7);
	expect(terrain.base).toBeGreaterThan(0);
	expect(terrain.base).toBeLessThan(2_000);
	await page.locator("#saveFarm").click();
	await expect(page.locator("#message")).toContainText("saved");
});
