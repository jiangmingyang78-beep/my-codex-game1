import { expect, test } from "./browser-fixture";

test("four archived instruments render distinct pixel silhouettes over the real map", async ({
	page,
}, info) => {
	await page.addInitScript(() => {
		const points: number[][] = [];
		Reflect.set(window, "testStarlightRing", points);
		const fillRect = CanvasRenderingContext2D.prototype.fillRect;
		CanvasRenderingContext2D.prototype.fillRect = function (x, y, w, h) {
			if (this.canvas.id === "game" && this.fillStyle === "#8ddac9" && w === 1 && h === 2 && x >= 211 && x <= 221 && y >= 239 && y <= 249) {
				points.push([x, y]);
				if (points.length > 20) points.shift();
			}
			return fillRect.call(this, x, y, w, h);
		};
	});
	await page.goto("/survival.html?omenDebug=1");
	await page.locator("#openWorld").click();
	await page.locator("#seedInput").fill("52");
	await page.locator("#createWorld").click();
	await page.waitForFunction(
		() => window.emberwoodSurvey?.snapshot().journal?.sites?.length,
	);
	await page.locator("#saveFarm").click();
	await page.goto("/env.json");
	await page.evaluate(() => {
		const key = "emberwood-survival-1:g6-52";
		const save = JSON.parse(localStorage.getItem(key)!);
		const keys = ["LeyLine", "CloudQi", "Celestial", "Starlight"];
		save.survival.omens.facilities = Object.fromEntries(
			keys.map((id, i) => [id, { x: 7 + i * 2, y: 15, level: 3 }]),
		);
		Object.assign(save.hero, { x: 10 * 16 + 8, y: 16 * 16 + 8 });
		localStorage.setItem(key, JSON.stringify(save));
	});
	await page.goto("/survival.html?omenDebug=1", { waitUntil: "domcontentloaded" });
	await page.waitForFunction(
		() => window.emberwoodSurvey?.snapshot().journal?.sites?.length,
	);
	await page.waitForFunction(() => {
		const camera = window.emberwoodSurvey.snapshot().camera;
		const x = 7 * 16 + 8 - camera.x,
			y = 15 * 16 + 8 - camera.y;
		const d = document
			.querySelector<HTMLCanvasElement>("#game")!
			.getContext("2d")!
			.getImageData(x - 5, y + 2, 1, 1).data;
		return d[0] === 224 && d[1] === 174 && d[2] === 99;
	});
	const silhouettes = await page.evaluate(() => {
		const c = window.emberwoodSurvey.snapshot().camera,
			ctx = document
				.querySelector<HTMLCanvasElement>("#game")!
				.getContext("2d")!;
		return [7, 9, 11, 13].map((tx) => {
			const d = ctx.getImageData(tx * 16 - c.x, 15 * 16 - 4 - c.y, 16, 20).data;
			const mask = [];
			for (let i = 0; i < d.length; i += 4)
				mask.push(
					d[i] === 224 && d[i + 1] === 174
						? "B"
						: d[i] === 141 && d[i + 1] === 218
							? "R"
							: ".",
				);
			return mask.join("");
		});
	});
	expect(silhouettes.every((mask) => mask.includes("B"))).toBe(true);
	expect(new Set(silhouettes).size).toBe(4);
	const expectedRing = Array.from({ length: 20 }, (_, i) => [
		Math.round(216 + 5 * Math.cos((i * Math.PI) / 10)),
		Math.round(244 + 5 * Math.sin((i * Math.PI) / 10)),
	]);
	await expect.poll(() => page.evaluate(() => Reflect.get(window, "testStarlightRing"))).toEqual(expectedRing);
	await page
		.locator("#game")
		.screenshot({ path: info.outputPath("instruments.png") });
});
