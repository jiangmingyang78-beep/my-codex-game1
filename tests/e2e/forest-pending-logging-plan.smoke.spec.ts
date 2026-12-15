import { expect, test } from "./browser-fixture";

test("logging shows the pending plan and clears it when replaced or completed", async ({
  page,
}) => {
  const key = "emberwood:forest-edge:v1";
  await page.clock.install();
  await page.goto("/forest-edge.html");
  await expect(
    page.getByRole("region", { name: "Expedition map" }),
  ).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await page.clock.runFor(1100);
  await expect(page.getByText("Progress saved on this device.")).toBeVisible();
  await page.goto("/env.json");
  const startingWood = await page.evaluate((key) => {
    const state = JSON.parse(localStorage.getItem(key)!);
    state.player = { x: 27, y: 16 };
    localStorage.setItem(key, JSON.stringify(state));
    return state.wood;
  }, key);
  await page.goto("/forest-edge.html");
  const side = page.getByRole("button", { name: /Cut a side opening/ });
  const windowPlan = page.getByRole("button", {
    name: /Clear a forest window/,
  });
  const cabin = page.getByRole("button", { name: "Cabin", exact: true });
  const receipt = page.getByRole("status", { name: "Pending logging plan" });
  await expect(side).toBeVisible();
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 500));

  await side.focus();
  await page.keyboard.press("Enter");
  await expect(receipt).toHaveText("Walking to the stump: Cut a side opening.");
  await expect(side).toHaveAttribute("aria-pressed", "false");
  await windowPlan.click();
  await expect(receipt).toHaveText(
    "Walking to the stump: Clear a forest window.",
  );

  await cabin.click();
  await expect(receipt).toBeEmpty();
  const before = await page.evaluate(
    (key) => JSON.parse(localStorage.getItem(key)!),
    key,
  );
  expect(before.wood).toBe(startingWood);
  expect(before.cuts.every((cut: number) => cut === 0)).toBe(true);

  await side.click();
  await page.clock.runFor(6000);
  await expect(receipt).toBeEmpty();
  await expect(side).toHaveAttribute("aria-pressed", "true");
  const after = await page.evaluate(
    (key) => JSON.parse(localStorage.getItem(key)!),
    key,
  );
  expect(after.wood).toBe(startingWood + 4);
  expect(after.plan).toBe("side");

  await page.reload();
  await expect(receipt).toBeEmpty();
  await expect(side).toHaveAttribute("aria-pressed", "true");
});
