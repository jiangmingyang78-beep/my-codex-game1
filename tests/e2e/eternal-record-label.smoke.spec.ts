import { adventure, button } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

const metaKey = "emberwood-torch:meta:v1";

for (const scenario of [
  {
    name: "time only",
    bestSec: 0,
    bestKills: 6,
    label: "New survival time record",
  },
  { name: "no improvement", bestSec: 100, bestKills: 6, label: null },
  {
    name: "first result",
    bestSec: null,
    bestKills: null,
    label: "First Eternal result",
  },
] as const) {
  test(`Eternal result identifies ${scenario.name} without changing saved records`, async ({
    page,
  }) => {
    await page.goto("/");
    if (scenario.bestSec !== null) {
      await page.evaluate(
        ({ key, bestSec, bestKills }) => {
          localStorage.setItem(
            key,
            JSON.stringify({
              schemaVersion: 1,
              eternalBestSec: bestSec,
              eternalBestKills: bestKills,
            }),
          );
        },
        {
          key: metaKey,
          bestSec: scenario.bestSec,
          bestKills: scenario.bestKills,
        },
      );
    }
    await adventure(page).click();
    await expect
      .poll(() => page.evaluate(() => Boolean(Reflect.get(window, "Phaser"))))
      .toBe(true);
    await page.evaluate(() => {
      const proto = Reflect.get(window, "Phaser").Scenes.Systems.prototype;
      const step = proto.step;
      proto.step = function (...args: unknown[]) {
        if (this.scene.session?.eternal)
          Reflect.set(window, "recordLabelScene", this.scene);
        return step.apply(this, args);
      };
    });
    await page.locator('[data-ocid="title.eternal_button"]').click();
    await button(page, "Start fighting").click();
    await expect(page.locator("[data-hud-clock]")).toContainText(
      /Survived 00:0[1-9]/,
    );
    await page.evaluate(() => {
      Reflect.get(window, "recordLabelScene").session.state.hero.hp = 0;
    });
    const result = page.getByRole("region", { name: "Run results" });
    await expect(result).toBeFocused();
    if (scenario.label)
      await expect(
        result.getByText(scenario.label, { exact: true }),
      ).toBeVisible();
    else
      await expect(
        result.getByText(/new (.* )?record|first eternal result/i),
      ).toHaveCount(0);

    const value = (label: string) =>
      result
        .locator("dt", { hasText: new RegExp(`^${label}$`) })
        .locator("xpath=following-sibling::dd[1]");
    await expect(value("Enemies defeated")).toHaveText("0");
    await expect(value("Most kills")).toHaveText(
      String(scenario.bestKills ?? 0),
    );
    const survival = await value("Time survived").innerText();
    await expect(value("Best survival")).toHaveText(
      scenario.label ? survival : "1 m 40 s",
    );
    const match = /^(\d+) m (\d+) s$/.exec(survival)!;
    const elapsed = 60 * Number(match[1]) + Number(match[2]);
    expect(elapsed).toBeGreaterThanOrEqual(1);
    const stored = await page.evaluate(
      (key) => JSON.parse(localStorage.getItem(key)!),
      metaKey,
    );
    expect(stored).toMatchObject({
      eternalBestSec: Math.max(elapsed, scenario.bestSec ?? 0),
      eternalBestKills: scenario.bestKills ?? 0,
    });
    expect(stored).not.toHaveProperty("improvement");
  });
}
