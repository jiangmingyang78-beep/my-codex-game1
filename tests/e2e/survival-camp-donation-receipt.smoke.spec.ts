import { expect, test } from "./browser-fixture";

test("camp donations name the exact materials spent on partial and final contributions", async ({
	page,
}) => {
	const survival = page.locator('[data-ocid="title.survival_button"]');
	const openTech = page.locator("#openTech");
	const project = page.locator('[data-project="windHearth"]');
	const donate = project.getByRole("button");
	const status = page.locator("#techStatus");
	const slot = "emberwood-survival-1:g6-52";
	const setSupplies = (stone: number, wood: number) =>
		page.evaluate(
			({ slot, stone, wood }) => {
				const save = JSON.parse(localStorage.getItem(slot)!);
				save.survival.stock["cailiao-0002"] = stone;
				save.survival.stock["cailiao-0001"] = wood;
				localStorage.setItem(slot, JSON.stringify(save));
			},
			{ slot, stone, wood },
		);
	const saved = () =>
		page.evaluate((key) => {
			const world = JSON.parse(localStorage.getItem(key)!).survival;
			return {
				donated: world.campProjects.windHearth,
				stone: world.stock["cailiao-0002"],
				wood: world.stock["cailiao-0001"],
			};
		}, slot);

	await page.goto("/");
	await survival.click();
	await page.locator("#openWorld").click();
	await page.locator("#seedInput").fill("52");
	await page.locator("#survivalPreset").selectOption("standard");
	await page.locator("#createWorld").click();
	await expect(page.locator("#worldSeed")).toContainText("52");
	await page.locator("#saveFarm").click();
	await page.goto("/");
	await setSupplies(2, 5);
	await survival.click();
	await expect(page.locator("#worldSeed")).toContainText("52");

	await openTech.click();
	await donate.click();
	await expect(status).toHaveText(
		"Donated Stone ×2 · Wood ×2 to Stone Windbreak Hearth.",
	);
	await expect(project).toBeFocused();
	await expect(donate).toBeDisabled();
	expect(await saved()).toEqual({
		donated: { stone: 2, wood: 2 },
		stone: 0,
		wood: 3,
	});

	await page.goto("/");
	await setSupplies(9, 3);
	await survival.click();
	await expect(page.locator("#worldSeed")).toContainText("52");
	await openTech.click();
	await donate.click();
	await expect(status).toContainText(
		"Completed Stone Windbreak Hearth. Donated Stone ×4.",
	);
	await expect(status).toContainText("Stone walls save fuel in storms");
	await expect(project).toBeFocused();
	await expect(project).toHaveAttribute("data-learned", "true");
	const finished = { donated: { stone: 6, wood: 2 }, stone: 5, wood: 3 };
	expect(await saved()).toEqual(finished);
	await page.reload();
	await openTech.click();
	await expect(donate).toBeDisabled();
	expect(await saved()).toEqual(finished);
});
