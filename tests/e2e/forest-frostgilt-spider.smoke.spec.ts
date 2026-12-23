import { expect, test } from "./browser-fixture";
import { expectForestStill } from "./forest-motion";

const slot = "emberwood:forest-edge:v1";

test("The original rock spider makes tiny daytime hops and stays still in reduced motion", async ({
	page,
}, info) => {
	await page.clock.install();
	await page.emulateMedia({ reducedMotion: "reduce" });
	await page.goto("/forest-edge.html");
	await expect(page.getByRole("region", { name: "Expedition map" })).toBeVisible();
	await page.keyboard.press("ArrowLeft");
	await expect(page.getByText("Progress saved on this device.")).toBeVisible();

	const noon = async (minute: number) => {
		await page.evaluate(
			({ slot, minute }) => {
				const raw = JSON.parse(localStorage.getItem(slot)!);
				raw.minute = minute;
				localStorage.setItem(slot, JSON.stringify(raw));
			},
			{ slot, minute },
		);
		await page.reload();
	};
	const map = page.locator(".forest-map canvas");
	const eyes = () =>
		map.evaluate((canvas: HTMLCanvasElement) => {
			const { data } = canvas.getContext("2d")!.getImageData(481, 178, 14, 2);
			return Array.from({ length: 28 }, (_, i) => i).filter(
				(i) =>
					data[i * 4] === 239 &&
					data[i * 4 + 1] === 202 &&
					data[i * 4 + 2] === 154,
			);
		});

	await expect.poll(eyes).toEqual([]);
	await noon(720);
	await expect.poll(eyes).toEqual([19, 21]);
	await map.screenshot({
		path: info.outputPath("frostgilt-jumping-spider.png"),
	});
	await expectForestStill(page, 550, async () => {
		expect(await eyes()).toEqual([19, 21]);
	});

	await page.emulateMedia({ reducedMotion: "no-preference" });
	await expect.poll(eyes, { timeout: 8000, intervals: [70] }).toEqual([6, 8]);
	await expect.poll(eyes, { timeout: 8000, intervals: [70] }).toEqual([22, 24]);
	await page.emulateMedia({ reducedMotion: "reduce" });
	await noon(900);
	expect(await eyes()).toEqual([]);
	const raw = await page.evaluate((key) => localStorage.getItem(key), slot);
	expect(raw).not.toMatch(/frostgilt|spider/i);
});
