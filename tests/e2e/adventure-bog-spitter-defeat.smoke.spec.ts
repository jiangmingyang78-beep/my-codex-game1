import { restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("A fatal Bog Spitter blast explains how to avoid the next one", async ({
	page,
}) => {
	await restore(page, {
		camp: 3,
		elapsed: 40,
		weather: "clear",
		hero: { x: 1832, y: 552, light: 100, hp: 1 },
	});

	const results = page.getByRole("region", { name: "Run results" });
	await expect(results).toBeVisible({ timeout: 15_000 });
	await expect(
		results.getByText("The Bog Spitter caught you in its blast.", {
			exact: true,
		}),
	).toBeVisible({ timeout: 5000 });
	await expect(
		results.getByText(
			"Next run: Move out of the marked circle as soon as it appears.",
			{ exact: true },
		),
	).toBeVisible();
	await expect(results.getByText(/projectile/i)).toHaveCount(0);
});
