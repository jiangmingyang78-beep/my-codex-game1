import { restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("the Flare HUD shows an upper limit when fuel runs out early", async ({
	page,
}) => {
	await restore(page, {
		camp: 1,
		elapsed: 30,
		weather: "clear",
		hero: { x: 472, y: 408, light: 8, hp: 6 },
	});
	const torch = page.locator("[data-hud-stat-label]").filter({
		hasText: /^Torch \d+/,
	});
	await expect(torch).toHaveText("Torch 8");
	await page.evaluate(() => {
		const labels: string[] = [];
		Reflect.set(window, "flareCountdownLabels", labels);
		const hud = document.querySelector("[data-hud-top-left]")!;
		const observer = new MutationObserver(() => {
			for (const line of hud.querySelectorAll("p")) {
				const label = line.textContent ?? "";
				if (label.startsWith("Flare (F)") && labels.at(-1) !== label) {
					labels.push(label);
				}
			}
		});
		observer.observe(hud, {
			subtree: true,
			childList: true,
			characterData: true,
		});
		window.addEventListener("pagehide", () => observer.disconnect(), {
			once: true,
		});
	});
	await page.keyboard.press("f");
	await expect(torch).toHaveText("Torch 0");
	await expect(page.getByText(/^Flare \(F\)/)).toHaveCount(0);
	const labels = await page.evaluate(
		() => Reflect.get(window, "flareCountdownLabels") as string[],
	);
	expect(labels[0]).toBe("Flare (F) · Up to 3 s");
	expect(labels).toContain("Flare (F) · Up to 2 s");
	expect(labels).not.toContain("Flare (F) · Up to 1 s");
});
