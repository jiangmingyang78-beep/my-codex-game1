import { launchAdventure } from "./launch";
import type { Page } from "@playwright/test";
import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

const saveKey = "emberwood-torch:run:v1";

async function openOffer(page: Page, rank: number) {
  await restore(page, {}, false);
  await page.evaluate(({ saveKey, rank }) => {
    const save = JSON.parse(localStorage.getItem(saveKey)!);
    save.state.emberBoons = {
      rngState: 42,
      ranks: rank ? { hushwick: rank } : {},
      offers: [
        { source: "elite", ids: ["hushwick", "long_flame", "resin_edge"] },
      ],
    };
    localStorage.setItem(saveKey, JSON.stringify(save));
  }, { saveKey, rank });
  await page.goto("/");
  await launchAdventure(page);
  await button(page, "Continue Game").click();
  return page.getByRole("dialog", { name: "Choose an Ember Boon" });
}

async function savedBoons(page: Page) {
  return page.evaluate((key) =>
    JSON.parse(localStorage.getItem(key)!).state.emberBoons, saveKey);
}

for (const [rank, next] of [
  [0, "0% → 15%."],
  [5, "75% → 90%."],
  [6, "90% (cap reached)."],
] as const) {
  test(`Hushwick shows what the next choice does at rank ${rank}`, async ({ page }) => {
    if (rank === 5) await page.setViewportSize({ width: 360, height: 320 });
    const offer = await openOffer(page, rank);
    const hushwick = offer.getByRole("button", { name: /Hushwick/ });
    await expect(hushwick).toContainText("15% less distance per rank");
    const preview = hushwick.getByText(
      `Extra reduction in detection range while Dim: ${next}`,
      { exact: true },
    );
    await expect(preview).toBeVisible();
    await expect(preview).toBeInViewport();
    const longFlame = offer.getByRole("button", { name: /Long Flame/ });
    await expect(longFlame).toContainText("Flare lasts 1.5 seconds longer.");
    await expect(longFlame).not.toContainText("Extra reduction");
    if (rank === 6) await page.keyboard.press("1");
    else await hushwick.click();
    await expect(offer).toBeHidden();
    await expect.poll(() => savedBoons(page)).toMatchObject({
      ranks: { hushwick: rank + 1 },
      offers: [],
    });
  });
}
