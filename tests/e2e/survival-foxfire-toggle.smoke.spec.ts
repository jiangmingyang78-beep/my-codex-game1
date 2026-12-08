import { expect, test } from "./browser-fixture";

test("Survival foxfire names its fuel-free light and keeps its switch state on reload", async ({
  page,
}) => {
  await page.goto("/survival.html");
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  const seed = page.locator("#worldSeed");
  await expect(seed).toHaveText("Seeds 52");
  const save = page.locator("#saveFarm");
  await save.click();
  const slot = "emberwood-survival-1:g6-52";
  await page.goto("/env.json");
  await page.evaluate((key) => {
    const data = localStorage.getItem(key);
    if (!data) throw new Error("Missing Seed 52 checkpoint");
    const file = JSON.parse(data);
    const s = file.survival;
    s.age = 145;
    s.peacefulNight = true;
    s.stock["gongju-0010"] = 1;
    s.stock["cailiao-0049"] = 0;
    s.stock["cailiao-0050"] = 0;
    s.quickbar[1] = "gongju-0010";
    localStorage.setItem(key, JSON.stringify(file));
  }, slot);
  const saved = () =>
    page.evaluate((key) => {
      const data = localStorage.getItem(key);
      if (!data) throw new Error("Missing Seed 52 checkpoint");
      const { survival: s } = JSON.parse(data);
      return {
        mode: s.myth.equipment?.kitsunebi_lantern?.mode ?? null,
        lantern: s.stock["gongju-0010"],
        ghee: s.stock["cailiao-0049"] ?? 0,
        dust: s.stock["cailiao-0050"] ?? 0,
      };
    }, slot);
  const selectLantern = () =>
    page
      .locator('#quickSlots button[data-lookup-item="kitsunebi_lantern"]')
      .click();
  const toggle = () => page.locator("#game").click({ button: "right" });
  const cue = page.locator("#message");
  await page.goto("/survival.html");
  await expect(seed).toHaveText("Seeds 52");
  await selectLantern();
  await toggle();
  await expect(cue).toHaveText(
    "Kitsunebi Lantern lit. 3-tile light radius; no fuel needed.",
  );
  expect(await saved()).toEqual({
    mode: "ghost",
    lantern: 1,
    ghee: 0,
    dust: 0,
  });
  await page.reload();
  await expect(seed).toHaveText("Seeds 52");
  await save.click();
  expect((await saved()).mode).toBe("ghost");
  await selectLantern();
  await toggle();
  await expect(cue).toHaveText("Kitsunebi Lantern off.");
  expect(await saved()).toEqual({ mode: "off", lantern: 1, ghee: 0, dust: 0 });
  await page.reload();
  await expect(seed).toHaveText("Seeds 52");
  await save.click();
  expect((await saved()).mode).toBe("off");
});
