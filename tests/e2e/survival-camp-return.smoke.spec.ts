import { type Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

type RestoreCase = {
  hp: number;
  hunger: number;
  wood?: number;
  blocked?: boolean;
  refuseSave?: boolean;
};

async function restoreSurvival(page: Page, setup: RestoreCase) {
  const survival = () => page.locator('[data-ocid="title.survival_button"]');
  await page.goto("/");
  await survival().click();
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toContainText("52");
  await page.locator("#saveFarm").click();
  const key = await page.evaluate(() => {
    const found = Object.keys(localStorage).find(
      (entry) =>
        entry.includes("emberwood-survival-1") && entry.endsWith("-52"),
    );
    if (!found) throw new Error("Missing temporary Survival save");
    return found;
  });
  await page.goto("/");
  await page.evaluate(
    ({ key, setup }) => {
      const file = JSON.parse(localStorage.getItem(key) ?? "null");
      file.hero.hp = setup.hp;
      file.survival.hunger = setup.hunger;
      file.survival.cozyMode = false;
      if (setup.wood !== undefined)
        file.survival.stock["cailiao-0001"] = setup.wood;
      if (setup.blocked) {
        file.hero.x = 72;
        file.hero.y = 264;
        file.survival.builds["804"] = "jianzhu-0002";
      }
      localStorage.setItem(key, JSON.stringify(file));
    },
    { key, setup },
  );
  if (setup.refuseSave) {
    await page.addInitScript((slot) => {
      const setItem = Storage.prototype.setItem;
      Reflect.set(window, "blockCampReturnSave", true);
      Storage.prototype.setItem = function (name, value) {
        if (
          this === localStorage &&
          name === slot &&
          Reflect.get(window, "blockCampReturnSave")
        )
          throw new DOMException("Temporary test quota", "QuotaExceededError");
        setItem.call(this, name, value);
      };
    }, key);
  }
  await survival().click();
  await expect(page.locator("#worldSeed")).toContainText("52");
  return () =>
    page.evaluate(
      (key) => JSON.parse(localStorage.getItem(key) ?? "null"),
      key,
    );
}

test("Opening a fallen save restores the camp-return screen and charges once", async ({
  page,
}) => {
  const read = await restoreSurvival(page, { hp: 0, hunger: 80, wood: 8 });
  const respawn = page.getByRole("button", {
    name: "Return to camp",
    exact: true,
  });
  await expect(respawn).toBeVisible();
  expect((await read()).hero.hp).toBe(0);
  expect((await read()).survival.stock["cailiao-0001"]).toBe(8);

  await expect(page.locator("#overlayText")).toContainText(
    "Returning costs 2 Wood.",
  );
  await respawn.click();
  await expect(respawn).toBeHidden();
  expect((await read()).survival.stock["cailiao-0001"]).toBe(6);
  await page.reload();
  await expect(page.locator("#openPack")).toBeVisible();
  expect((await read()).survival.stock["cailiao-0001"]).toBe(6);
});

test("Return text tells the truth when the existing rule deducts no wood", async ({
  page,
}) => {
  const read = await restoreSurvival(page, { hp: 1, hunger: 0, wood: 3 });
  const respawn = page.getByRole("button", {
    name: "Return to camp",
    exact: true,
  });
  await expect(respawn).toBeVisible();
  await expect(page.locator("#overlayText")).toContainText(
    "Returning costs no Wood.",
  );
  await respawn.click();
  await expect(page.locator("#message")).toContainText("No Wood lost.");
  expect((await read()).survival.stock["cailiao-0001"]).toBe(3);
});

test("The Survival death screen can be confirmed and left without a mouse", async ({
  page,
}) => {
  await restoreSurvival(page, { hp: 1, hunger: 0 });
  const respawn = page.getByRole("button", {
    name: "Return to camp",
    exact: true,
  });
  await expect(respawn).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(respawn).toBeHidden();
  await expect(page.locator("#pause")).toBeFocused();
});

test("A rejected save is visible both before and after returning to camp", async ({
  page,
}) => {
  const read = await restoreSurvival(page, {
    hp: 1,
    hunger: 0,
    wood: 8,
    refuseSave: true,
  });
  const respawn = page.getByRole("button", {
    name: "Return to camp",
    exact: true,
  });
  await expect(respawn).toBeVisible();
  const overlay = page.locator("#overlayText");
  await expect(overlay).toContainText("Returning costs 2 Wood.");
  await expect(overlay).toContainText("only in the current tab");
  expect((await read()).hero.hp).toBe(1);
  await respawn.click();
  await expect(page.locator("#message")).toContainText("Lost 2 Wood.");
  await expect(page.locator("#message")).toContainText(
    "only in the current tab",
  );
  expect((await read()).survival.stock["cailiao-0001"]).toBe(8);

  await page.evaluate(() => Reflect.set(window, "blockCampReturnSave", false));
  await page.locator("#saveFarm").click();
  await expect(page.locator("#message")).toHaveText("Survival progress saved.");
  const recovered = await read();
  expect(recovered.hero.hp).toBeGreaterThan(1);
  expect(recovered.survival.stock["cailiao-0001"]).toBe(6);
  await page.reload();
  await expect(respawn).toBeHidden();
  expect((await read()).survival.stock["cailiao-0001"]).toBe(6);
});

test("Relocating a living hero whose position is blocked preserves their HP", async ({
  page,
}) => {
  const read = await restoreSurvival(page, {
    hp: 3,
    hunger: 80,
    blocked: true,
  });
  await expect(page.locator("#openPack")).toBeVisible();
  expect((await read()).hero).toMatchObject({ x: 88, y: 264, hp: 3 });
  expect((await read()).survival.builds["804"]).toBe("jianzhu-0002");
});
