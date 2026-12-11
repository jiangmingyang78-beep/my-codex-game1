import { expect, test } from "./browser-fixture";

test("Reedglass Damselfly appears when a real north-bank nursery is woven", async ({
	page,
}, info) => {
	await page.emulateMedia({ reducedMotion: "reduce" });
	await page.goto("/forest-edge.html");
	await page
		.getByRole("heading", { name: "Forest Edge", exact: true })
		.waitFor();
	await page.keyboard.press("ArrowLeft");
	await expect(page.getByText("Progress saved on this device.")).toBeVisible();
	const slot = "emberwood:forest-edge:v1";
	await page.evaluate((key) => {
		const file = JSON.parse(localStorage.getItem(key)!);
		Object.assign(file, {
			player: { x: 34, y: 5 },
			day: 3,
			minute: 480,
			night: null,
			wood: 4,
		});
		Object.assign(file.water.nest, { voyage: null, flight: null });
		localStorage.setItem(key, JSON.stringify(file));
	}, slot);
	await page.reload();
	const nursery = page.getByRole("button", { name: /Weave a reed nursery/ });
	await expect(nursery).toBeVisible();
	const canvas = page.locator(".forest-map canvas");
	const pixel = () =>
		canvas.evaluate((element: HTMLCanvasElement) => {
			const ctx = element.getContext("2d")!;
			const { data } = ctx.getImageData(512, 65, 32, 22);
			const pixels = [];
			for (let i = 0; i < data.length; i += 4)
				if (
					data[i] === 174 &&
					data[i + 1] === 219 &&
					data[i + 2] === 213 &&
					data[i + 3] === 255
				)
					pixels.push(i / 4);
			return pixels;
		});
	expect(await pixel()).toEqual([]);
	await nursery.click();
	await expect(page.locator(".forest-log")).toContainText(
		"You wove a reed nursery",
	);
	await expect.poll(() => pixel()).toHaveLength(1);
	const rest = await pixel();
	await page.reload();
	await expect.poll(() => pixel()).toEqual(rest);
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await expect.poll(() => pixel(), { timeout: 7000 }).not.toEqual(rest);
	await page.emulateMedia({ reducedMotion: "reduce" });
	await expect.poll(() => pixel()).toEqual(rest);
	await canvas.screenshot({ path: info.outputPath("reedglass.png") });
	const saved = await page.evaluate((key) => localStorage.getItem(key), slot);
	expect(saved).not.toMatch(/reedglass|damselfly/i);
	expect(JSON.parse(saved!).wood).toBe(2);
});
