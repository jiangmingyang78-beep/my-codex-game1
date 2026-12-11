import { expect, test } from "./browser-fixture";

test("A field kiln explains why it stays worn out when the camp kiln repairs at dawn", async ({ page }) => {
  await page.goto("/survival.html");
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
  await page.locator("#saveFarm").click();
  await page.goto("/env.json");
  const slot = "emberwood-survival-1:g6-52";
  await page.evaluate((key) => {
    const file = JSON.parse(localStorage.getItem(key)!);
    Object.assign(file.hero, { x: 264, y: 264, hp: 4 });
    const state = file.survival;
    Object.assign(state, {
      age: 160,
      winterDay: 1,
      dawnWeatherShift: 0,
      hunger: 80,
      peacefulNight: true,
      weather: { weatherId: "clear", remainingSec: 100 },
    });
    Object.assign(state.builds, {
      "815": "jianzhu-0015",
      "817": "jianzhu-0015",
      "866": "jianzhu-0007",
    });
    for (const cell of ["815", "817"])
      state.facilityStates[cell] = { hp: 0, progress: 0, stock: {} };
    state.bundleProgress.unlocked = ["tri_myth_sanctuary"];
    localStorage.setItem(key, JSON.stringify(file));
  }, slot);
  await page.goto("/survival.html");
  await expect(page.locator("#mapCoordinates")).toHaveText("16, 16");
  const clickLocal = async (dx: number, dy: number) => {
    const canvas = page.locator("#game");
    const box = (await canvas.boundingBox())!;
    const [w, h] = await canvas.evaluate((c: HTMLCanvasElement) => [
      c.width,
      c.height,
    ]);
    await page.mouse.click(
      box.x + (0.5 + dx / w) * box.width,
      box.y + (0.5 + dy / h) * box.height,
    );
  };
  const status = page.locator("#storageStatus");
  await clickLocal(16, 0);
  await expect(status).toHaveText(
    "Kiln Charcoal · 0% · Worn out · Dawn repairs only work inside camp",
  );
  await page.locator("#closePack").click();
  await clickLocal(-16, 0);
  await expect(status).toHaveText(/Worn out · Repairs at dawn \(\+8 durability\)/);
  await page.locator("#closePack").click();
  await clickLocal(0, 16);
  const read = () => page.evaluate((key) => {
    const state = JSON.parse(localStorage.getItem(key)!).survival;
    return [state.winterDay, state.facilityStates["815"].hp, state.facilityStates["817"].hp];
  }, slot);
  await expect.poll(read).toEqual([2, 8, 0]);
  await page.reload();
  await expect(page.locator("#mapCoordinates")).toHaveText("16, 16");
  await clickLocal(16, 0);
  await expect(status).toContainText("Dawn repairs only work inside camp");
});
