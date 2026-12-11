import { expect, test } from "./browser-fixture";

const slot = "emberwood:forest-edge:v1";

test("Carried cavern seeds keep a South Hollow waypoint until planting succeeds", async ({
	page,
}) => {
	await page.goto("/forest-edge.html");
	await page
		.getByRole("heading", { name: "Forest Edge", exact: true })
		.waitFor();
	await page.keyboard.press("ArrowLeft");
	await expect(page.getByText("Progress saved on this device.")).toBeVisible();
	const read = () =>
		page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), slot);
	await page.evaluate((key) => {
		const save = JSON.parse(localStorage.getItem(key)!);
		Object.assign(save, {
			player: { x: 26, y: 13 },
			day: 7,
			minute: 420,
			night: null,
		});
		Object.assign(save.water.nest, { flight: null, voyage: null });
		Object.assign(save.water.chamber, { known: true, rope: true, visit: null });
		localStorage.setItem(key, JSON.stringify(save));
	}, slot);
	await page.reload();
	const waypoint = page.getByRole("button", {
		name: "Cavern seeds · South Hollow",
		exact: true,
	});
	await expect(waypoint).toHaveCount(0);
	await page
		.getByRole("button", { name: "Descend the well with the rope" })
		.click();
	await page.getByRole("button", { name: "High shelf", exact: true }).click();
	const gather = page.getByRole("button", {
		name: "Gather a lantern fern and fruit seeds",
	});
	await expect(gather).toBeVisible();
	await gather.click();
	await expect(page.locator(".forest-log")).toContainText(
		"You took a lantern fern",
	);
	expect((await read()).water.chamber).toMatchObject({
		seeds: true,
		planted: false,
	});
	await expect(waypoint).toHaveCount(0);
	await page
		.getByRole("button", { name: "Well to shore", exact: true })
		.click();
	await page
		.getByRole("button", { name: "Follow the entrance back to shore" })
		.click();
	await expect(waypoint).toBeVisible();
	await page.reload();
	await expect(waypoint).toBeVisible();
	await waypoint.click();
	const plant = page.getByRole("button", {
		name: "Plant the cavern seeds in South Hollow",
	});
	await expect(plant).toBeVisible();
	await plant.click();
	await expect(page.locator(".forest-log")).toContainText(
		"You planted the cavern seeds",
	);
	await expect(waypoint).toHaveCount(0);
	const result = await read();
	expect(result.water.chamber.planted).toBe(true);
	expect(result.water.habitat.patches.south.stage).toBe("seed");
	await page.reload();
	await expect(waypoint).toHaveCount(0);
	await expect(plant).toHaveCount(0);
});
