import { launchAdventure } from "./launch";
import { button } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";
import { holdKey } from "./hold-key";

// On Windows, tracing the live WebGL page can block even after the locator
// resolves. Keep the action trace and the separate failure screenshot.
if (process.platform === "win32" && process.env.E2E_TARGET === "smoke" &&
    !["firefox", "webkit"].includes(process.env.E2E_BROWSER ?? "")) {
  test.use({ trace: { mode: "retain-on-failure", screenshots: false, snapshots: false } });
}

test("DEV tape export, import and seek reproduce the displayed live tick", async ({ page }) => {
  test.setTimeout(135_000);
  const ink = page.locator("[data-hud-ink]");
  await test.step("Start Adventure and wait for the run HUD", async () => {
    await page.goto("/");
    await launchAdventure(page);
    await button(page, "New Game").click();
    await expect(page.locator("canvas[data-test-webgl=ready]")).toBeVisible({ timeout: 30_000 });
    await expect(ink).toContainText("0 · Natural", { timeout: 30_000 });
  }, { timeout: 90_000 });
  await page.keyboard.down("KeyD");
  try {
    await holdKey(page, "KeyC", () => expect(ink).toContainText("1 · Faded Verdant"));
  } finally {
    await page.keyboard.up("KeyD");
  }
  await button(page, "Open the debug panel for DeV").click();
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
  await expect(status).toHaveText(end, { timeout: 15_000 });
  await panel.getByLabel("Target tick").fill("1");
  await panel.getByText("Seek to tick").click();
  await expect(status).toContainText("Tick 1 ·");
});
