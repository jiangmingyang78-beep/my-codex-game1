import { expect, test } from "./browser-fixture";

test("Completing the Stake Trap explains its enemy-only range after reload", async ({
  page,
}) => {
  test.setTimeout(100_000);
  const title = page.locator('[data-ocid="title.survival_button"]');
  const slot = "emberwood-survival-1:g6-52";
  await page.goto("/");
  await title.click();
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
  await page.locator("#saveFarm").click();
  await page.goto("/");
  await page.evaluate((slot) => {
    const save = JSON.parse(localStorage.getItem(slot)!);
    save.survival.campProjects = {
      windHearth: { stone: 6, wood: 2 },
      kiln: { stone: 5, clay: 2 },
      dryingRack: { wood: 4, fiber: 2 },
      watchPyre: { wood: 6, copper: 2, ember_dust: 1 },
      stakes: { wood: 8, iron: 2, ember_dust: 1 },
    };
    save.survival.stock["cailiao-0027"] = 1;
    localStorage.setItem(slot, JSON.stringify(save));
  }, slot);
  const panel = async () => {
    await title.click();
    await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
    await page.locator("#openTech").click();
  };
  const cue = page
    .locator("#hearthControls p")
    .filter({ hasText: "Stake Trap:" });
  const donate = page.locator('button[data-donate="stakes"]');
  await panel();
  await expect(cue).toHaveCount(0);
  await expect(donate).toBeEnabled();
  await donate.click();
  const text =
    "Stake Trap: slows and damages enemies 4–6 tiles from the campfire";
  await expect(cue).toContainText(text);
  await expect(donate).toHaveText("Completed");
  const checkSave = () =>
    page.evaluate((slot) => {
      const { survival } = JSON.parse(localStorage.getItem(slot)!);
      return {
        stakes: survival.campProjects.stakes,
        dust: survival.stock["cailiao-0027"],
      };
    }, slot);
  const result = { stakes: { wood: 8, iron: 2, ember_dust: 2 }, dust: 0 };
  await expect.poll(checkSave).toEqual(result);
  await page.goto("/");
  await panel();
  await expect(cue).toContainText(text);
  await expect(donate).toBeDisabled();
  expect(await checkSave()).toEqual(result);
});
