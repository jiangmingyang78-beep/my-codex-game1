import { launchAdventure } from "./launch";
import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("Eternal crafting only describes the arena and pauses its combat clock", async ({
  page,
}) => {
  await page.goto("/");
  await launchAdventure(page);
  await page.locator('[data-ocid="title.eternal_button"]').click();
  await button(page, "Start fighting").click();

  const clock = page.locator("[data-hud-clock]");
  await expect(clock).toContainText(/Survived 00:\d{2}/);
  const prompt = page
    .getByRole("button", { name: /Campfire: craft(?: and upgrade)?$/i })
    .filter({ has: page.locator("kbd") });
  if (!(await prompt.isVisible())) {
    await page.keyboard.down("w");
    try {
      await expect(prompt).toBeVisible({ timeout: 10_000 });
    } finally {
      await page.keyboard.up("w");
    }
  }
  const panel = page.getByRole("dialog", { name: "Campfire crafting" });
  await page.keyboard.down("e");
  try {
    await expect(panel).toBeVisible({ timeout: 10_000 });
  } finally {
    await page.keyboard.up("e");
  }
  await expect(panel.getByText("Combat paused.", { exact: true })).toBeVisible({
    timeout: 2500,
  });
  await expect(panel.getByText(/Campfire level 3 \/ 3/)).toBeVisible();
  await expect(panel.getByText(/Unlit fire stations/)).toHaveCount(0);
  await expect(panel.getByText(/scrap mill fire/)).toHaveCount(0);
  const before = await clock.textContent();
  await page.waitForTimeout(1800);
  await expect(clock).toHaveText(before ?? "");
  await panel.getByRole("button", { name: "Close" }).click();
  await expect(panel).toBeHidden();
  await expect(clock).not.toHaveText(before ?? "", { timeout: 9000 });
  await expect(prompt).toHaveAccessibleName(/Arena campfire: craft$/i);
  await prompt.click();
  await expect(panel).toBeVisible();
});

test("Adventure still shows fire-station counts at its upgradeable campfire", async ({
  page,
}) => {
  await restore(page, { camp: 1, hero: { x: 264, y: 408 } });
  const prompt = page.getByRole("button", {
    name: /Campfire: craft and upgrade$/i,
  });
  await prompt.click();
  const panel = page.getByRole("dialog", { name: "Campfire crafting" });
  await expect(panel).toBeVisible();
  await expect(panel.getByText(/Campfire level 1 \/ 3/)).toBeVisible();
  await expect(
    panel.getByText(/Relay Braziers 0.*Unlit fire stations [1-9]/),
  ).toBeVisible();
  await expect(panel.getByText("Combat paused.", { exact: true })).toHaveCount(
    0,
  );
});
