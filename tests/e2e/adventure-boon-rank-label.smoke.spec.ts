import { launchAdventure } from "./launch";
import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

const key = "emberwood-torch:run:v1";

test("Adventure Boon cards distinguish learning from upgrading and store the expected ranks", async ({
  page,
}) => {
  await restore(page, { elapsed: 81 }, false);
  const fixture = await page.evaluate((saveKey) => {
    const save = JSON.parse(localStorage.getItem(saveKey) ?? "{}");
    const ids = ["long_flame", "resin_edge", "steam_veil"];
    save.state.emberBoons = {
      rngState: 52,
      ranks: { long_flame: 1 },
      offers: [
        { source: "elite", ids },
        { source: "peak", ids },
      ],
    };
    return JSON.stringify(save);
  }, key);
  const picker = page.waitForEvent("filechooser");
  await button(page, "Import Save").click();
  await (await picker).setFiles({
    name: "boon-rank-fixture.json",
    mimeType: "application/json",
    buffer: Buffer.from(fixture),
  });
  await button(page, "Replace Save").click();
  await expect(page.getByRole("status")).toHaveText(/Adventure save imported/);
  await button(page, "Continue Game").click();

  const dialog = page.getByRole("dialog", { name: "Choose an Ember Boon" });
  const longFlame = dialog.getByRole("button", { name: /Long Flame/ });
  const resinEdge = dialog.getByRole("button", { name: /Resin Edge/ });
  await expect(resinEdge).toContainText("Learn · Rank 1");
  await expect(resinEdge).toHaveAccessibleName(/Learn · Rank 1/);
  await expect(longFlame).toContainText("Upgrade · Rank 1 → 2");
  await expect(longFlame).toHaveAttribute("aria-keyshortcuts", "1");

  const clock = page.locator("[data-hud-clock]");
  const before = await clock.textContent();
  await resinEdge.click();
  await expect(
    dialog.getByText("Ambush cleared", { exact: false }),
  ).toBeVisible();
  await expect(resinEdge).toContainText("Upgrade · Rank 1 → 2");
  expect(await clock.textContent()).toBe(before);
  await page.keyboard.press("1");
  await expect(dialog).toBeHidden();

  async function ranks() {
    return page.evaluate(
      (saveKey) =>
        JSON.parse(localStorage.getItem(saveKey) ?? "{}").state?.emberBoons,
      key,
    );
  }
  await expect
    .poll(ranks)
    .toMatchObject({ ranks: { long_flame: 2, resin_edge: 1 }, offers: [] });
  await page.reload();
  await launchAdventure(page);
  await button(page, "Continue Game").click();
  await expect(button(page, "Pause")).toBeVisible();
  await expect(dialog).toBeHidden();
  expect(await ranks()).toMatchObject({
    ranks: { long_flame: 2, resin_edge: 1 },
    offers: [],
  });
});
