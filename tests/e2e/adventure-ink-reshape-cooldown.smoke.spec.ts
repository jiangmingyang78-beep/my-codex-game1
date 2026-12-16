import { holdKey } from "./hold-key";
import { restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("Reshape and Invert share the existing stage IV cooldown", async ({
	page,
}) => {
	await page.emulateMedia({ reducedMotion: "reduce" });
	await restore(page, {
		elapsed: 24,
		weather: "clear",
		hero: { hp: 6, light: 100, invulnerableSec: 25 },
	});
	const hud = page.locator("[data-hud-ink]");
	await expect(hud.getByText("0 · Natural")).toBeVisible();
	await expect(hud).not.toContainText("[R] Invert");

	for (const [stage, name] of [
		[1, "Faded Verdant"],
		[2, "Severed Azure"],
		[3, "Snuffed Crimson"],
		[4, "Return to Ink"],
	] as const) {
		const label = hud.getByText(`${stage} · ${name}`, { exact: true });
		await expect(hud).toHaveAttribute("data-ink-shift-ready", "true");
		await holdKey(page, "KeyC", () => expect(label).toBeVisible({ timeout: 9000 }));
	}

	const clock = page.locator("[data-hud-clock]");
	await expect(clock).toContainText("Day 1");
	await page.evaluate(() => {
		const proto = Reflect.get(window, "Phaser").GameObjects.Text.prototype;
		const original = proto.setText;
		const seen: string[] = [];
		Reflect.set(window, "reshapeNotices", seen);
		proto.setText = function (value: string) {
			if (typeof value === "string" && value.startsWith("Reshape"))
				seen.push(value);
			return original.call(this, value);
		};
	});
	const notices = () =>
		page.evaluate(
			() => (Reflect.get(window, "reshapeNotices") ?? []) as string[],
		);
	const shaped = async () =>
		(await notices()).filter((msg) => msg.startsWith("Reshaped"));
	const refused = async () =>
		(await notices()).filter((msg) => msg.startsWith("Reshape ready"));
	const seal = hud.getByText("Cinnabar Seal", { exact: true });
	await expect(seal).toHaveCount(0);
	await holdKey(page, "KeyZ", () => expect(seal).toBeVisible());
	await page.keyboard.press("r");
	await expect(clock).toContainText("Night 1");
	await expect
		.poll(shaped)
		.toEqual([expect.stringMatching(/Reshaped \d+ tiles \(Yin-Yang\)/)]);

	await page.keyboard.press("x");
	await expect
		.poll(refused)
		.toEqual([expect.stringMatching(/^Reshape ready in \d+s\.$/)]);
	await expect(hud).toContainText(
		/\[X\] Reshape · \[R\] Invert · Shared cooldown [1-6] s/,
	);
	await expect(clock).toContainText("Night 1");
	await expect(hud).not.toContainText("Shared cooldown", { timeout: 20_000 });

	await page.keyboard.press("x");
	await expect(clock).toContainText("Day 2");
	await expect.poll(shaped).toHaveLength(2);
	await expect(hud).toContainText(/Shared cooldown [1-6] s/);
	await page.keyboard.press("r");
	await expect.poll(refused).toHaveLength(2);
	await expect(clock).toContainText("Day 2");
});
