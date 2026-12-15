import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("Lookup follows the item now under a stationary pointer after resizing", async ({
  page,
}) => {
  await page.setViewportSize({ width: 900, height: 660 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await restore(page, {
    elapsed: 24,
    weather: "clear",
    hero: { hp: 6, light: 100, invulnerableSec: 35 },
    inventory: { berry: 3, ration: 2 },
  });
  const hud = page.locator("[data-hud-ink]");
  await expect(hud).toContainText("Natural");
  for (const name of [
    "Faded Verdant",
    "Severed Azure",
    "Snuffed Crimson",
    "Return to Ink",
  ]) {
    const label = hud.getByText(new RegExp(name));
    await expect
      .poll(
        async () => {
          if (await label.isVisible()) return true;
          await page.keyboard.press("c");
          return label.isVisible();
        },
        { timeout: 9000, intervals: [120] },
      )
      .toBe(true);
  }
  await page.keyboard.press("z");
  await expect(hud.getByText("Cinnabar Seal", { exact: true })).toBeVisible();

  const hotbar = page.locator("[data-hud-hotbar]");
  const berries = hotbar.locator('[data-lookup-item="berry"]');
  const ration = hotbar.locator('[data-lookup-item="ration"]');
  const berryBox = await berries.boundingBox();
  const rationBox = await ration.boundingBox();
  if (!berryBox || !rationBox) throw new Error("Missing quick slot boxes");
  const point = {
    x: berryBox.x + berryBox.width / 2,
    y: berryBox.y + berryBox.height / 2,
  };
  const hit = () =>
    page.evaluate(
      ({ x, y }) =>
        document
          .elementFromPoint(x, y)
          ?.closest("[data-lookup-item]")
          ?.getAttribute("data-lookup-item") ?? null,
      point,
    );
  await page.mouse.move(point.x, point.y);
  const pause = button(page, "Pause");
  await pause.focus();
  await expect.poll(hit).toBe("berry");
  const original = await berries.elementHandle();
  const width = Math.round(
    900 - 2 * (rationBox.x + rationBox.width / 2 - point.x),
  );
  await page.setViewportSize({ width, height: 660 });
  await expect.poll(hit).toBe("ration");
  await expect
    .poll(() => original.evaluate((node) => node.isConnected))
    .toBe(true);
  await expect(pause).toBeFocused();

  const dialog = page.getByRole("dialog", { name: "Item lookup" });
  await page.keyboard.press("u");
  await expect(dialog.getByRole("heading")).toHaveText("Baked Berry Cake");
  await expect(dialog.getByRole("button", { name: /^Uses/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.keyboard.press("r");
  await expect(dialog.getByRole("heading")).toHaveText("Baked Berry Cake");
  await expect(
    dialog.getByRole("button", { name: /^How to obtain/ }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Escape");
  await expect(pause).toBeFocused();

  await page.setViewportSize({ width, height: 810 });
  await expect.poll(hit).toBeNull();
  await page.keyboard.press("r");
  await expect(page.locator("[data-hud-clock]")).toContainText("Night 1");
  await expect(dialog).toBeHidden();
});
