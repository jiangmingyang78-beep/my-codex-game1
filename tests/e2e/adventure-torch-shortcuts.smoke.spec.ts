import { launchAdventure } from "./launch";
import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

const hint = "Press the same torch key again to return to normal light.";

test("Adventure controls explain that the torch key switches back", async ({
  page,
}) => {
  test.setTimeout(60_000);
  await restore(page, {
    elapsed: 30,
    weather: "clear",
    hero: { light: 65, x: 472, y: 408 },
  });

  const torch = page
    .locator("[data-hud-stat-label]")
    .filter({ hasText: /^Torch \d+/ });
  await expect(torch).toHaveText("Torch 65", { timeout: 18000 });
  const dim = page.getByText("Dimmed (G)", { exact: true });
  const flare = page.getByText(/^Flare \(F\) · Up to \d+ s$/);
  await page.keyboard.press("g");
  await expect(dim).toBeVisible();
  await page.keyboard.press("g");
  await expect(dim).toHaveCount(0);
  await page.keyboard.press("f");
  await expect(flare).toBeVisible();
  await page.keyboard.press("f");
  await expect(flare).toHaveCount(0);
  // A full three-second flare spends 15 fuel; canceling early keeps more.
  expect(Number((await torch.innerText()).match(/\d+/)?.[0])).toBeGreaterThan(
    53,
  );

  await button(page, "Pause").click();
  await page.getByText("Controls", { exact: true }).click();
  await expect(
    page.getByText("Flare the torch", { exact: true }),
  ).toBeVisible();
  await expect(page.getByText("Dim the torch", { exact: true })).toBeVisible();
  await expect(page.getByText(hint, { exact: true })).toBeVisible({
    timeout: 2500,
  });
});

test("Eternal controls omit the Adventure torch shortcuts", async ({
  page,
}) => {
  await page.goto("/");
  await launchAdventure(page);
  await page.locator('[data-ocid="title.eternal_button"]').click();
  await button(page, "Start fighting").click();
  await button(page, "Pause").click();
  await page.getByText("Controls", { exact: true }).click();
  await expect(
    page.getByText("WASD / Arrow keys", { exact: true }),
  ).toBeVisible();
  await expect(page.getByText("Flare the torch", { exact: true })).toHaveCount(
    0,
  );
  await expect(page.getByText(hint, { exact: true })).toHaveCount(0);
});
