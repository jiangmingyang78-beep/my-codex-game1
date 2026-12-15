import { expect, test } from "./browser-fixture";

test("Forest Edge stops a queued walk without moving or spending another step", async ({
  page,
}) => {
  await page.clock.install();
  await page.goto("/forest-edge.html");
  const look = page.getByRole("button", { name: "Lookout", exact: true });
  const home = page.getByRole("button", { name: "Cabin", exact: true });
  const stop = page.getByRole("button", {
    name: "Stop auto-walk",
    exact: true,
  });
  const clock = page.locator(".forest-clock > span").first();
  await expect(look).toBeVisible();
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 500));
  await expect(stop).toBeDisabled();
  await expect(stop).not.toHaveAttribute("aria-keyshortcuts", "Escape");

  await look.click();
  await expect(look).toHaveAttribute("aria-pressed", "true");
  await expect(stop).toBeEnabled();
  await expect(stop).toHaveAttribute("aria-keyshortcuts", "Escape");
  await page.clock.runFor(400);
  const firstStop = await clock.innerText();
  expect(firstStop).not.toContain("08:00");
  await page.keyboard.press("Escape");
  await expect(look).toHaveAttribute("aria-pressed", "false");
  await expect(stop).toBeDisabled();
  await expect(stop).not.toHaveAttribute("aria-keyshortcuts", "Escape");
  await page.clock.runFor(700);
  await expect(clock).toHaveText(firstStop);

  await home.click();
  await expect(home).toHaveAttribute("aria-pressed", "true");
  await stop.click();
  await expect(stop).toBeFocused();
  await expect(stop).toBeDisabled();
  await expect(stop).not.toHaveAttribute("aria-keyshortcuts", "Escape");
  await page.clock.runFor(700);
  await expect(clock).toHaveText(firstStop);
  await expect(home).toHaveAttribute("aria-pressed", "false");
});

test("Canceling a walk to the stump also cancels the queued logging plan", async ({
  page,
}) => {
  await page.clock.install();
  await page.goto("/forest-edge.html");
  await expect(
    page.getByRole("region", { name: "Expedition map" }),
  ).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByText("Progress saved on this device.")).toBeVisible();
  const key = "emberwood:forest-edge:v1";
  await page.evaluate((key) => {
    const state = JSON.parse(localStorage.getItem(key)!);
    state.player = { x: 27, y: 16 };
    localStorage.setItem(key, JSON.stringify(state));
  }, key);
  await page.reload();
  const plan = page.getByRole("button", { name: /Clear a forest window/ });
  const stop = page.getByRole("button", { name: "Stop auto-walk" });
  await expect(plan).toBeVisible();
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 500));
  await plan.click();
  await expect(stop).toBeEnabled();
  await expect(stop).toHaveAttribute("aria-keyshortcuts", "Escape");
  await page.keyboard.press("Escape");
  await page.clock.runFor(4_500);
  await expect(plan).toHaveAttribute("aria-pressed", "false");
  await expect(stop).toBeDisabled();
  const saved = await page.evaluate(
    (key) => JSON.parse(localStorage.getItem(key)!),
    key,
  );
  expect(saved.player).toEqual({ x: 27, y: 16 });
  expect(saved.cuts.every((cut: number) => cut === 0)).toBe(true);
});
