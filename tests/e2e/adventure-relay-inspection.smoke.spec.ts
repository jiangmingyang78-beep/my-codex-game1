import { launchAdventure } from "./launch";
import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("The Old Mill fire station distinguishes potential light from active light", async ({
  page,
}) => {
  await restore(page, {
    elapsed: 60,
    weather: "clear",
    hero: { x: 872, y: 360, light: 100, invulnerableSec: 20 },
    camp: 2,
    inventory: { relay_kit: 2 },
  });
  const light = page.getByRole("button", {
    name: /Light the fire station|Place 1 Relay Brazier/,
  });
  await expect(light).toBeVisible();
  const position = await light.evaluate((element) => {
    const hud = element.closest(".emberwood-ui");
    const canvas = document.querySelector("canvas");
    if (!hud || !canvas) throw new Error("Missing game viewport");
    const bounds = hud.getBoundingClientRect();
    const canvasBounds = canvas.getBoundingClientRect();
    const x = Number.parseFloat(element.style.getPropertyValue("--prompt-x"));
    const y = Number.parseFloat(element.style.getPropertyValue("--prompt-y"));
    return {
      x: bounds.left + x,
      y: bounds.top + y + (14 * canvasBounds.height) / canvas.height,
    };
  });
  await page.mouse.move(position.x, position.y);
  await page.keyboard.press("F1");
  const details = page.getByRole("complementary", { name: "World details" });
  await expect(details.getByText("Unlit", { exact: true })).toBeVisible();
  await expect(details.getByRole("heading")).toHaveText("Fire station", {
    timeout: 2500,
  });
  await expect(
    details.locator("dt").filter({ hasText: /^Light radius when lit$/ }),
  ).toBeVisible();
  await expect(details.getByText("5 tiles", { exact: true })).toBeVisible();
  await expect(details.getByText("Place 1 Relay Brazier", { exact: true })).toBeVisible();
  await expect(details.getByText("Relay Brazier ×2", { exact: true })).toBeVisible();
  await light.click();
  await expect(light).toHaveCount(0);
  await expect(details.getByText("Lit", { exact: true })).toBeVisible();
  await expect(
    details.locator("dt").filter({ hasText: /^Light radius$/ }),
  ).toBeVisible();
  await expect(details.getByText("Light radius when lit")).toHaveCount(0);
  await expect(details.getByText("Place 1 Relay Brazier", { exact: true })).toHaveCount(0);
  await expect(details.getByText("Relay Brazier ×2", { exact: true })).toHaveCount(0);
  await expect(details.getByText("5 tiles", { exact: true })).toBeVisible();
  const saved = () =>
    page.evaluate(() => {
      const raw = localStorage.getItem("emberwood-torch:run:v1");
      if (!raw) throw new Error("Missing Adventure checkpoint");
      const state = JSON.parse(raw).state;
      return {
        lit: state.changesByObjectId.old_mill_relay?.lit,
        kits: state.inventory.relay_kit,
      };
    });
  await expect.poll(saved).toEqual({ lit: true, kits: 1 });
  await page.reload();
  await launchAdventure(page);
  await button(page, "Continue Game").click();
  await expect(page.getByText(/^Objective:/).first()).toBeVisible();
  await page.mouse.move(position.x, position.y);
  await page.keyboard.press("F1");
  await expect(details.getByText("Lit", { exact: true })).toBeVisible();
  await expect(details.getByText("5 tiles", { exact: true })).toBeVisible();
  expect(await saved()).toEqual({ lit: true, kits: 1 });
});
