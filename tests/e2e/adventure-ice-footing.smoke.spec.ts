import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("The Frozen Brook journal tells players which footing avoids sliding", async ({
  page,
}) => {
  const hero = { x: 968, y: 952, invulnerableSec: 25 };
  await restore(page, { hero, elapsed: 65, weather: "clear" });
  await button(page, "Pause").click();
  const panel = page.getByRole("region", { name: "Pause menu" });
  const summary = panel.getByText("Current region", { exact: true });
  await summary.click();
  const region = summary.locator("..");
  await expect(
    region.getByRole("heading", { name: "Frozen Brook Logging Camp" }),
  ).toBeVisible();
  await expect(
    region.getByText(
      "Steer early on ice: you keep sliding after letting go. Use snow or paths to avoid sliding.",
      { exact: true },
    ),
  ).toBeVisible();

  await button(page, "Save progress").click();
  await expect(
    page.getByText("Progress saved.", { exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => {
      const { state } = JSON.parse(
        localStorage.getItem("emberwood-torch:run:v1") ?? "null",
      );
      return { x: state.hero.x, y: state.hero.y, region: state.regionId };
    }),
  ).toEqual({ x: hero.x, y: hero.y, region: "frozen_brook" });
});
