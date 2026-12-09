import { expect, test } from "./browser-fixture";

test("Agni's Diya announces natural fuel exhaustion once without spending reserve ghee", async ({
  page,
}) => {
  const warning = "Agni's Diya ran out of fuel. Use Homa Ghee to relight it.";
  await page.addInitScript((line) => {
    Reflect.set(window, "diyaExpiryCount", 0);
    const observer = new MutationObserver((records) => {
      for (const record of records) {
        if ((record.target as HTMLElement).id !== "message") continue;
        if ([...record.addedNodes].some((node) => node.textContent === line))
          Reflect.set(
            window,
            "diyaExpiryCount",
            Number(Reflect.get(window, "diyaExpiryCount")) + 1,
          );
      }
    });
    observer.observe(document, { subtree: true, childList: true });
  }, warning);
  await page.goto("/survival.html");
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  const seed = page.locator("#worldSeed");
  await expect(seed).toHaveText("Seeds 52");
  const save = page.locator("#saveFarm");
  await save.click();
  await page.goto("/env.json");
  const slot = await page.evaluate(() => {
    const key = Object.keys(localStorage).find(
      (id) => id.includes("emberwood-survival-1") && id.endsWith("-52"),
    );
    if (!key) throw new Error("Missing seed 52 world");
    const data = JSON.parse(localStorage.getItem(key)!);
    const s = data.survival;
    s.age = 34;
    s.peacefulNight = true;
    s.weather = { weatherId: "clear", remainingSec: 100 };
    s.stock["gongju-0009"] = 1;
    s.stock["cailiao-0049"] = 1;
    s.quickbar[1] = "gongju-0009";
    s.myth.equipment = {
      ...s.myth.equipment,
      agni_diya: { lit: true, fuelSec: 3 },
    };
    localStorage.setItem(key, JSON.stringify(data));
    return key;
  });
  const saved = () =>
    page.evaluate((key) => {
      const { survival: s } = JSON.parse(localStorage.getItem(key)!);
      return {
        light: s.myth.equipment?.agni_diya,
        ghee: s.stock["cailiao-0049"],
        hasLamp: s.stock["gongju-0009"],
      };
    }, slot);
  const warningCount = () =>
    page.evaluate(() => Number(Reflect.get(window, "diyaExpiryCount")));
  await page.goto("/survival.html");
  await expect(seed).toHaveText("Seeds 52");
  await expect(page.locator("#message")).toHaveText(warning, { timeout: 10_000 });
  await save.click();
  const empty = { light: { lit: false, fuelSec: 0 }, ghee: 1, hasLamp: 1 };
  expect(await saved()).toEqual(empty);
  expect(await warningCount()).toBe(1);

  await page.reload();
  await expect(seed).toHaveText("Seeds 52");
  await save.click();
  expect(await saved()).toEqual(empty);
  expect(await warningCount()).toBe(0);
  await page.locator('#quickSlots button[data-lookup-item="agni_diya"]').click();
  await page.locator("#game").click({ button: "right" });
  await expect.poll(async () => (await saved()).light?.lit).toBe(true);
  const relit = await saved();
  expect(relit.hasLamp).toBe(1);
  expect(relit.ghee).toBe(0);
  expect(relit.light.fuelSec).toBeGreaterThan(89);
});
