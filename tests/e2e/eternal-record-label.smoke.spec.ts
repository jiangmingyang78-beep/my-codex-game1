import { launchAdventure } from "./launch";
import { button } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";
import { advanceEternalScene, observeEternalScene } from "./eternal-scene-fixture";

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
    test.setTimeout(60_000);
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
    await launchAdventure(page);
    await observeEternalScene(page);
    await page.locator('[data-ocid="title.eternal_button"]').click();
    await button(page, "Start fighting").click();
    await advanceEternalScene(page, 1_500);
    await expect(page.locator("[data-hud-clock]")).toContainText(
      /Survived 00:0[1-9]/,
    );
    await page.evaluate(() => {
      Reflect.get(window, "eternalTestScene").session.state.hero.hp = 0;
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
