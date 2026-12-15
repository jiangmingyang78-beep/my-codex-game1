import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

type FuelSetup = { fuel: number; wood: number; charcoal?: number; distant?: boolean; beacon?: boolean };

async function openHearth(page: Page, setup: FuelSetup) {
  // Keep the fuel stable during loading so the test can assert an exact gain.
  await page.route("**/survival-balance.json", (route) =>
    route.fulfill({ json: { fuelConsumptionMultiplier: 0 } }),
  );
  const start = page.locator('[data-ocid="title.survival_button"]');
  await page.goto("/");
  await start.click();
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toContainText("52");
  await page.locator("#saveFarm").click();

  await page.goto("/");
  const key = await page.evaluate(({ fuel, wood, charcoal, distant, beacon }) => {
    const key = Object.keys(localStorage).find(
      (entry) =>
        entry.includes("emberwood-survival-1") && entry.endsWith("-52"),
    );
    if (!key) throw new Error("Missing seed 52 Survival save");
    const save = JSON.parse(localStorage.getItem(key) ?? "null");
    save.survival.fuel = fuel;
    save.survival.stock["cailiao-0001"] = wood;
    if (charcoal !== undefined) save.survival.stock["cailiao-0038"] = charcoal;
    if (beacon) {
      save.survival.campProjects = {
        windHearth: { stone: 6, wood: 2 },
        kiln: { stone: 5, clay: 2 },
        dryingRack: { wood: 4, fiber: 2 },
        watchPyre: { wood: 6, copper: 2, ember_dust: 1 },
      };
    }
    if (distant) save.hero.x += 112;
    localStorage.setItem(key, JSON.stringify(save));
    return key;
  }, setup);

  await start.click();
  await expect(page.locator("#worldSeed")).toContainText("52");
  const openPanel = () => page.locator("#openTech").click();
  await openPanel();

  await page.evaluate((key) => {
    const writes: string[] = [];
    const setItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (name, value) {
      setItem.call(this, name, value);
      if (this === localStorage && name === key) writes.push(value);
    };
    Reflect.set(window, "hearthSaveWrites", writes);
  }, key);

  const fuelButton = page.locator('#hearthControls button[data-fuel="wood"]');
  const fuelReadout = page.locator("#hearthControls p").first();
  const woodCount = page
    .locator("#stock .stock-item")
    .filter({ has: page.getByText("Wood", { exact: true }) })
    .locator("b");
  const readSave = () => page.evaluate((key) => localStorage.getItem(key), key);
  const readWrites = () =>
    page.evaluate(() => Reflect.get(window, "hearthSaveWrites") as string[]);
  return {
    fuelButton,
    fuelReadout,
    woodCount,
    readSave,
    readWrites,
    openPanel,
  };
}

test("Adding wood at the hearth consumes one wood, adds 30 fuel and saves once", async ({
  page,
}) => {
  const hearth = await openHearth(page, { fuel: 40, wood: 2 });
  await expect(hearth.fuelReadout).toHaveText("Fuel 40 / 240 · Burn rate 0.00/s · Light radius 4.0 tiles");
  await expect(hearth.fuelButton).toHaveAccessibleName("Add Wood (+30 fuel)");
  await expect(hearth.woodCount).toHaveText("2");
  await hearth.fuelButton.click();
  await expect(hearth.fuelReadout).toContainText("70 / 240");
  await expect(hearth.woodCount).toHaveText("1");

  const saved = await hearth.readSave();
  expect(await hearth.readWrites()).toEqual([saved]);
  expect(JSON.parse(saved ?? "{}").survival).toMatchObject({
    fuel: 70,
    stock: { "cailiao-0001": 1 },
  });

  await page.reload();
  await hearth.openPanel();
  await expect(hearth.fuelReadout).toContainText("70 / 240");
  await expect(hearth.woodCount).toHaveText("1");
});

test("Hearth fueling keeps the active keyboard control while fuel stock remains", async ({
  page,
}) => {
  const hearth = await openHearth(page, { fuel: 40, wood: 2, charcoal: 1 });
  const charcoal = page.locator(
    '#hearthControls button[data-fuel="charBlock"]',
  );
  await hearth.fuelButton.focus();

  await page.keyboard.press("Enter");
  await expect(hearth.fuelReadout).toContainText("70 / 240");
  await expect(hearth.fuelButton).toBeFocused();

  await page.keyboard.press("Space");
  await expect(hearth.fuelReadout).toContainText("100 / 240");
  await expect(hearth.fuelButton).toBeDisabled();
  await expect(charcoal).toBeFocused();

  await page.keyboard.press("Enter");
  await expect(hearth.fuelReadout).toContainText("190 / 240");
  await expect(charcoal).toBeDisabled();
  await expect(page.locator("#closeTech")).toBeFocused();
  const writes = await hearth.readWrites();
  expect(writes.map((bytes) => JSON.parse(bytes).survival.fuel)).toEqual([
    70, 100, 190,
  ]);
  expect(JSON.parse(writes[2]).survival.stock).toMatchObject({
    "cailiao-0001": 0,
    "cailiao-0038": 0,
  });
  await page.reload();
  await hearth.openPanel();
  await expect(hearth.fuelReadout).toContainText("190 / 240");
});

test("Filling the hearth moves focus to Close without spending more fuel", async ({
  page,
}) => {
  const hearth = await openHearth(page, { fuel: 230, wood: 2, charcoal: 1 });
  await expect(hearth.fuelButton).toHaveAccessibleName(
    "Add Wood (Fill to 240 fuel)",
  );
  await expect(page.locator('#hearthControls button[data-fuel="charBlock"]')).toHaveAccessibleName(
    "Add Kiln Charcoal (Fill to 240 fuel)",
  );
  await hearth.fuelButton.focus();
  await page.keyboard.press("Enter");
  await expect(hearth.fuelReadout).toContainText("240 / 240");
  await expect(page.locator("#hearthControls button:enabled")).toHaveCount(0);
  await expect(page.locator("#closeTech")).toBeFocused();
  const writes = await hearth.readWrites();
  expect(writes).toHaveLength(1);
  expect(JSON.parse(writes[0]).survival.stock).toMatchObject({
    "cailiao-0001": 1,
    "cailiao-0038": 1,
  });
});

for (const { name, setup } of [
  {
    name: "the player is too far away",
    setup: { fuel: 40, wood: 2, distant: true },
  },
  { name: "there is no wood", setup: { fuel: 40, wood: 0 } },
  { name: "the hearth is full", setup: { fuel: 240, wood: 2 } },
]) {
  test(`Adding wood is blocked when ${name}`, async ({ page }) => {
    const hearth = await openHearth(page, setup);
    const before = await hearth.readSave();
    await expect(hearth.fuelButton).toBeDisabled();
    // Dispatch to the delegated handler as well as checking the disabled UI.
    await hearth.fuelButton.dispatchEvent("click");
    await expect(hearth.fuelReadout).toContainText(`${setup.fuel} / 240`);
    await expect(hearth.woodCount).toHaveText(String(setup.wood));
    expect(await hearth.readWrites()).toEqual([]);
    expect(await hearth.readSave()).toBe(before);
  });
}

test("A built Watch Beacon shows how to relight it from an empty campfire", async ({ page }) => {
  const hearth = await openHearth(page, { fuel: 0, wood: 2, beacon: true });
  const project = page.locator('[data-project="watchPyre"]');
  const status = project.locator("button");
  const aura = page.locator("#hearthControls p").nth(1);
  await expect(project).toHaveAttribute("data-learned", "true");
  await expect(status).toBeDisabled();
  await expect(status).toHaveText("Built. Add fuel to the campfire.");
  await expect(aura).toContainText("Watch Beacon unlit");
  const campProjects = JSON.parse((await hearth.readSave()) ?? "{}").survival.campProjects;
  await hearth.fuelButton.click();
  await expect(status).toHaveText("Completed");
  await expect(aura).toContainText("Watch Beacon lit");
  await expect(aura).toContainText("tiles");
  await expect(hearth.fuelReadout).toContainText("30 / 240");
  await expect(hearth.woodCount).toHaveText("1");
  expect(JSON.parse((await hearth.readSave()) ?? "{}").survival.campProjects).toEqual(campProjects);
  await page.reload();
  await hearth.openPanel();
  await expect(aura).toContainText("Watch Beacon lit");
});
