import { launchAdventure } from "./launch";
import { button } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";
import {
  advanceEternalScene,
  observeEternalScene,
} from "./eternal-scene-fixture";

const meta = "emberwood-torch:meta:v1";

for (const mode of ["Standard allowance", "Free selection"] as const) {
  test(`Eternal result keeps the ${mode} label and the shared bests`, async ({
    page,
  }) => {
    await page.goto("/");
    await page.evaluate((key) => {
      localStorage.setItem(
        key,
        JSON.stringify({
          schemaVersion: 1,
          eternalBestSec: 100,
          eternalBestKills: 6,
        }),
      );
    }, meta);
    await launchAdventure(page);
    await observeEternalScene(page);
    await page.locator('[data-ocid="title.eternal_button"]').click();
    await button(page, "Free selection").click();
    if (mode === "Standard allowance") await button(page, mode).click();
    await expect(button(page, mode)).toHaveAttribute("aria-pressed", "true");
    await button(page, "Start fighting").click();
    await advanceEternalScene(page, 1_500);
    await expect(page.locator("[data-hud-clock]")).toContainText(
      /Survived 00:0[1-9]/,
    );
    await page.evaluate(() => {
      Reflect.get(window, "eternalTestScene").session.state.hero.hp = 0;
    });

    const result = page.getByRole("region", { name: "Run results" });
    await expect(result).toBeVisible();
    const value = (name: string) =>
      result
        .getByText(name, { exact: true })
        .locator("xpath=following-sibling::dd[1]");
    await expect(value("Loadout")).toHaveText(mode);
    await expect(value("Best survival")).toHaveText("1 m 40 s");
    await expect(value("Most kills")).toHaveText("6");
    const stored = await page.evaluate(
      (key) => JSON.parse(localStorage.getItem(key) ?? "null"),
      meta,
    );
    expect(stored).toMatchObject({ eternalBestSec: 100, eternalBestKills: 6 });
    expect(stored).not.toHaveProperty("loadoutMode");
  });
}
