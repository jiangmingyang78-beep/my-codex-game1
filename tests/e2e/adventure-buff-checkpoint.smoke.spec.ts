import { launchAdventure } from "./launch";
import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("Adventure Continue keeps the checkpoint with a just-expiring Warm Stew", async ({
  page,
}) => {
  await restore(page, { elapsed: 20, weather: "clear" }, false);
  const key = "emberwood-torch:run:v1";
  await page.evaluate((key) => {
    const raw = localStorage.getItem(key);
    if (raw === null)
      throw new Error("Missing disposable Adventure checkpoint");
    localStorage.setItem(`${key}:backup`, raw);
    const save = JSON.parse(raw);
    save.state.elapsedSec = 90;
    save.state.buffs.warm_stew = {
      effect: "night_light_drain_multiplier",
      multiplier: 0.75,
      remainingSec: 2.9759e-12,
    };
    localStorage.setItem(key, JSON.stringify(save));
  }, key);
  // Use normal Continue, not a portable import that would create a new checkpoint.
  await page.goto("/");
  await launchAdventure(page);
  await button(page, "Continue Game").click({ timeout: 15_000 });
  await button(page, "Pause").click({ timeout: 18_000 });
  await button(page, "Save progress").click();
  await expect(
    page.getByText("Progress saved.", { exact: true }),
  ).toBeVisible();
  const loaded = await page.evaluate((key) => {
    const raw = localStorage.getItem(key);
    if (raw === null) throw new Error("Missing continued Adventure checkpoint");
    const { state } = JSON.parse(raw);
    return {
      elapsed: state.elapsedSec,
      stewExpired: !Object.hasOwn(state.buffs, "warm_stew"),
    };
  }, key);
  console.log("continued Adventure buff checkpoint", loaded);
  expect(loaded.elapsed).toBeGreaterThanOrEqual(90);
  expect(loaded.elapsed).toBeLessThan(110);
  expect(loaded.stewExpired).toBe(true);
});
