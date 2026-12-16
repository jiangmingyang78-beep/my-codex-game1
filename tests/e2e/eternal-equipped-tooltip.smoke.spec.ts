import { launchAdventure } from "./launch";
import type { Locator, Page } from "@playwright/test";
import { button } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test.use({ viewport: { width: 568, height: 320 } });

async function startEternal(page: Page) {
  await page.goto("/");
  await launchAdventure(page);
  await page.locator('[data-ocid="title.eternal_button"]').click();
  await button(page, "Free selection").click();
  await button(page, "Select all").click();
  await button(page, "Start fighting").click();
  const gear = page.locator(
    "[data-hud-equipment] li > button[data-lookup-item]",
  );
  await expect(gear.first()).toBeVisible();
  expect(await gear.count()).toBeGreaterThanOrEqual(8);
  return gear;
}

const bounds = async (page: Page, tooltip: Locator) => {
  const box = await tooltip.boundingBox();
  const limit = page.viewportSize();
  if (!box || !limit) throw new Error("Missing tooltip box or viewport");
  return {
    x: box.x,
    y: box.y,
    right: box.x + box.width,
    bottom: box.y + box.height,
    width: limit.width,
    height: limit.height,
  };
};

const withinViewport = ({
  x,
  y,
  right,
  bottom,
  width,
  height,
}: Awaited<ReturnType<typeof bounds>>) =>
  x >= 0 && y >= 0 && right <= width && bottom <= height;

const tooltipOf = (badge: Locator) => badge.locator("..").getByRole("tooltip");

test("Eternal gear tooltips are fully readable and keep keyboard focus in landscape", async ({
  page,
}, info) => {
  const gear = await startEternal(page);
  const clipped = [];
  const badges = await gear.all();
  await gear.first().focus();
  for (const [index, badge] of badges.entries()) {
    if (index > 0) await page.keyboard.press("Tab");
    await expect(badge).toBeFocused();
    const tooltip = tooltipOf(badge);
    await expect(tooltip).toBeVisible();
    const box = await bounds(page, tooltip);
    if (!withinViewport(box)) {
      clipped.push({ name: await badge.getAttribute("aria-label"), ...box });
    }
  }
  expect(clipped).toEqual([]);
  await page.screenshot({
    path: info.outputPath("eternal-tooltip-landscape.png"),
  });

  // A focused tooltip adjusts to a new viewport without a fresh focus event.
  const last = gear.last();
  await page.setViewportSize({ width: 420, height: 280 });
  await expect(last).toBeFocused();
  await expect
    .poll(async () => withinViewport(await bounds(page, tooltipOf(last))))
    .toBe(true);
});

test("A mouse-opened Eternal gear tooltip stays in view and hides on pointer exit", async ({
  page,
}) => {
  const gear = await startEternal(page);
  const badge = gear.last();
  await badge.hover();
  const tooltip = tooltipOf(badge);
  await expect(tooltip).toBeVisible();
  expect(withinViewport(await bounds(page, tooltip))).toBe(true);
  await page.mouse.move(0, 0);
  await expect(tooltip).toBeHidden();
});
