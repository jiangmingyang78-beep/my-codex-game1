import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("The fuel cue follows an active daylight Flare and returns when it ends", async ({
  page,
}) => {
  await restore(page, {
    elapsed: 32,
    weather: "clear",
    hero: { x: 472, y: 408, light: 65 },
  });
  const hud = page.locator("[data-hud-top-left]");
  const meter = hud.getByRole("meter", { name: "Torch", exact: true });
  const normal = hud.getByText("The torch stays lit during daylight", {
    exact: true,
  });
  const active = hud.getByText("Flare uses fuel even in daylight", {
    exact: true,
  });
  await expect(normal).toBeVisible();
  await expect(meter).toHaveAttribute("aria-valuenow", "65");
  await page.keyboard.press("g");
  await expect(hud.getByText("Dimmed (G)", { exact: true })).toBeVisible();
  await expect(normal).toBeVisible();
  await expect(meter).toHaveAttribute("aria-valuenow", "65");
  await page.keyboard.press("f");
  await expect(hud.getByText(/^Flare \(F\)/)).toBeVisible();
  await expect(active).toBeVisible();
  await expect(normal).toHaveCount(0);

  await expect(normal).toBeVisible({ timeout: 16000 });
  await expect(active).toHaveCount(0);
  await expect
    .poll(async () => Number(await meter.getAttribute("aria-valuenow")))
    .toBeCloseTo(50, 8);
  await button(page, "Pause").click();
  await button(page, "Save progress").click();
  await expect(
    page.getByText("Progress saved.", { exact: true }),
  ).toBeVisible();
  const saved = await page.evaluate(() => {
    const { state } = JSON.parse(
      localStorage.getItem("emberwood-torch:run:v1") ?? "null",
    );
    return state.hero.light;
  });
  expect(saved).toBeCloseTo(50, 8);
});
