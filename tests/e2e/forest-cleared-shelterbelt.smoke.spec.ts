import { expect, test } from "./browser-fixture";

test("Logging plan reports missing shelter only after clearing every tree", async ({
  page,
}) => {
  await page.clock.install();
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 100));
  await page.goto("/forest-edge.html");
  const keep = page.getByRole("button", { name: /Keep the shelterbelt/ });
  await keep.click();
  await page.clock.runFor(5500);
  await expect(page.getByText(/The standing trees will shelter/)).toBeVisible();

  await page.getByRole("button", { name: /Clear a forest window/ }).click();
  await page.clock.runFor(5500);
  await expect(page.getByText(/Felled 10 trees/)).toBeVisible();
  await keep.click();
  await page.clock.runFor(1000);
  await expect(page.getByText(
    "No trees were felled. Replant at the logging stump to restore shelter.",
  )).toBeVisible();
  await expect(page.getByRole("button", { name: /Replant a shelter tree/ })).toBeVisible();

  const state = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("emberwood:forest-edge:v1")!),
  );
  expect(state.cuts.every((day: number) => day > 0)).toBe(true);
  expect(state.plan).toBe("keep");
  expect(state.wood).toBe(12);
  await page.reload();
  await expect(page.getByText(/Replant at the logging stump to restore shelter/)).toBeVisible();
});
