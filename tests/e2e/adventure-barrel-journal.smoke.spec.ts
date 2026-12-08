import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("The wreck journal shows the real resin barrel reach before use", async ({
  page,
}) => {
  await restore(page, {
    camp: 2,
    weather: "clear",
    elapsed: 0,
    hero: { x: 488, y: 1160, light: 100, invulnerableSec: 45 },
  });
  const barrel = page.getByRole("button", {
    name: /Detonate the resin barrel/i,
  });
  await expect(barrel).toBeVisible({ timeout: 15_000 });
  const journal = page
    .getByRole("region", { name: "Pause menu" })
    .getByText("Current region", { exact: true });
  await button(page, "Pause").click();
  await journal.click();
  await expect(
    journal
      .locator("..")
      .getByRole("heading", { name: "Ashen Trade Route Wreck" }),
  ).toBeVisible();
  await expect(
    journal
      .locator("..")
      .getByText(
        "Resin barrels hit enemies within 2.5 tiles. Watch for burning ground.",
        { exact: true },
      ),
  ).toBeVisible();

  await button(page, "Resume").click();
  await barrel.click();
  await expect(barrel).toHaveCount(0);
  await button(page, "Pause").click();
  await button(page, "Save progress").click();
  await expect
    .poll(() =>
      page.evaluate(() => {
        const key = "emberwood-torch:run:v1";
        const save = JSON.parse(localStorage.getItem(key) ?? "null");
        return save?.state.changesByObjectId.burnt_caravan_barrel_1?.opened;
      }),
    )
    .toBe(true);
});
