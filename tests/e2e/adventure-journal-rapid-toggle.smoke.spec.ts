import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("Adventure remembers a camp note activation even when pause closes immediately", async ({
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
  const menu = page.getByRole("dialog", { name: "Paused" });
  const pause = button(page, "Pause");
  const notes = menu
    .locator("summary")
    .filter({ hasText: /^Camp notes \(1\)$/ });
  const note = menu
    .locator("summary")
    .filter({ hasText: /^The Ember Seal's Warmth$/ });
  const text = menu.getByText(/The Mill Spider pauses/);

  await pause.click();
  await notes.press("Space");
  await expect(note).toBeVisible();
  await expect(text).toBeHidden();

  const activateAndResume = () =>
    note.evaluate((summary: HTMLElement) => {
      const dialog = summary.closest("dialog");
      const resume = [...(dialog?.querySelectorAll("button") ?? [])].find(
        (candidate) => candidate.textContent?.trim() === "Resume",
      );
      if (!resume) throw new Error("Missing Resume button");
      summary.click();
      resume.click();
    });

  await activateAndResume();
  await expect(menu).toHaveCount(0);
  await pause.click();
  await expect(text).toBeVisible();
  await activateAndResume();
  await expect(menu).toHaveCount(0);
  await pause.click();
  await expect(note).toBeVisible();
  await expect(text).toBeHidden();
});
