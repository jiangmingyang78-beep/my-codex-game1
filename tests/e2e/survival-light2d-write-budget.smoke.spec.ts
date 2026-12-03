import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

test.use({ reducedMotion: "reduce" });

type Kind = "ambient" | "tint" | "geometry" | "visibility";
const kinds: Kind[] = ["ambient", "tint", "geometry", "visibility"];

async function pauseWorld(page: Page) {
	await page.goto("/survival.html");
	await page.locator("#openWorld").click();
	await page.locator("#seedInput").fill("52");
	await page.locator("#createWorld").click();
	await expect(page.locator("#game")).toHaveAttribute(
		"data-lighting",
		"Light2D",
	);
	await page.locator("#pause").click();
	await expect(page.locator("#pause")).toHaveText("Resume");
}

async function attachProbe(page: Page) {
	await page.evaluate(() => {
		const root = Reflect.get(window, "Phaser");
		if (!root) throw new Error("Missing runtime Phaser instance");
		const probe = {
			frames: 0,
			lights: 0,
			ambient: 0,
			tint: 0,
			geometry: 0,
			visibility: 0,
			allPositions: 0,
		};
		Reflect.set(window, "survivalLampWrites", probe);
		const watch = (target: object, key: string, group: Kind) => {
			const run = Reflect.get(target, key);
			if (typeof run !== "function")
				throw new Error(`Missing light operation ${key}`);
			Reflect.set(target, key, function (this: unknown, ...args: unknown[]) {
				if (probe.frames >= 3 && probe.frames < 33) probe[group]++;
				if (key === "setPosition") probe.allPositions++;
				return Reflect.apply(run, this, args);
			});
		};
		watch(
			root.GameObjects.LightsManager.prototype,
			"setAmbientColor",
			"ambient",
		);
		const light = root.GameObjects.Light.prototype;
		watch(light, "setColor", "tint");
		watch(light, "setPosition", "geometry");
		watch(light, "setRadius", "geometry");
		watch(light, "setIntensity", "geometry");
		watch(light, "setVisible", "visibility");
		const base = root.Game.prototype.step;
		root.Game.prototype.step = function (...args: unknown[]) {
			const result = Reflect.apply(base, this, args);
			if (this.canvas?.dataset.testWebgl === "ready") {
				probe.frames++;
				for (const scene of this.scene.getScenes(true)) {
					for (const lamp of scene.lights?.lights ?? []) {
						if (lamp.visible && lamp.radius > 1) probe.lights++;
					}
				}
			}
			return result;
		};
	});
}

for (const kind of kinds) {
	test(`A stationary real Light2D scene skips redundant ${kind} writes`, async ({
		page,
		browserName,
	}) => {
		test.skip(
			browserName !== "chromium",
			"Probe uses the Chromium fixture's marked Phaser canvas",
		);
		await pauseWorld(page);
		await attachProbe(page);
		await expect
			.poll(() =>
				page.evaluate(() => Reflect.get(window, "survivalLampWrites").frames),
			)
			.toBeGreaterThanOrEqual(33);
		const counts = await page.evaluate(() =>
			Reflect.get(window, "survivalLampWrites"),
		);
		expect(counts.lights).toBeGreaterThan(0);
		expect(
			counts[kind],
			`${kind}: setter calls over 30 paused rendered frames`,
		).toBe(0);
		await expect(page.locator("#game")).toHaveAttribute(
			"data-lighting",
			"Light2D",
		);
	});
}

test("Moving the real camera still updates lamp positions after a paused frame", async ({
	page,
	browserName,
}) => {
	test.skip(
		browserName !== "chromium",
		"Probe uses the Chromium fixture's marked Phaser canvas",
	);
	await pauseWorld(page);
	await attachProbe(page);
	await expect
		.poll(() =>
			page.evaluate(() => Reflect.get(window, "survivalLampWrites").frames),
		)
		.toBeGreaterThanOrEqual(6);
	await page.locator("#pause").click();
	const start = await page.locator("#mapCoordinates").textContent();
	const before = await page.evaluate(
		() => Reflect.get(window, "survivalLampWrites").allPositions,
	);
	await page.keyboard.down("d");
	try {
		await expect(page.locator("#mapCoordinates")).not.toHaveText(start!, {
			timeout: 6000,
		});
		await expect
			.poll(() =>
				page.evaluate(
					() => Reflect.get(window, "survivalLampWrites").allPositions,
				),
			)
			.toBeGreaterThan(before);
	} finally {
		await page.keyboard.up("d");
	}
	await expect(page.locator("#game")).toHaveAttribute(
		"data-lighting",
		"Light2D",
	);
});
