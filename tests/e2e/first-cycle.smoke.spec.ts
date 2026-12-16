import { expect, test } from "./browser-fixture";
import { collectPastBlueprint } from "./past-anchor";

test("Home to a restored east bank and back within 15 minutes", async ({
	page,
}, info) => {
	test.setTimeout(15 * 60_000);
	const started = Date.now();
	const elapsed: Record<string, number> = {};
	const mark = (name: string) => {
		elapsed[name] = Date.now() - started;
	};
	const click = async (name: string | RegExp) =>
		page
			.getByRole("button", { name, exact: typeof name === "string" })
			.click({ timeout: 45_000 });
	const receipt = page.locator("[data-receipt]");
	const read = () =>
		page.evaluate(() => {
			const prefix =
				"emberwood:v6:release:" + localStorage.getItem("emberwood:v6:recent");
			const current = JSON.parse(
				localStorage.getItem(prefix + ":manifest")!,
			).data;
			return {
				events: current.events.map((e: { kind: string }) => e.kind),
				relics: current.relics,
				stock: JSON.parse(
					localStorage.getItem(
						prefix + ":survival:" + current.shards.survival.slot,
					)!,
				).survival.stock,
			};
		});
	await page.goto("./");
	await expect(
		page.getByRole("button", { name: "Continue world" }),
	).toBeDisabled();
	await click("New world");
	await click("Today's omen");
	await expect(page.locator("#omenBody")).toBeVisible();
	await page.locator("#omenClose").click();
	mark("camp");
	await click(/Repair dais/);
	await click(/Repair canal/);
	await expect(page.locator("[data-world-menu]")).toContainText(
		"Find the canal plans",
	);
	await click("Past");
	await collectPastBlueprint(page);
	mark("discovered");
	await click("Return to present");
	await expect(receipt).toContainText("Ancient canal plans", {
		timeout: 30_000,
	});
	await expect(receipt).toContainText("Sluice fragment");
	const before = await read();
	await click(/Repair canal/);
	await expect(page.locator("[data-world-menu]")).toContainText("Water flows");
	const after = await read();
	expect(after.stock).not.toEqual(before.stock);
	mark("repaired");
	await click("Future · Deer");
	await expect(page.getByText(/Water flows through/)).toBeVisible({
		timeout: 30_000,
	});
	await expect(page.getByText(/shelterbelt is intact/)).toBeVisible();
	await click("Observe");
	mark("observed");
	await click("Return to present");
	await expect(receipt).toContainText("Sluice fragment → River glass", {
		timeout: 30_000,
	});
	await expect(receipt).toContainText("East bank · water flowing");
	const txId = await receipt.getAttribute("data-receipt");
	const returned = await read();
	expect(returned.relics.receipts).toHaveLength(2);
	expect(returned.stock).toEqual(after.stock);
	for (const kind of [
		"past.knowledge_discovered",
		"present.landmark_built_or_repaired",
	])
		expect(returned.events.filter((e: string) => e === kind)).toHaveLength(1);
	await page.reload();
	await expect(receipt).toHaveAttribute("data-receipt", txId!, {
		timeout: 30_000,
	});
	expect(await read()).toEqual(returned);
	await page.goto("./");
	await click("Continue world");
	await expect(receipt).toHaveAttribute("data-receipt", txId!, {
		timeout: 30_000,
	});
	expect(await read()).toEqual(returned);
	mark("resumed");
	await info.attach("first-cycle-ms", {
		body: JSON.stringify(elapsed),
		contentType: "application/json",
	});
	console.log("First cycle (ms)", JSON.stringify(elapsed));
});

test("Home opens the independent Eternal loadout", async ({ page }) => {
	await page.goto("./");
	await page.getByRole("button", { name: "Eternal Mode" }).click();
	await expect(
		page.getByRole("region", { name: "Eternal Mode loadout" }),
	).toBeVisible({ timeout: 25_000 });
	expect(
		await page.evaluate(() => localStorage.getItem("emberwood:v6:recent")),
	).toBeNull();
});

test.describe("Narrow camp controls", () => {
	test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });
	test("Touch input reaches the dais after reading today's omen", async ({
		page,
	}) => {
		await page.goto("./");
		await page.getByRole("button", { name: "New world" }).tap();
		await page.locator("#omenFree").tap();
		await page.locator("#omenClose").tap();
		await page.getByRole("button", { name: /Repair dais/ }).tap();
		await expect(
			page.getByRole("button", { name: "Future · Deer" }),
		).toBeInViewport();
		expect(
			await page.evaluate(() => document.documentElement.scrollWidth),
		).toBeLessThanOrEqual(390);
	});
});
