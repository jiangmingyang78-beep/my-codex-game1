import { launchAdventure } from "./launch";
import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("Warm Frostcap Stew shows the night-only torch benefit and saved countdown", async ({
  page,
}) => {
  await restore(page, {
    elapsed: 80,
    weather: "clear",
    hero: { x: 440, y: 408, hunger: 65, light: 80, invulnerableSec: 20 },
    inventory: { warm_stew: 1 },
  });
  const effect = page.getByText(/^Reduced torch drain at night · \d+ s$/);
  const timeLeft = async () =>
    Number((await effect.textContent())?.match(/\d+/)?.[0]);
  await expect(effect).toHaveCount(0);
  await page
    .getByRole("button", {
      name: "Quick slot 3: Warm Frostcap Stew, quantity 1",
    })
    .click();
  await expect(effect).toBeVisible({ timeout: 8_000 });
  const first = await timeLeft();
  expect(first).toBeGreaterThan(80);
  expect(first).toBeLessThanOrEqual(90);
  await expect.poll(timeLeft, { timeout: 8_000 }).toBeLessThan(first);
  await button(page, "Pause").click();
  await button(page, "Save progress").click();
  await expect(
    page.getByText("Progress saved.", { exact: true }),
  ).toBeVisible();
  const read = () =>
    page.evaluate(() => {
      const save = JSON.parse(
        localStorage.getItem("emberwood-torch:run:v1") ?? "null",
      );
      return {
        stew: save.state.inventory.warm_stew ?? 0,
        effect: save.state.buffs.warm_stew,
      };
    });
  const saved = await read();
  expect(saved.stew).toBe(0);
  expect(saved.effect).toMatchObject({
    effect: "night_light_drain_multiplier",
    multiplier: 0.5,
  });
  expect(saved.effect.remainingSec).toBeGreaterThan(0);
  expect(saved.effect.remainingSec).toBeLessThan(90);
  await button(page, "Return to title").click();
  await launchAdventure(page);
  await button(page, "Continue Game").click();
  await expect(effect).toBeVisible({ timeout: 8_000 });
  expect(await timeLeft()).toBeLessThanOrEqual(
    Math.ceil(saved.effect.remainingSec),
  );
});
