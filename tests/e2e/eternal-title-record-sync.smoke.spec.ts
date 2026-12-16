import { launchAdventure } from "./launch";
import { button } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";
import {
  advanceEternalScene,
  observeEternalScene,
} from "./eternal-scene-fixture";

const key = "emberwood-torch:meta:v1";

test("a menu left open in another tab shows a newly earned Eternal record", async ({
  context,
  page,
}) => {
  await page.goto("/");
  await page.evaluate((key) => {
    localStorage.setItem(
      key,
      JSON.stringify({
        schemaVersion: 1,
        eternalBestSec: 0,
        eternalBestKills: 6,
      }),
    );
  }, key);
  await page.reload();
  await launchAdventure(page);
  const mode = page.locator('[data-ocid="title.eternal_button"]');
  await expect(mode).toContainText("Best survival 0:00 · Most kills 6");

  const run = await context.newPage();
  try {
    await run.goto("/");
    await launchAdventure(run);
    await observeEternalScene(run);
    await run.locator('[data-ocid="title.eternal_button"]').click();
    await button(run, "Start fighting").click();
    await advanceEternalScene(run, 3_500);
    await expect(run.locator("[data-hud-clock]")).toContainText(
      /Survived 00:0[3-9]/,
    );
    await run.evaluate(() => {
      Reflect.get(window, "eternalTestScene").session.state.hero.hp = 0;
    });
    await expect(
      run.getByRole("region", { name: "Run results" }),
    ).toBeVisible();
    const stored = await run.evaluate(
      (key) => JSON.parse(localStorage.getItem(key) ?? "null"),
      key,
    );
    expect(stored.eternalBestSec).toBeGreaterThanOrEqual(3);
    expect(stored.eternalBestKills).toBe(6);
    const time = stored.eternalBestSec;
    const shown = `${Math.floor(time / 60)}:${String(Math.floor(time % 60)).padStart(2, "0")}`;
    await expect(mode).toContainText(`Best survival ${shown} · Most kills 6`);
    await expect(mode).toBeVisible();
  } finally {
    await run.close();
  }
});
