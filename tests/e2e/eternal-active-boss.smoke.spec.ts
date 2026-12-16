import { launchAdventure } from "./launch";
import { button } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("The Eternal objective shows a live boss without losing the next wave timer", async ({
	page,
}) => {
	await page.goto("/");
	await launchAdventure(page);
	await expect
		.poll(() => page.evaluate(() => Boolean(Reflect.get(window, "Phaser"))))
		.toBe(true);
	await page.evaluate(() => {
		const proto = Reflect.get(window, "Phaser").Scenes.Systems.prototype;
		const step = proto.step;
		proto.step = function (...args: unknown[]) {
			if (this.scene.session?.eternal)
				Reflect.set(window, "activeBossScene", this.scene);
			return step.apply(this, args);
		};
	});
	await page.locator('[data-ocid="title.eternal_button"]').click();
	await button(page, "Start fighting").click();
	await expect(page.getByText(/^Next boss wave in \d{2}:\d{2}$/)).toBeVisible();
	const spawned = await page.evaluate(() => {
		const scene = Reflect.get(window, "activeBossScene");
		const { session } = scene;
		const input = {
			moveX: 0,
			moveY: 0,
			attackPressed: false,
			interactPressed: false,
			dashPressed: false,
			pausePressed: false,
			itemId: null,
		};
		for (let i = 0; i < 3500; i++) {
			Object.assign(session.state.hero, {
				hp: 10,
				hunger: 100,
				light: 100,
				invulnerableSec: 10,
			});
			const out = session.advance(0.05, input);
			if (!session.eternalHud().bossWave) continue;
			const spawn = out.events.find(
				(event: { type: string; payload: { id: string } }) =>
					event.type === "enemy.spawned" &&
					session.state.enemiesById[event.payload.id]?.boss,
			);
			if (!spawn) throw new Error("The first real wave did not spawn a boss");
			scene.present(out);
			return spawn.payload as { id: string; enemyId: string };
		}
		throw new Error("The real director did not reach the first boss");
	});
	expect(spawned.enemyId).toBe("mill_overseer");
	await expect(
		page.getByText(
			/^Next boss wave in \d{2}:\d{2}. In the arena: Old Mill Overseer\.$/,
		),
	).toBeVisible();
	const { enumeration, stacked } = await page.evaluate((id) => {
		const { session } = Reflect.get(window, "activeBossScene");
		const enemies = session.state.enemiesById;
		const values = Object.values;
		let enumeration = 0;
		Object.values = (object) => {
			if (object === enemies) enumeration++;
			return values(object);
		};
		try {
			for (let i = 0; i < 24; i++) session.eternalHud();
		} finally {
			Object.values = values;
		}
		const probeId = "disposable-second-boss";
		enemies[probeId] = { ...enemies[id], id: probeId };
		try {
			return { enumeration, stacked: session.eternalHud().objective };
		} finally {
			Reflect.deleteProperty(enemies, probeId);
		}
	}, spawned.id);
	expect(stacked).toMatch(/In the arena: 2 bosses[.]$/);
	expect(enumeration).toBe(0);
	await page.evaluate((id) => {
		const scene = Reflect.get(window, "activeBossScene");
		// Change only the disposable fixture's live Health; let the same game HUD observe it.
		scene.session.state.enemiesById[id].hp = 0;
	}, spawned.id);
	await expect(page.getByText(/^Next boss wave in \d{2}:\d{2}$/)).toBeVisible();
	await expect(page.getByText(/Active boss: Old Mill Overseer/)).toHaveCount(0);
});
