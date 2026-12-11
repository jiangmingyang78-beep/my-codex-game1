import { expect, test } from "./browser-fixture";

test("Cave arrival guidance keeps updating during a stationary real night", async ({
  page,
}) => {
  const slot = "emberwood:forest-edge:v1";
  await page.clock.install();
  await page.goto("/forest-edge.html");
  await page.getByRole("button", { name: "Cabin", exact: true }).click();
  await page
    .getByRole("button", { name: "Wait at the cabin until dusk" })
    .click();
  await expect(page.getByText(/Day 1 · .* · Night/)).toBeVisible();
  await page.evaluate((slot) => {
    const raw = localStorage.getItem(slot);
    if (!raw) throw new Error("Missing Forest Edge checkpoint");
    const state = JSON.parse(raw);
    state.water.chamber.known = true;
    localStorage.setItem(slot, JSON.stringify(state));
  }, slot);
  await page.reload();
  const low = page.getByRole("button", {
    name: "Underriver Gate",
    exact: true,
  });
  const high = page.getByRole("button", {
    name: "High-bank Well",
    exact: true,
  });
  await expect(low).toContainText("Arch flooded");
  await expect(high).toContainText("Need rope or roots");
  const read = () =>
    page.evaluate((slot) => {
      const { player, minute } = JSON.parse(localStorage.getItem(slot)!);
      return { player, minute };
    }, slot);
  const before = await read();
  const [firstLow, firstHigh] = await Promise.all([
    low.textContent(),
    high.textContent(),
  ]);
  await page.clock.runFor(19_600);
  await expect(low).not.toHaveText(firstLow!);
  await expect(high).not.toHaveText(firstHigh!);
  const after = await read();
  expect(after.player).toEqual(before.player);
  expect(after.minute).toBeGreaterThan(before.minute);
  await high.click();
  await expect(high).toHaveAttribute("aria-pressed", "true");
});
