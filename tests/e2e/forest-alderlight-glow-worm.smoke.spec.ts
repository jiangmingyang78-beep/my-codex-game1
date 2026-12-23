import { expect, test } from "./browser-fixture";
import { expectForestStill } from "./forest-motion";

const slot = "emberwood:forest-edge:v1";

test("the Fern grove glow-worm is nocturnal and its glow stops animating in reduced motion", async ({
	page,
}, info) => {
	await page.clock.install();
	await page.emulateMedia({ reducedMotion: "reduce" });
	await page.goto("/forest-edge.html");
	const map = page.locator(".forest-map canvas");
	const tail = () =>
		map.evaluate((canvas: HTMLCanvasElement) =>
			Array.from(canvas.getContext("2d")!.getImageData(299, 157, 1, 1).data),
		);
	const daylight = await tail();
	await page.getByRole("button", { name: "Cabin", exact: true }).click();
	await page.getByRole("button", { name: "Wait at the cabin until dusk" }).click();
	await expect(page.getByText(/Day 1 · .* · Night/)).toBeVisible();
	const [still, bright] = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d")!;
    return ["#b1bc67", "#e0e58a"].map((color) => {
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, 1, 1);
      ctx.fillStyle = "rgba(19,32,48,.43)";
      ctx.fillRect(0, 0, 1, 1);
      return Array.from(ctx.getImageData(0, 0, 1, 1).data);
    });
  });
	await expect.poll(tail).toEqual(still);
	expect(daylight).not.toEqual(still);
	await map.screenshot({ path: info.outputPath("fern-grove-alderlight.png") });
	await expectForestStill(page, 500, async () => {
		expect(await tail()).toEqual(still);
	});

	await page.emulateMedia({ reducedMotion: "no-preference" });
	await expect.poll(tail, { timeout: 9000, intervals: [80] }).toEqual(bright);
	await expect(page.getByText("Progress saved on this device.")).toBeVisible();
	await page.goto("/env.json");
	await page.evaluate((key) => {
		const raw = localStorage.getItem(key)!;
		if (/alderlight|glow.worm/i.test(raw)) throw new Error("Ambient wildlife must not enter the save");
		const state = JSON.parse(raw);
		state.cuts[2] = state.day;
		localStorage.setItem(key, JSON.stringify(state));
	}, slot);
	await page.emulateMedia({ reducedMotion: "reduce" });
	await page.goto("/forest-edge.html");
	await expect(page.getByText(/Day 1 · .* · Night/)).toBeVisible();
	await expect.poll(tail).not.toEqual(still);
});
