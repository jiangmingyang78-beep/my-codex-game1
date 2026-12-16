import { launchAdventure } from "./launch";
import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("A lit brass mirror lamp stops masking the nearby Ember Dust prompt and E action", async ({
  page,
}) => {
  await restore(page, {
    elapsed: 85,
    weather: "clear",
    hero: { x: 2503.5, y: 1143.5, invulnerableSec: 60 },
    inventory: { ember_dust: 0 },
  });
  const lamp = page.getByRole("button", {
    name: /Light the brass mirror lamp/,
  });
  const dust = page.getByRole("button", { name: /Collect Ember Dust/ });
  await expect(lamp).toBeVisible({ timeout: 15_000 });
  await page.keyboard.press("e", { delay: 100 });
  await expect(lamp).toBeHidden();
  await expect.soft(dust).toBeVisible();
  await page.keyboard.press("e", { delay: 100 });
  await expect(dust).toBeHidden();

  const save = async () => {
    await button(page, "Pause").click();
    await button(page, "Save progress").click();
    return page.evaluate(() => {
      const raw = localStorage.getItem("emberwood-torch:run:v1");
      if (raw === null) throw new Error("Missing Adventure world");
      const { state } = JSON.parse(raw);
      return {
        lamp: state.changesByObjectId.blackened_outpost_lamp_3?.lit,
        collected: state.changesByObjectId.outpost_dust_1?.gathered,
        dust: state.inventory.ember_dust,
      };
    });
  };
  expect(await save()).toEqual({ lamp: true, collected: true, dust: 2 });
  await page.goto("/");
  await launchAdventure(page);
  await button(page, "Continue Game").click();
  expect(await save()).toEqual({ lamp: true, collected: true, dust: 2 });
});
