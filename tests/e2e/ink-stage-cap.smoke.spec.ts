import { adventure, button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";
import { holdKey } from "./hold-key";

for (const eternal of [false, true]) {
  test(`${eternal ? "Eternal" : "Adventure"} reports the Ink Stage IV cap without blocking color restoration`, async ({ page }) => {
    test.setTimeout(60_000);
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
      await expect(hud).toHaveAttribute("data-ink-shift-ready", "true", { timeout: 10_000 });
      // Keep the visibility deadline, but don't leave a one-second blind spot
      // while the first frame of a new stage is being rendered.
      await holdKey(page, "KeyC", () => expect.poll(() => label.isVisible(), {
        message: `Expected visible ink stage ${stage} · ${name}`,
        intervals: [50],
      }).toBe(true));
    }
    await expect(hud).toHaveAttribute("data-ink-shift-ready", "false");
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
    await holdKey(page, "KeyC", () => expect.poll(() =>
      page.evaluate(() => Reflect.get(window, "inkStageCapNotices")),
    ).toContain("Already at Ink Stage IV."));
    await expect(hud.getByText("4 · Return to Ink")).toBeVisible();
    await holdKey(page, "KeyV", () => expect(hud.getByText("0 · Natural")).toBeVisible());
  });
}
