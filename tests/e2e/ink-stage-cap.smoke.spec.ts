import { adventure, button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

for (const eternal of [false, true]) {
  test(`${eternal ? "Eternal" : "Adventure"} reports the Ink Stage IV cap without blocking color restoration`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    if (eternal) {
      await page.goto("/");
      await adventure(page).click();
      await page.locator('[data-ocid="title.eternal_button"]').click();
      await button(page, "Start fighting").click();
    } else {
      await restore(page, {
        elapsed: 24,
        weather: "clear",
        hero: { hp: 6, light: 100, invulnerableSec: 25 },
      });
    }
    const hud = page.locator("[data-hud-ink]");
    await expect(hud.getByText("0 · Natural")).toBeVisible();
    for (const [stage, name] of [
      [1, "Faded Verdant"],
      [2, "Severed Azure"],
      [3, "Snuffed Crimson"],
      [4, "Return to Ink"],
    ] as const) {
      const label = hud.getByText(`${stage} · ${name}`, { exact: true });
      await expect
        .poll(async () => {
          if (await label.isVisible()) return true;
          await page.keyboard.press("c");
          return label.isVisible();
        }, { timeout: 9_000, intervals: [160] })
        .toBe(true);
    }
    await page.evaluate(() => {
      const proto = Reflect.get(window, "Phaser").GameObjects.Text.prototype;
      const original = proto.setText;
      const messages: string[] = [];
      Reflect.set(window, "inkStageCapNotices", messages);
      proto.setText = function (value: string) {
        if (value === "Already at Ink Stage IV.") messages.push(value);
        return original.call(this, value);
      };
    });
    await page.keyboard.press("c");
    await expect.poll(() =>
      page.evaluate(() => Reflect.get(window, "inkStageCapNotices")),
    ).toContain("Already at Ink Stage IV.");
    await expect(hud.getByText("4 · Return to Ink")).toBeVisible();
    await page.keyboard.press("v");
    await expect(hud.getByText("0 · Natural")).toBeVisible();
  });
}
