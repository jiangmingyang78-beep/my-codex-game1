import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

for (const stationLit of [false, true]) {
  test(`Relay Brazier crafting explains its ${stationLit ? "station" : "pack"} limit after purchase`, async ({
    page,
  }) => {
    const changes: Record<string, { opened: boolean; lit: boolean }> =
      stationLit ? { old_mill_relay: { opened: false, lit: true } } : {};
    await restore(page, {
      camp: 2,
      hero: { x: 264, y: 408 },
      recipes: ["make_relay"],
      inventory: { relay_kit: 1, wood: 6, stone: 4, ingot: 2 },
      changes,
    });
    await button(page, "Campfire: Craft").click();
    const panel = page.getByRole("dialog", { name: "Campfire crafting" });
    await panel.getByRole("searchbox").fill("Relay Brazier");
    const row = panel.getByRole("listitem").filter({
      has: page.getByRole("heading", { name: "Build a Relay Brazier" }),
    });
    const craft = row.getByRole("button", { name: "Craft", exact: true });
    const stations = stationLit ? 2 : 3;
    const counts = (kits: number) =>
      panel.getByText(
        `Campfire level 2 / 3 · Relay Braziers ${kits} · Unlit fire stations ${stations}`,
        {
          exact: true,
        },
      );
    await expect(counts(1)).toBeVisible();
    await expect(craft).toBeEnabled();
    await craft.click();
    await expect(counts(2)).toBeVisible();
    await expect(craft).toBeDisabled();
    await expect(
      row.getByText(
        stationLit
          ? "You already carry a Relay Brazier for every unlit fire station."
          : "Your pack holds up to 2 Relay Braziers. Use one at a fire station first.",
        { exact: true },
      ),
    ).toBeVisible();

    await panel.getByRole("button", { name: "Close" }).click();
    await button(page, "Pause").click();
    await button(page, "Save progress").click();
    await expect(
      page.getByText("Progress saved.", { exact: true }),
    ).toBeVisible();
    const stock = await page.evaluate(() => {
      const raw = localStorage.getItem("emberwood-torch:run:v1");
      if (!raw) throw new Error("Missing Adventure save");
      const { relay_kit, wood, stone, ingot } = JSON.parse(raw).state.inventory;
      return [relay_kit, wood, stone, ingot];
    });
    expect(stock).toEqual([2, 3, 2, 1]);
  });
}
