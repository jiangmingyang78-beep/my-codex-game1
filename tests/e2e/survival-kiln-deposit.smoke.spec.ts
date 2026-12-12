import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

const cell = "804";
const wood = "cailiao-0001";
const charcoal = "cailiao-0038";
const wheat = "cailiao-0006";
const altar = "jianzhu-0020";
const kiln = "jianzhu-0015";
const chest = "jianzhu-0012";

async function openFacility(
	page: Page,
	build: string,
	stock: Record<string, number>,
  ready = false,
) {
	await page.goto("/survival.html");
	await page.locator("#openWorld").click();
	await page.locator("#seedInput").fill("52");
	await page.locator("#createWorld").click();
	await page.locator("#saveFarm").click();
	await page.goto("/env.json");
	const key = await page.evaluate(
		({ cell, build, stock, charcoal, wood, wheat, chest, ready }) => {
			const key = Object.keys(localStorage).find(
				(name) => name.includes("emberwood-survival-1") && name.endsWith("-52"),
			);
			if (!key) throw new Error("Missing seed 52 world");
			const save = JSON.parse(localStorage.getItem(key)!);
			const { survival } = save;
			survival.builds[cell] = build;
			survival.facilityStates[cell] = {
        hp: build === chest ? 40 : 100,
        stock,
        ...(ready ? { job: "ready", progress: 99 } : {}),
      };
			Object.assign(survival.stock, { [charcoal]: 98, [wood]: 1, [wheat]: 2 });
			localStorage.setItem(key, JSON.stringify(save));
			return key;
		},
		{ cell, build, stock, charcoal, wood, wheat, chest, ready },
	);
	const open = async () => {
		const box = (await page.locator("#game").boundingBox())!;
		await page.mouse.click(
			box.x + (176 * box.width) / 384,
			box.y + (112 * box.height) / 224,
		);
		await expect(page.locator("#storagePanel")).toBeVisible();
	};
	await page.goto("/survival.html");
	await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
	await open();
	return {
		slot: (item: string) =>
			page.locator(`#storageSlots [data-storage-item="${item}"]`),
		deposit: (item: string) =>
			page
				.locator(`#packStackSlots [data-lookup-item="${item}"]`)
				.first()
				.click({ modifiers: ["Shift"] }),
		open,
		read: () =>
			page.evaluate(
				(key) => JSON.parse(localStorage.getItem(key)!).survival,
				key,
			),
	};
}

test("A stocked kiln still refuses to take back its finished charcoal", async ({
	page,
}) => {
	const { slot, deposit, read, open } = await openFacility(page, kiln, {
		[charcoal]: 1,
	});
	await expect(page.locator("#storageStatus")).toContainText("Waiting");
	await expect(slot("charBlock")).toContainText("×1");
	await deposit("charBlock");
	await expect(slot("charBlock")).toContainText(/×1$/);
	await expect(page.locator("#storageStatus")).toHaveText(
		"Wrong ingredient. Accepted: Wood.",
	);
	await page.locator("#closePack").click();
	await page.locator("#saveFarm").click();
	const after = await read();
	expect(after.facilityStates[cell].stock).toEqual({
		[charcoal]: 1,
	});
	expect(after.stock[charcoal]).toBe(98);
	await open();
	await deposit("wood");
	await expect(slot("wood")).toContainText("×1");
	await slot("charBlock").click();
	await expect(slot("charBlock")).toHaveCount(0);
	await page.locator("#closePack").click();
	await page.locator("#saveFarm").click();
	await page.goto("/survival.html");
	await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
	await open();
	await expect(slot("wood")).toContainText("×1");
	expect((await read()).stock[charcoal]).toBe(99);
});

test("An altar accepts an ingredient from an alternative offering", async ({
	page,
}) => {
	const ui = await openFacility(page, altar, { [wheat]: 1 });
	await ui.deposit("wheat");
	await expect(ui.slot("wheat")).toContainText("×3");
});

test("A chest with charcoal still accepts finished charcoal", async ({
	page,
}) => {
	const ui = await openFacility(page, chest, { [charcoal]: 1 });
	await ui.deposit("charBlock");
	await expect(ui.slot("charBlock")).toContainText("×99");
});

test("An idle kiln names the wood still needed for its next batch", async ({
	page,
}) => {
	const ui = await openFacility(page, kiln, {});
	const status = page.locator("#storageStatus");
	await expect(status).toHaveText(
		"Kiln Charcoal · 0% · Waiting · Need Wood ×2",
	);
	await ui.deposit("wood");
	await expect(status).toHaveText(
		"Kiln Charcoal · 0% · Waiting · Need Wood ×1",
	);
	await expect(ui.slot("wood")).toContainText("×1");
	await page.locator("#closePack").click();
	await page.locator("#saveFarm").click();
	expect((await ui.read()).facilityStates[cell]).toMatchObject({
		hp: 100,
		progress: 0,
		stock: { [wood]: 1 },
	});
	expect((await ui.read()).stock[wood]).toBe(0);
	await page.reload();
	await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
	await ui.open();
	await expect(status).toHaveText(
		"Kiln Charcoal · 0% · Waiting · Need Wood ×1",
	);
});

test("A blocked kiln points to Collect for the finished batch and pays exactly once", async ({ page }) => {
  const { open, read, slot } = await openFacility(page, kiln, { [charcoal]: 99 }, true);
  const status = page.locator("#storageStatus");
  const collect = page.getByRole("button", { name: "Collect Kiln Charcoal ×1" });
  await expect(status).toHaveText(
    "Kiln Charcoal · 100% · Output blocked · Use Collect to take the finished batch.",
  );
  expect((await read()).stock[charcoal]).toBe(98);
  await collect.click();
  await expect(collect).toBeHidden();
  await expect(status).toHaveText("Collected Kiln Charcoal ×1 into your pack.");
  await page.locator("#closePack").click();
  await expect(page.locator("#openPack")).toBeFocused();
  await open();
  await expect(status).toContainText("Waiting · Need Wood ×2");
  await expect(slot("charBlock")).toContainText("×99");
  const after = await read();
  expect(after.facilityStates[cell].job).toBeUndefined();
  expect(after.stock[charcoal]).toBe(99);
});
