import { expect, test } from "./browser-fixture";

const key = "emberwood:forest-edge:v1";

test("Forest Edge explains missing nursery wood without changing construction", async ({
	page,
}) => {
	await page.goto("/forest-edge.html");
	await expect(page.getByRole("region", { name: "Expedition map" })).toBeVisible();
	await page.keyboard.press("ArrowLeft");
	await expect(page.getByText("Progress saved on this device.")).toBeVisible();

	const seed = async (wood: number, day: number, x: number) => {
		await page.evaluate(
			({ key, wood, day, x }) => {
				const save = JSON.parse(localStorage.getItem(key)!);
				Object.assign(save, {
					wood,
					day,
					minute: 420,
					night: null,
					player: { x, y: 5 },
				});
				localStorage.setItem(key, JSON.stringify(save));
			},
			{ key, wood, day, x },
		);
		await page.reload();
	};
	const inspect = page.getByRole("button", {
		name: "Check the shoal waterline",
	});
	const log = page.locator(".forest-log");
	const build = page.getByRole("button", { name: /Weave a reed nursery/ });
	await seed(0, 1, 32);
	await inspect.click({ timeout: 7000 });
	await expect(log).toContainText(/The stones are under water/);
	await expect(log).not.toContainText(/more wood to weave/);

	await seed(0, 3, 34);
	await inspect.click({ timeout: 7000 });
	await expect(log).toContainText(/Need 2 more wood to weave a reed nursery/);
	await expect(build).toHaveCount(0);

	await seed(1, 3, 34);
	await inspect.click({ timeout: 7000 });
	await expect(log).toContainText(/Need 1 more wood to weave a reed nursery/);
	await expect(build).toHaveCount(0);

	await seed(2, 3, 34);
	await build.click({ timeout: 7000 });
	await expect(log).toContainText(/You wove a reed nursery/);
	await page.reload();
	await inspect.click({ timeout: 7000 });
	await expect(log).toContainText(/A reed nursery anchors the shallows/);
	await expect(log).not.toContainText(/more wood to weave/);
	await expect(build).toHaveCount(0);
	const state = await page.evaluate((key) => {
		const save = JSON.parse(localStorage.getItem(key)!);
		return { wood: save.wood, nursery: save.water.pools.north.nursery };
	}, key);
	expect(state).toEqual({ wood: 0, nursery: true });
});
