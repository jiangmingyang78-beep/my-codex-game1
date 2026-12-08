import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("Adventure distinguishes a refilling torch from a full one in firelight", async ({
  page,
}) => {
  await restore(page, {
    camp: 1,
    elapsed: 30,
    weather: "clear",
    hero: { x: 264, y: 408, light: 45, hp: 6 },
  });
  const hud = page.locator("[data-hud-top-left]");
  const recharge = hud.getByText("In firelight: torch recharging", {
    exact: true,
  });
  const full = hud.getByText("Torch full in firelight", { exact: true });
  await expect(recharge).toBeVisible({ timeout: 12_000 });
  await expect(hud.getByText("Torch 100", { exact: true })).toBeVisible({
    timeout: 25_000,
  });
  await expect(full).toBeVisible({ timeout: 6_000 });
  await expect(recharge).toHaveCount(0);

  await page.keyboard.press("f");
  await expect(hud.getByText(/^Flare \(F\)/)).toBeVisible();
  await expect(recharge).toBeVisible();
  // The printed value rounds up even while Flare continues to burn fuel.
  await expect(hud.getByText("Torch 100", { exact: true })).toBeVisible();
  await expect(hud.getByText(/^Flare \(F\)/)).toBeVisible();
  await expect(full).toHaveCount(0);
  await expect(full).toBeVisible({ timeout: 18_000 });

  await button(page, "Pause").click();
  await button(page, "Save progress").click();
  await expect(
    page.getByText("Progress saved.", { exact: true }),
  ).toBeVisible();
  const light = await page.evaluate(() => {
    const save = JSON.parse(localStorage.getItem("emberwood-torch:run:v1")!);
    return save.state.hero.light;
  });
  expect(light).toBe(100);
});

test("The Old Mill relay reports a full torch only after lighting and refilling", async ({
  page,
}) => {
  await restore(page, {
    elapsed: 60,
    weather: "clear",
    hero: { x: 872, y: 360, light: 25, hp: 6, invulnerableSec: 30 },
    camp: 2,
    inventory: { relay_kit: 1 },
  });
  const hud = page.locator("[data-hud-top-left]");
  const full = hud.getByText("Torch full in firelight", { exact: true });
  const recharge = hud.getByText("In firelight: torch recharging", {
    exact: true,
  });
  await expect(
    hud.getByText("The torch stays lit during daylight", { exact: true }),
  ).toBeVisible({ timeout: 18_000 });
  await expect(full).toHaveCount(0);
  await page
    .getByRole("button", {
      name: /Light the fire station|Place 1 Relay Brazier/,
    })
    .click();
  await expect(recharge).toBeVisible();
  await expect(hud.getByText("Torch 100", { exact: true })).toBeVisible({
    timeout: 25_000,
  });
  await expect(full).toBeVisible({ timeout: 6_000 });
  const lit = () =>
    page.evaluate(() => {
      const { state } = JSON.parse(
        localStorage.getItem("emberwood-torch:run:v1")!,
      );
      return {
        relay: state.changesByObjectId.old_mill_relay?.lit,
        kits: state.inventory.relay_kit ?? 0,
      };
    });
  await expect.poll(lit).toEqual({ relay: true, kits: 0 });
});
