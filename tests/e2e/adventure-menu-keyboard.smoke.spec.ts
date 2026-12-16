import { launchAdventure } from "./launch";
import { button } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("Opening pause puts keyboard focus in the menu and excludes HUD controls", async ({
  page,
}) => {
  await page.goto("/");
  await launchAdventure(page);
  await button(page, "New Game").click();
  const pause = page.locator('button[aria-label="Pause"]');
  await pause.click();
  const panel = page.getByRole("region", { name: "Pause menu" });
  await expect(panel.getByRole("button", { name: "Resume" })).toBeFocused();
  await pause.evaluate((element) => element.focus());
  await expect(panel.getByRole("button", { name: "Resume" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();
  await expect(pause).toBeVisible();
});

test("Import review focuses Cancel first and gives focus back when cancelled", async ({
  page,
}) => {
  await page.goto("/");
  await launchAdventure(page);
  const enterImport = button(page, "Import Save");
  await enterImport.focus();
  const chooser = page.waitForEvent("filechooser");
  await page.keyboard.press("Enter");
  await (await chooser).setFiles({
    name: "disposable-backup.json",
    mimeType: "application/json",
    buffer: Buffer.from("{}"),
  });
  await expect(button(page, "Confirm Import")).toBeVisible();
  await expect(button(page, "Cancel")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(button(page, "Confirm Import")).toBeHidden();
  await expect(enterImport).toBeFocused();
  await expect(button(page, "Export Save")).toBeDisabled();
});

test("Rejected Adventure import returns focus for a keyboard retry", async ({
  page,
}) => {
  await page.goto("/");
  await launchAdventure(page);
  const trigger = button(page, "Import Save");
  const chooser = page.waitForEvent("filechooser");
  await trigger.click();
  await (await chooser).setFiles({
    name: "malformed-test-backup.json",
    mimeType: "application/json",
    buffer: Buffer.from("{"),
  });
  await button(page, "Confirm Import").click();
  await expect(page.getByRole("status")).toHaveText(/valid Adventure save/);
  await expect(trigger).toBeFocused();
  await expect(button(page, "Continue Game")).toBeDisabled();

  const retry = page.waitForEvent("filechooser");
  await page.keyboard.press("Enter");
  await (await retry).setFiles([]);
  await expect(button(page, "Confirm Import")).toBeHidden();
});

test.describe("Eternal touch settings", () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

  test("Eternal players can change and retain the movement side and disable touch controls", async ({
    page,
  }) => {
    await page.goto("/");
    await launchAdventure(page);
    await page.locator('[data-ocid="title.eternal_button"]').tap();
    await button(page, "Start fighting").tap();
    const touch = page.locator("[data-adventure-touch]");
    const movement = button(page, "Move right");
    await expect(movement).toBeVisible();
    const leftBox = await movement.boundingBox();
    await button(page, "Pause").tap();
    await page.getByText("Controls", { exact: true }).tap();
    await page.getByLabel("Movement side").selectOption("right");
    await button(page, "Resume").tap();
    await expect(touch).toHaveAttribute("data-movement-side", "right");
    const rightBox = await movement.boundingBox();
    expect(rightBox!.x - leftBox!.x).toBeGreaterThan(100);
    await button(page, "Pause").tap();
    await page.getByText("Controls", { exact: true }).tap();
    await page.getByLabel("Touch controls").selectOption("off");
    await button(page, "Resume").tap();
    await expect(touch).toHaveCount(0);
    await expect(movement).toBeHidden();
    await page.reload();
    await launchAdventure(page);
    await page.locator('[data-ocid="title.eternal_button"]').tap();
    await button(page, "Start fighting").tap();
    await expect(touch).toHaveCount(0);
    await button(page, "Pause").tap();
    await page.getByText("Controls", { exact: true }).tap();
    await page.getByLabel("Touch controls").selectOption("on");
    await button(page, "Resume").tap();
    await expect(touch).toHaveAttribute("data-movement-side", "right");
  });
});
