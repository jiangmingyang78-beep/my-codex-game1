import { expect, test } from "./browser-fixture";

const slot = "emberwood:forest-edge:v1";

test("Forest Edge explains what restarting replaces before asking for confirmation", async ({
  page,
}) => {
  await page.goto("/forest-edge.html");
  await expect(
    page.getByRole("region", { name: "Expedition map" }),
  ).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByText("Progress saved on this device.")).toBeVisible();
  const read = () => page.evaluate((key) => localStorage.getItem(key), slot);
  const saved = await read();
  expect(saved).not.toBeNull();

  const open = page.getByRole("button", { name: "Restart", exact: true });
  const dialog = page.getByRole("dialog", { name: "Restart the expedition?" });
  await open.press("Enter");
  await expect(dialog).toHaveAccessibleDescription(
    "This replaces your Forest Edge progress on this device.",
  );
  await expect(
    dialog.getByRole("button", { name: "Keep playing" }),
  ).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(dialog).toBeHidden();
  await expect(open).toBeFocused();
  expect(await read()).toBe(saved);

  await open.press("Enter");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  expect(await read()).toBe(saved);

  await open.press("Enter");
  await dialog
    .getByRole("button", { name: "Restart expedition" })
    .press("Enter");
  await expect(dialog).toBeHidden();
  await expect(page.locator(".forest-clock")).toContainText("08:00");
  await expect
    .poll(async () => JSON.parse((await read()) ?? "{}").minute)
    .toBe(480);
});
