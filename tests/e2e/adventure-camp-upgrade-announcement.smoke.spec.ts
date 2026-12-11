import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("Campfire upgrades keep the specific Level 2 and Level 3 receipts in the feedback lane", async ({
  page,
}) => {
  await restore(page, {
    camp: 1,
    hero: { x: 264, y: 408 },
    inventory: { wood: 12, stone: 8, ingot: 1 },
  });
  await page.evaluate(() => {
    const factory = Reflect.get(window, "Phaser").GameObjects.GameObjectFactory
      .prototype;
    const text = factory.text;
    const labels: [string, number][] = [];
    Reflect.set(window, "g120UpgradeLabels", labels);
    factory.text = function (...args: unknown[]) {
      if (
        /^(Campfire upgraded to Level|Crafted: Upgrade Campfire to Level)/.test(
          String(args[2]),
        )
      )
        labels.push([String(args[2]), performance.now()]);
      return text.apply(this, args);
    };
  });
  await button(page, "Campfire: Craft").click();
  const panel = page.getByRole("dialog", { name: "Campfire crafting" });
  await panel.getByRole("searchbox").fill("Upgrade Campfire");
  const card = (level: number) =>
    panel
      .getByRole("listitem")
      .filter({
        has: page.getByRole("heading", {
          name: new RegExp(`^Upgrade Campfire to Level ${level}`),
        }),
      })
      .getByRole("button", { name: "Craft", exact: true });

  const marks = () =>
    page.evaluate(() =>
      (Reflect.get(window, "g120UpgradeLabels") as [string, number][]).map(
        ([label]) => label,
      ),
    );
  const before = "Campfire upgraded to Level 2. The light reaches farther.";
  const after = "Campfire upgraded to Level 3. The light reaches farther.";
  const pristine = Boolean(process.env.EMBERWOOD_UPGRADE_PRISTINE);
  await card(2).click();
  await expect(panel.getByText(/^Campfire level 2 \/ 3/)).toBeVisible();
  await expect
    .poll(marks)
    .toEqual(
      pristine ? [before, "Crafted: Upgrade Campfire to Level 2"] : [before],
    );
  await card(3).click();
  await expect(panel.getByText(/^Campfire level 3 \/ 3/)).toBeVisible();
  await expect
    .poll(marks)
    .toEqual(
      pristine
        ? [
            before,
            "Crafted: Upgrade Campfire to Level 2",
            after,
            "Crafted: Upgrade Campfire to Level 3",
          ]
        : [before, after],
    );
  const elapsed = await page.evaluate((lastLevel) => {
    const labels: [string, number][] = Reflect.get(window, "g120UpgradeLabels");
    return labels.find(([label]) => label === lastLevel)![1] - labels[0][1];
  }, after);
  expect(elapsed).toBeLessThan(1500);
});
