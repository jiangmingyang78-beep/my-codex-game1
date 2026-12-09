import { adventure, button } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";
import { holdKey } from "./hold-key";

test("DEV tape export, import and seek reproduce the displayed live tick", async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto("/");
  await adventure(page).click();
  await button(page, "New Game").click();
  await expect(page.locator("canvas[data-test-webgl=ready]")).toBeVisible();
  const ink = page.locator("[data-hud-ink]");
  await expect(ink).toContainText("0 · Natural");
  await page.keyboard.down("KeyD");
  try {
    await holdKey(page, "KeyC", () => expect(ink).toContainText("1 · Faded Verdant"));
  } finally {
    await page.keyboard.up("KeyD");
  }
  await page.keyboard.press("Backquote");
  const panel = page.getByRole("group", { name: "Command tape" });
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    panel.getByText("Export tape JSON").click(),
  ]);
  const status = panel.locator("output");
  const end = await status.innerText();
  expect(end).toMatch(/^Tick [1-9]\d* .* [0-9a-f]{8}$/);
  await panel.getByLabel("Target tick").fill("0");
  await panel.getByText("Seek to tick").click();
  await expect(status).toContainText("Tick 0 ·");
  const [chooser] = await Promise.all([
    page.waitForEvent("filechooser"),
    panel.getByText("Import and replay").click(),
  ]);
  await chooser.setFiles((await download.path())!);
  await expect(status).toHaveText(end);
  await panel.getByLabel("Target tick").fill("1");
  await panel.getByText("Seek to tick").click();
  await expect(status).toContainText("Tick 1 ·");
});
