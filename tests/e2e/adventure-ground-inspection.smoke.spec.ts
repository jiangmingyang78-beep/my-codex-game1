import { launchAdventure } from "./launch";
import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("F1 names a ground stack, keeps it untouched, and closes after pickup", async ({
	page,
}) => {
	await restore(
		page,
		{
			elapsed: 30,
			weather: "clear",
			hero: { x: 440, y: 408, hunger: 60 },
			inventory: { berry: 29 },
			groundLoot: { testPouch: { itemId: "berry", count: 2, x: 450, y: 408 } },
		},
		false,
	);
	await page.evaluate(() => {
		const systems = Reflect.get(window, "Phaser").Scenes.Systems.prototype;
		const step = systems.step;
		systems.step = function (...args: unknown[]) {
			if (this.scene.session)
				Reflect.set(window, "groundInspectionScene", this.scene);
			return step.apply(this, args);
		};
	});
	const stock = (count: number) =>
		button(page, `Quick slot 1: Red Berries, quantity ${count}`);
	await button(page, "Continue Game").click();
	await expect(stock(29)).toBeVisible();
	const position = await page.evaluate(() => {
		const scene = Reflect.get(window, "groundInspectionScene");
		const { x, y } = scene.session.state.groundLoot.testPouch;
		const canvas = scene.game.canvas as HTMLCanvasElement;
		const camera = scene.cameras.main;
		const lo = camera.getWorldPoint(0, 0);
		const hi = camera.getWorldPoint(canvas.width, canvas.height);
		const bounds = canvas.getBoundingClientRect();
		return {
			x: bounds.left + (bounds.width * (x - lo.x)) / (hi.x - lo.x),
			y: bounds.top + (bounds.height * (y - 2 - lo.y)) / (hi.y - lo.y),
		};
	});
	const details = page.getByRole("complementary", { name: "World details" });
	const inspect = async () => {
		await page.mouse.move(position.x, position.y);
		await page.keyboard.press("F1");
		await expect(details.getByRole("heading")).toHaveText("Red Berries");
		await expect(
			details.getByText("On the ground", { exact: true }),
		).toBeVisible();
		await expect(details.locator("dd")).toHaveText("2");
		await expect(stock(29)).toBeVisible();
	};
	const save = async () => {
		await button(page, "Pause").click();
		await button(page, "Save progress").click();
		await expect(
			page.getByText("Progress saved.", { exact: true }),
		).toBeVisible();
		return page.evaluate(() => {
			const { state } = JSON.parse(
				localStorage.getItem("emberwood-torch:run:v1")!,
			);
			return {
				ground: state.groundLoot.testPouch?.count ?? 0,
				stock: state.inventory.berry,
			};
		});
	};

	await inspect();
	await page.keyboard.press("Escape");
	await expect(details).toBeHidden();
	expect(await save()).toEqual({ ground: 2, stock: 29 });
	await page.reload();
	await launchAdventure(page);
	await button(page, "Continue Game").click();
	await expect(stock(29)).toBeVisible();
	await inspect();
	await stock(29).click();
	await expect(stock(30)).toBeVisible();
	await expect(details).toBeHidden();
	expect(await save()).toEqual({ ground: 0, stock: 30 });
});
