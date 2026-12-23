import { expect, test } from "./browser-fixture";
import { expectForestStill } from "./forest-motion";

const key = "emberwood:forest-edge:v1";

test("An original beetle explores a bare logging stump by day", async ({
	page,
}, info) => {
	await page.clock.install();
	await page.emulateMedia({ reducedMotion: "reduce" });
	await page.goto("/forest-edge.html");
	const canvas = page.locator(".forest-map canvas");
	await expect(canvas).toBeVisible();
	await page.keyboard.press("ArrowLeft");
	await expect(page.getByText("Progress saved on this device.")).toBeVisible();
	const patch = async (changes: {
		day?: number;
		minute: number;
		plant?: boolean;
	}) => {
		await page.evaluate(
			({ key, day, minute, plant }) => {
				const save = JSON.parse(localStorage.getItem(key)!);
				if (day) save.day = day;
				save.minute = minute;
				if (plant) save.saplings[0] = 1;
				localStorage.setItem(key, JSON.stringify(save));
			},
			{ key, ...changes },
		);
		await page.reload();
	};
	const highlights = () =>
		canvas.evaluate((node: HTMLCanvasElement) => {
			const { data } = node.getContext("2d")!.getImageData(224, 158, 12, 1);
			return Array.from({ length: 12 }, (_, x) => x).filter(
				(x) =>
					data[x * 4] === 229 &&
					data[x * 4 + 1] === 187 &&
					data[x * 4 + 2] === 136,
			);
		});
	await patch({ minute: 720 });
	expect(await highlights()).toEqual([]);

	await page.getByRole("button", { name: /Clear a forest window/ }).click();
	await expect(page.getByText(/Felled 10 trees/)).toBeVisible();
	expect(await highlights()).toEqual([]);
	await patch({ day: 2, minute: 720 });
	await expect.poll(highlights).toEqual([7]);
	await canvas.screenshot({ path: info.outputPath("cinderstripe-beetle.png") });
	await expectForestStill(page, 450, async () => {
		expect(await highlights()).toEqual([7]);
	});

	await page.emulateMedia({ reducedMotion: "no-preference" });
	await expect
		.poll(highlights, { timeout: 8000, intervals: [100] })
		.toEqual([9]);
	await page.emulateMedia({ reducedMotion: "reduce" });
	await patch({ minute: 960 });
	expect(await highlights()).toEqual([]);
	await patch({ minute: 720, plant: true });
	expect(await highlights()).toEqual([]);
	expect(
		await page.evaluate((key) => localStorage.getItem(key), key),
	).not.toMatch(/cinderstripe|beetle/i);
});
