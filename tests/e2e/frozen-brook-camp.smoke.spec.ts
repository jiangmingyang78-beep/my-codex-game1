import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

const button = (page: Page, name: string) =>
	page.getByRole("button", { name, exact: true });
async function publication(page: Page) {
	return page.evaluate(() => {
		const id = localStorage.getItem("emberwood:v6:recent");
		const prefix = "emberwood:v6:release:" + id;
		const manifest = JSON.parse(
			localStorage.getItem(prefix + ":manifest")!,
		).data;
		const slot = manifest.shards.adventure?.slot;
		const run =
			slot == null
				? null
				: JSON.parse(localStorage.getItem(prefix + ":adventure:" + slot)!)
						.state;
		const log = JSON.parse(
			localStorage.getItem(prefix + ":pending") ?? "null",
		)?.data;
		// Publication advances the manifest. A retained log cannot win over it.
		if (
			log &&
			(log.intent.expectedRev >= manifest.rev || log.pointer.rev > manifest.rev)
		)
			throw new Error("Unpublished travel or checkpoint");
		if (
			log?.intent.kind === "transfer" &&
			log.intent.txId !== manifest.receipts.at(-1).request.txId
		)
			throw new Error("Transfer log and receipt disagree");
		return {
			id,
			active: manifest.active,
			region: run?.regionId,
			hero: run?.heroId,
			receipts: manifest.receipts,
			relics: manifest.relics,
			plans: manifest.events.filter(
				(e: { kind: string }) => e.kind === "past.knowledge_discovered",
			),
		};
	});
}

for (const touch of [false, true]) {
	test.describe(touch ? "Touch" : "Desktop", () => {
		test.use({
			hasTouch: touch,
			viewport: touch
				? { width: 844, height: 390 }
				: { width: 1280, height: 720 },
		});
		test("Frozen Brook from camp preserves the cart clue and returns only once", async ({
			page,
		}) => {
			test.setTimeout(90000);
			const press = (name: string) =>
				touch ? button(page, name).tap() : button(page, name).click();
			await page.goto("./?launch=new_world");
			await button(page, "Repair dais · 1 wood").waitFor();
			await expect(button(page, "Frozen Brook")).toHaveCount(0);
			await press("Repair dais · 1 wood");
			await button(page, "Frozen Brook").waitFor();
			const before = await publication(page);
			await press("Frozen Brook");
			await button(page, "Return to present").waitFor();
			await expect(button(page, "Inspect the relic")).toBeVisible();
			const atCart = await publication(page);
			expect(atCart).toMatchObject({
				id: before.id,
				active: "adventure",
				region: "frozen_brook",
			});
			expect(atCart.receipts).toHaveLength(1);
			// Phaser lays out the notice over multiple canvas text draws.
			await page.evaluate(() => {
				const lines: string[] = [];
				Reflect.set(window, "brookNotice", lines);
				const draw = CanvasRenderingContext2D.prototype.fillText;
				CanvasRenderingContext2D.prototype.fillText = function (...args) {
					lines.push(args[0]);
					return draw.apply(this, args);
				};
			});
			if (touch) await press("Inspect the relic");
			else await page.keyboard.press("e");
			await expect
				.poll(() =>
					page.evaluate(() =>
						Reflect.get(window, "brookNotice").join(" ").replace(/\s+/g, " "),
					),
				)
				.toContain(
					"Frozen claw marks cover the overturned coal cart. The lumber workers left them when they were locked out.",
				);
			await page.reload();
			await button(page, "Return to present").waitFor();
			expect((await publication(page)).receipts).toEqual(atCart.receipts);
			await press("Return to present");
			await button(page, "Frozen Brook").waitFor();
			const home = await publication(page);
			expect(home).toMatchObject({
				id: before.id,
				active: "survival",
				region: "frozen_brook",
				hero: atCart.hero,
			});
			expect(home.receipts).toHaveLength(2);
			expect(home.plans).toEqual(before.plans);
			expect(home.relics).toEqual(before.relics);
			await page.reload();
			await button(page, "Frozen Brook").waitFor();
			expect(await publication(page)).toEqual(home);
		});
	});
}

test("A failed Brook first frame leaves the camp and its receipts intact", async ({
	page,
}) => {
	test.setTimeout(60000);
	await page.addInitScript(() => {
		if (
			location.pathname.endsWith("/") &&
			new URL(location.href).searchParams.has("ticket")
		)
			Object.defineProperty(HTMLCanvasElement.prototype, "isConnected", {
				get: () => false,
			});
	});
	await page.goto("./?launch=new_world");
	await button(page, "Repair dais · 1 wood").click();
	await button(page, "Frozen Brook").waitFor();
	const before = await publication(page);
	await button(page, "Frozen Brook").click();
	await button(page, "Return to last checkpoint").waitFor();
	await expect
		.poll(() =>
			page.evaluate(
				(id) => localStorage.getItem("emberwood:v6:release:" + id + ":pending"),
				before.id,
			),
		)
		.toBeNull();
	expect(await publication(page)).toEqual(before);
	await button(page, "Return to last checkpoint").click();
	await button(page, "Frozen Brook").waitFor();
	expect(await publication(page)).toEqual(before);
});
