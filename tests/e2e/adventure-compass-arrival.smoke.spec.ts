import { restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("The Anchor Compass switches from bearing to proximity at the Beacon", async ({
  page,
}) => {
  await restore(page, {
    camp: 3,
    elapsed: 40,
    hero: { x: 3672, y: 368, light: 100, invulnerableSec: 30 },
    inventory: { anchor_compass: 1 },
  });
  await expect(page.locator("[data-hud-clock]")).toContainText("Ridge Beacon");
  const compass = page.locator('[data-ocid="hud.anchor_compass"]');
  const needle = compass.locator('[aria-hidden="true"]');
  await expect(compass).toContainText("Ridge Beacon · 2 tiles");
  await expect(needle).toHaveAttribute("style", /rotate\(180deg\)/);

  await page.keyboard.down("ArrowDown");
  try {
    await expect(compass).toContainText("Ridge Beacon · Within 1 tile");
    await expect(needle).toHaveCount(0);
  } finally {
    await page.keyboard.up("ArrowDown");
  }

  await page.keyboard.down("ArrowUp");
  try {
    await expect(compass).toContainText(/Ridge Beacon · [2-9]\d* tiles/);
    await expect(needle).toHaveAttribute("style", /rotate\(180deg\)/);
  } finally {
    await page.keyboard.up("ArrowUp");
  }
});
