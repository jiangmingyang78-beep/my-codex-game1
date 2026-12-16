import { launchAdventure } from "./launch";
import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

const mill = "old_mill_ember_seal";
const summit = "summit_ember_seal";

for (const scenario of [
	{
		id: mill,
		spawn: "mill_overseer_spawn",
		title: "Old Mill Overseer",
		x: 1208,
		seals: [],
		next: "defeat the Summit Pyre Warden",
	},
	{
		id: summit,
		spawn: "ridge_warden",
		title: "Summit Pyre Warden",
		x: 3192,
		seals: [mill],
		next: "light the beacon",
	},
]) {
	test(`The objective names the ${scenario.title}'s unclaimed seal until actual pickup`, async ({
		page,
	}) => {
		const y = 408;
		const x = scenario.x;
		await restore(page, {
			camp: 3,
			elapsed: 40,
			hero: { x, y, light: 100, invulnerableSec: 30 },
			seals: scenario.seals,
			changes: {
				old_mill_gate: { opened: true },
				[scenario.spawn]: { defeated: true },
			},
			groundLoot: {
				[scenario.id]: {
					itemId: "ember_seal",
					pickupId: scenario.id,
					count: 1,
					x: x + 32,
					y,
				},
			},
		});
		const objective = page.getByText(/^Objective:/).first();
		await expect(objective).toContainText(
			`Pick up the ${scenario.title}'s dropped Ember Seal`,
		);
		await expect(objective).toContainText(
			`Ember Seal ${scenario.seals.length}/2`,
		);
		try {
			await page.keyboard.down("d");
			await expect(objective).toContainText(scenario.next);
		} finally {
			await page.keyboard.up("d");
		}
		await expect(objective).toContainText(
			`Ember Seal ${scenario.seals.length + 1}/2`,
		);
		await button(page, "Pause").click();
		await button(page, "Save progress").click();
		await expect(
			page.getByText("Progress saved.", { exact: true }),
		).toBeVisible();
		await page.reload();
		await launchAdventure(page);
		await button(page, "Continue Game").click();
		await expect(objective).toContainText(scenario.next);
	});
}
