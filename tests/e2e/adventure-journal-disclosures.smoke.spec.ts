import { launchAdventure } from "./launch";
import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("the pause journal remembers disclosures for this Adventure, not after returning to title", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const key = "emberwood-torch:meta:v1";
    if (!localStorage.getItem(key)) {
      localStorage.setItem(
        key,
        JSON.stringify({ schemaVersion: 1, notes: ["first_ember_seal"] }),
      );
    }
  });
  await restore(page, { inventory: { wood: 8 } });
  const pause = button(page, "Pause");
  const menu = page.getByRole("dialog", { name: "Paused" });
  const inventory = menu.locator("summary").filter({ hasText: /^Inventory$/ });
  const notes = menu
    .locator("summary")
    .filter({ hasText: /^Camp notes \(1\)$/ });
  const note = menu
    .locator("summary")
    .filter({ hasText: /^The Ember Seal's Warmth$/ });
  const materials = menu.getByRole("heading", { name: "Materials" });
  const body = menu.getByText(/The Mill Spider pauses/);

  await pause.click();
  await inventory.press("Enter");
  await notes.press("Space");
  await note.press("Enter");
  await expect(materials).toBeVisible();
  await expect(body).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(menu).toHaveCount(0);

  await pause.click();
  await expect(materials).toBeVisible();
  await expect(body).toBeVisible();
  await inventory.click();
  await expect(materials).toBeHidden();
  await button(page, "Resume").click();
  await pause.click();
  await expect(materials).toBeHidden();
  await expect(body).toBeVisible();

  await button(page, "Return to title").click();
  await launchAdventure(page);
  await button(page, "Continue Game").click();
  await pause.click();
  await expect(notes).toBeVisible();
  await expect(materials).toBeHidden();
  await expect(note).toBeHidden();
  await notes.click();
  await expect(note).toBeVisible();
  await expect(body).toBeHidden();
});
