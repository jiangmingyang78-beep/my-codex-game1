import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test.use({ hasTouch: true, viewport: { width: 390, height: 720 } });

test("The Ink button and Controls explain how to draw a touch stroke", async ({
  page,
}) => {
  await restore(page, {});
  const ink = button(page, "Draw ink spell");
  await expect(ink).toHaveAccessibleDescription(
    "Hold until the stroke guide appears, draw without lifting, then release. Tap Ink to reshape.",
  );
  await button(page, "Pause").tap();
  const pause = page.getByRole("region", { name: "Pause menu" });
  await pause.getByText("Controls", { exact: true }).tap();
  await expect(
    pause.getByText(
      "Tap Ink to reshape. To cast a gesture, hold Ink until the stroke guide appears, draw on the map without lifting, then release.",
      { exact: true },
    ),
  ).toBeVisible();
});

test("Short narrow touch screens keep movement separate from Ink, Dash and Attack", async ({
  page,
}) => {
  await restore(page, {});
  await page.setViewportSize({ width: 320, height: 244 });
  const overlay = page.locator("[data-adventure-touch]");
  await expect(overlay).toBeVisible();
  const layout = () =>
    overlay.evaluate((root) => {
      const directions = root.querySelector(".adventure-touch-directions")!;
      const actions = root.querySelector(".adventure-touch-actions")!;
      const movement = directions.getBoundingClientRect();
      const attacks = actions.getBoundingClientRect();
      const inside = (area: DOMRect) => area.left >= 0 && area.right <= innerWidth;
      return {
        fits: inside(movement) && inside(attacks),
        separate: movement.right <= attacks.left,
        row: getComputedStyle(directions).display === "flex",
        targets: [...root.querySelectorAll("button")].map((element) => {
          const rect = element.getBoundingClientRect();
          return [rect.width, rect.height];
        }),
      };
    });
  const hitSizes = Array.from({ length: 7 }, () => [44, 44]);
  await expect.poll(layout).toEqual({
    fits: true, separate: true, row: false, targets: hitSizes,
  });
  await page.setViewportSize({ width: 390, height: 244 });
  await expect.poll(layout).toEqual({
    fits: true, separate: true, row: true, targets: hitSizes,
  });
});
