import { launchAdventure } from "./launch";
import { expect, test } from "./browser-fixture";

for (const [width, height] of [
  [360, 640],
  [640, 360],
  [568, 320],
  [1280, 720],
] as const) {
  test(`Equipped item descriptions fit the ${width}×${height} Eternal viewport`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await launchAdventure(page);
    await page.locator('[data-ocid="title.eternal_button"]').click();
    const prep = page.getByRole("region", { name: "Eternal Mode loadout" });
    await prep.getByRole("button", { name: "Free selection" }).click();
    await prep.getByRole("button", { name: "Select all" }).click();
    await prep.getByRole("button", { name: "Start fighting" }).click();
    const ring = page.locator("button[aria-describedby][data-lookup-item]");
    await expect(ring.first()).toBeVisible();
    expect(await ring.count()).toBeGreaterThan(3);
    const overflow: unknown[] = [];
    for (const badge of await ring.all()) {
      await badge.focus();
      await expect(badge).toBeFocused();
      const id = await badge.getAttribute("aria-describedby");
      const tooltip = page.locator(`[id="${id}"]`);
      await expect(tooltip).toBeVisible();
      const rect = await tooltip.boundingBox();
      if (
        !rect ||
        rect.x < 0 ||
        rect.y < 0 ||
        rect.x + rect.width > width ||
        rect.y + rect.height > height
      )
        overflow.push({ name: await badge.getAttribute("aria-label"), rect });
    }
    expect(overflow).toEqual([]);
  });
}
