import { expect, test } from "./browser-fixture";

test("field notes describe age in text and still navigate to the original landmark", async ({
  page,
}) => {
  await page.clock.install();
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 100));
  await page.goto("/forest-edge.html");
  await page.getByText("River landmarks", { exact: true }).click();
  await page
    .getByRole("navigation", { name: "Walk to a river landmark" })
    .getByRole("button", { name: "Reed Weir", exact: true })
    .click();
  await page.clock.runFor(5500);
  const inspect = page.getByRole("button", { name: "Inspect the reed weir" });
  await expect(inspect).toBeVisible({ timeout: 15_000 });
  await inspect.click();
  await page.getByText("Hand-drawn maps", { exact: true }).click();
  const notes = page.getByRole("navigation", { name: "Walk to a field note" });
  const note = notes.getByRole("button", { name: /^Reed Weir Day 1/ });
  await expect(note).toBeVisible();
  await expect(note).not.toContainText("May be out of date");

  await page.getByRole("button", { name: "Cabin", exact: true }).click();
  await page.clock.runFor(5500);
  await page
    .getByRole("button", { name: "Wait at the cabin until dusk" })
    .click();
  await expect(note).toContainText("May be out of date");
  await expect(note).toHaveAttribute("aria-pressed", "false");
  await note.press("Enter");
  await expect(note).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Cabin", exact: true }).click();
  await expect(note).toHaveAttribute("aria-pressed", "false");
  await note.click();
  await expect(note).toHaveAttribute("aria-pressed", "true");
  await page.clock.runFor(5500);
  await expect(note).toHaveAttribute("aria-pressed", "false");
  await expect(inspect).toBeVisible({ timeout: 15_000 });
  await inspect.click();
  await expect(note).not.toContainText("May be out of date");
  const timestamp = note.locator("small");
  const text = await timestamp.innerText();
  await page.reload();
  await page.getByText("Hand-drawn maps", { exact: true }).click();
  await expect(timestamp).toHaveText(text);
});
