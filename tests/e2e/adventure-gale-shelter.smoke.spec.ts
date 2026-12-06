import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("The Ice Gorge journal identifies what shelters the player from wind", async ({
  page,
}) => {
  await restore(page, {
    hero: { x: 2664, y: 376, invulnerableSec: 15 },
    elapsed: 21,
    weather: "clear",
  });
  await button(page, "Pause").click();
  const pause = page.getByRole("region", { name: "Pause menu" });
  const current = pause.getByText("Current region", { exact: true });
  await current.click();
  const entry = current.locator("..");
  await expect(
    entry.getByRole("heading", { name: "Ice Gorge", exact: true }),
  ).toBeVisible();
  await expect(
    entry.getByText(
      "Gusts push you west. Stay inside a fire station’s light to avoid the push.",
      { exact: true },
    ),
  ).toBeVisible({ timeout: 3000 });
});
