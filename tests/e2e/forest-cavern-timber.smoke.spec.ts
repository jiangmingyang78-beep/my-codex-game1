import { expect, test } from "./browser-fixture";

const slot = "emberwood:forest-edge:v1";

test("Cavern timber reports the amount recovered and cannot be gathered twice", async ({
  page,
}) => {
  await page.goto("/forest-edge.html");
  await expect(
    page.getByRole("region", { name: "Expedition map" }),
  ).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByText("Progress saved on this device.")).toBeVisible();
  const wood = await page.evaluate((slot) => {
    const state = JSON.parse(localStorage.getItem(slot)!);
    Object.assign(state, {
      day: 4,
      minute: 480,
      player: { x: 30, y: 20 },
      night: null,
    });
    localStorage.setItem(slot, JSON.stringify(state));
    return state.wood;
  }, slot);
  await page.reload();
  await page
    .getByRole("button", { name: "Enter through the exposed arch" })
    .click();
  const timber = page.getByRole("button", {
    name: "Bundled timber",
    exact: true,
  });
  await expect(timber).toHaveAccessibleDescription("2 wood available");
  await timber.click();
  const gather = page.getByRole("button", { name: /Gather bundled timber/ });
  await expect(gather).toContainText("2 wood");
  await gather.click();
  await expect(
    page.getByText("You recovered 2 wood from the exposed mud.", {
      exact: true,
    }),
  ).toBeVisible();
  const storedWood = () =>
    page.evaluate((slot) => JSON.parse(localStorage.getItem(slot)!).wood, slot);
  expect(await storedWood()).toBe(wood + 2);
  await expect(gather).toHaveCount(0);
  await expect(timber).toHaveAccessibleDescription("Timber already gathered");
  await page.reload();
  await expect(page.getByText("Underriver Cavern · Mud floor")).toBeVisible();
  await expect(timber).toHaveAccessibleDescription("Timber already gathered");
  await expect(gather).toHaveCount(0);
  expect(await storedWood()).toBe(wood + 2);
});
