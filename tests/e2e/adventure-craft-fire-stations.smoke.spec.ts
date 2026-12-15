import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

for (const open of [0, 1]) {
  test("Crafting explains the next fire-station step when " +
    open +
    " remain unlit", async ({ page }) => {
    const sockets = ["old_mill_relay", "deep_woods_relay", "ice_gorge_relay"];
    await restore(page, {
      camp: 3,
      hero: { x: 264, y: 408 },
      inventory: { relay_kit: 1 },
      changes: Object.fromEntries(
        sockets.slice(open).map((id) => [id, { opened: false, lit: true }]),
      ),
    });
    const before = await page.evaluate(() =>
      localStorage.getItem("emberwood-torch:run:v1"),
    );
    await button(page, "Campfire: Craft").click();
    const panel = page.getByRole("dialog", { name: "Campfire crafting" });
    await expect(
      panel.getByText(
        "Campfire level 3 / 3 · Relay Braziers 1 · Unlit fire stations " + open,
      ),
    ).toBeVisible();
    await expect(
      panel.getByText(
        open
          ? "Game paused. Use a Relay Brazier at an unlit fire station."
          : "Game paused. All fire stations are lit.",
        { exact: true },
      ),
    ).toBeVisible({ timeout: 2500 });
    if (!open)
      await expect(
        panel.getByText(/Use a Relay Brazier at an unlit fire station/),
      ).toHaveCount(0);
    await panel.getByRole("button", { name: "Close" }).click();
    expect(
      await page.evaluate(() => localStorage.getItem("emberwood-torch:run:v1")),
    ).toBe(before);
  });
}
