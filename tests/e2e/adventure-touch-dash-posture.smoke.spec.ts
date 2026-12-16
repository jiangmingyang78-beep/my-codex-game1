import type { Page } from "@playwright/test";
import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test.use({ hasTouch: true, viewport: { width: 390, height: 620 } });

async function checkPostureCallout(page: Page, boots: boolean) {
	await restore(
		page,
		{
			camp: 3,
			elapsed: 40,
			weather: "clear",
			...(boots && { inventory: { iron_boots: 1 } }),
			hero: {
				x: 2576,
				y: 472,
				facingX: 1,
				facingY: 0,
				hp: 6,
				light: 100,
				hunger: 80,
			},
		},
		false,
	);
	await page.evaluate(() => {
		const Phaser = Reflect.get(window, "Phaser");
		const systems = Phaser.Scenes.Systems.prototype;
		const step = systems.step;
		const sessions = new WeakSet();
		const probe = {
			earlyTell: 0,
			dashInputs: 0,
			broken: 0,
			descriptions: [] as string[],
			captions: [] as string[],
			bootStates: [] as string[],
		};
		Reflect.set(window, "testDashPosture", probe);
		const observer = new MutationObserver(() => {
			const dash = document.querySelector<HTMLButtonElement>(
				'button[aria-label="Dash"][data-dash-status]',
			);
			if (!dash) return;
			const boot = document.querySelector(
				'[data-hud-equipment] button[data-lookup-item="iron_boots"]',
			);
			const statusId = boot?.getAttribute("aria-describedby")
				?.split(/\s+/).find((id) => id.endsWith("-status"));
			const state = statusId && document.getElementById(statusId)?.textContent;
			if (state && state !== probe.bootStates.at(-1))
				probe.bootStates.push(state);
			const status = document.getElementById(
				dash.getAttribute("aria-describedby") ?? "",
			);
			const caption = dash.querySelector("span")?.textContent;
			if (
				status?.textContent &&
				!probe.descriptions.includes(status.textContent)
			)
				probe.descriptions.push(status.textContent);
			if (caption && !probe.captions.includes(caption))
				probe.captions.push(caption);
		});
		observer.observe(document.body, {
			attributes: true,
			childList: true,
			subtree: true,
			characterData: true,
		});
		systems.step = function (...args: unknown[]) {
			const session = this.scene.session;
			if (session && !sessions.has(session)) {
				sessions.add(session);
				const advance = session.advance;
				session.advance = function (...params: unknown[]) {
					const out = advance.apply(this, params);
					if ((params[1] as { dashPressed?: boolean }).dashPressed)
						probe.dashInputs++;
					for (const event of out.events)
						if (event.type === "combat.posture_broken") probe.broken++;
					const shade = Object.values(this.state.enemiesById).find(
						(foe) =>
							Reflect.get(foe as object, "spawnId") === "ice_gorge_shade",
					) as { phase: string; phaseSec: number } | undefined;
					const dash = document.querySelector<HTMLButtonElement>(
						'button[aria-label="Dash"][data-dash-status="Ready"]',
					);
					if (
						!probe.earlyTell &&
						dash &&
						shade?.phase === "windup" &&
						shade.phaseSec > 0.4
					) {
						probe.earlyTell = shade.phaseSec;
						dash.click();
					}
					return out;
				};
			}
			return step.apply(this, args);
		};
	});
	await button(page, "Continue Game").tap();
	const read = () =>
		page.evaluate(() => Reflect.get(window, "testDashPosture"));
	await expect
		.poll(async () => (await read()).earlyTell, { timeout: 18_000 })
		.toBeGreaterThan(0.4);
	await expect.poll(async () => (await read()).dashInputs).toBe(1);
	await expect.poll(async () => (await read()).broken).toBe(1);
	await expect
		.poll(async () => (await read()).descriptions)
		.toContain("Posture broken. Dash unavailable.");
	await expect.poll(async () => (await read()).captions).toContain("Staggered");
	await expect(button(page, "Dash")).toHaveAccessibleDescription("Ready");
	if (boots) {
		const states: string[] = (await read()).bootStates;
		const broken = states.indexOf("Posture broken · Dash unavailable");
		expect(broken).toBeGreaterThan(0);
		expect(states.slice(0, broken)).toContain("Ready");
		expect(states.slice(broken + 1).join(" ")).toMatch(/Cool [1-9]\d* s/);
		const boot = button(page, "Iron Snow Boots");
		await boot.focus();
		await expect(boot).toHaveAccessibleDescription(/^Ready /);
		await expect(boot).not.toHaveAccessibleDescription(/Iron Snow Boots/);
	}
}

test("The touch Dash button explains a real posture break and then becomes ready again", ({
	page,
}) => checkPostureCallout(page, false));

test("Iron Snow Boots distinguish a posture break from the remaining cooldown", ({
	page,
}) => checkPostureCallout(page, true));
