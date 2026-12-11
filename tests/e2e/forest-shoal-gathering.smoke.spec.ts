import { expect, test } from "./browser-fixture";

const slot = "emberwood:forest-edge:v1";

test("A shoal inspection explains the remaining options and the daily limit", async ({
	page,
}) => {
	await page.goto("/forest-edge.html");
	await page
		.getByRole("heading", { name: "Forest Edge", exact: true })
		.waitFor();
	await page.keyboard.press("ArrowLeft");
	await expect(page.getByText("Progress saved on this device.")).toBeVisible();
	const saved = () =>
		page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), slot);
	const stage = async (stock: number, day = 3) => {
		await page.evaluate(
			({ key, stock, day }) => {
				const state = JSON.parse(localStorage.getItem(key)!);
				state.day = day;
				state.minute = 480;
				state.player = { x: day === 3 ? 34 : 32, y: 5 };
				state.night = null;
				state.water.notes = {};
				state.water.nest.flight = null;
				state.water.nest.voyage = null;
				state.water.habitat.flight = null;
				Object.assign(state.water.pools.north, {
					stock,
					used: 0,
					rested: 0,
					drift: 0,
				});
				localStorage.setItem(key, JSON.stringify(state));
			},
			{ key: slot, stock, day },
		);
		await page.reload();
	};

	const inspect = page.getByRole("button", {
		name: "Check the shoal waterline",
	});
	const gentle = page.getByRole("button", {
		name: "Gather snails gently · 2 food",
	});
	const rake = page.getByRole("button", { name: /Rake the shoal bare/ });
	await stage(0);
	await inspect.click();
	await expect(
		page.getByText(/Nothing to gather. Snails recover/),
	).toBeVisible();
	await expect(gentle).toHaveCount(0);
	await expect(rake).toHaveCount(0);

	await stage(1);
	await inspect.click();
	await expect(
		page.getByText(/Gentle gathering needs at least 2 snail stock/),
	).toBeVisible();
	await expect(gentle).toHaveCount(0);
	await expect(rake).toBeVisible();

	await stage(2);
	const before = await saved();
	await expect(gentle).toBeVisible();
	await gentle.click();
	await expect(page.getByText(/You took two portions/)).toBeVisible();
	const after = await saved();
	expect(after.food).toBe(before.food + 2);
	expect(after.water.pools.north).toMatchObject({ stock: 1, used: 3 });
	await page.reload();
	await inspect.click();
	await expect(page.getByText(/Already gathered today/)).toBeVisible();
	await expect(gentle).toHaveCount(0);
	await expect(rake).toHaveCount(0);
	expect((await saved()).water.notes["shoal-north"].label).not.toMatch(
		/Already gathered/,
	);

	await stage(4, 2);
	await inspect.click();
	await expect(
		page
			.locator(".forest-log")
			.filter({ hasText: /under water. They emerge on water days 3–4/ }),
	).toBeVisible();
	await expect(gentle).toHaveCount(0);
});
