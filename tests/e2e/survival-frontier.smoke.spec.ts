import { expect, test } from "./browser-fixture";

test("Released generation-three worlds keep their generation and progress on reload", async ({ page }) => {
  test.setTimeout(60_000);
  const title = page.locator('[data-ocid="title.survival_button"]');
  const oldKey = "emberwood-survival-1-52";
  const currentKey = "emberwood-survival-1:g6-52";
  await page.goto("/");
  await title.click();
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toContainText("52");
  await page.locator("#saveFarm").click();
  await page.goto("/");
  const original = await page.evaluate(({ oldKey, currentKey }) => {
    const checkpoint = JSON.parse(localStorage.getItem(currentKey)!);
    checkpoint.survival.generationVersion = 3;
    checkpoint.survival.stock["cailiao-0001"] = 37;
    const release = JSON.stringify(checkpoint);
    localStorage.setItem(oldKey, release);
    localStorage.setItem("emberwood-worlds", '["52"]');
    localStorage.setItem("emberwood-world-choice", "52");
    localStorage.removeItem(currentKey);
    localStorage.removeItem("emberwood-worlds:g6");
    localStorage.removeItem("emberwood-world-choice:g6");
    return release;
  }, { oldKey, currentKey });

  for (let attempt = 0; attempt < 2; attempt++) {
    await title.click();
    await expect(page.locator("#worldSeed")).toContainText("52");
    await page.locator("#saveFarm").click();
    const checkpoint = await page.evaluate(
      (key) => JSON.parse(localStorage.getItem(key)!),
      currentKey,
    );
    expect(checkpoint.survival.generationVersion).toBe(3);
    expect(checkpoint.survival.stock["cailiao-0001"]).toBe(37);
    await page.goto("/");
  }
  expect(await page.evaluate((key) => localStorage.getItem(key), oldKey)).toBe(original);
});

test("Frontier worlds start in fresh slots and stream three biomes with distinct rewards", async ({ page }) => {
  test.setTimeout(60_000);
  const title = page.locator('[data-ocid="title.survival_button"]');
  await page.goto("/");
  const legacy = JSON.stringify({
    version: 8,
    survival: { generationVersion: 4, seed: 42, age: 99, stock: { "cailiao-0001": 9 } },
    hero: { x: 88, y: 264, hp: 6 },
  });
  await page.evaluate((archive) => {
    localStorage.setItem("emberwood-survival-1-42", archive);
    localStorage.setItem("emberwood-worlds", '["42"]');
    localStorage.setItem("emberwood-world-choice", "42");
  }, legacy);
  await title.click();
  await page.locator("#openWorld").click();
  await expect(page.locator('#savedWorlds option[value="42"]')).toHaveCount(0);
  await page.locator("#seedInput").fill("42");
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toContainText("42");
  await page.locator("#saveFarm").click();

  const sites = [
    { x: 51, y: -23, biome: "Willowbraid Delta", id: "reedwater_jetty@1,-1", name: "Reedwater Jetty", animal: "Reedback Frog", message: "Floodwater left a bundle" },
    { x: -19, y: -73, biome: "Lamploom Hollows", id: "sporewatch_garden@-1,-3", name: "Sporewatch Garden", animal: "Lantern Moth", message: "viable glowcap spores" },
    { x: -48, y: -81, biome: "Glasswind Ridge", id: "glasswind_quarry@-2,-3", name: "Glasswind Quarry", animal: "Glasshorn Goat", message: "A Frost Crow dives" },
  ];

  for (const site of sites) {
    await page.goto("/");
    const key = await page.evaluate(({ x, y }) => {
      const key = Object.keys(localStorage).find((id) => id.endsWith("emberwood-survival-1:g6-42"));
      if (!key) throw new Error("Missing seed 42 checkpoint");
      const save = JSON.parse(localStorage.getItem(key)!);
      Object.assign(save.hero, { x: x * 16 + 8, y: y * 16 + 8 });
      localStorage.setItem(key, JSON.stringify(save));
      return key;
    }, site);
    await title.click();
    await expect(page.locator("#zone")).toHaveText(site.biome);
    await page.locator("#ecologyGuide > summary").click();
    await expect(page.locator("#ecologyEntries")).toContainText(site.animal);
    const nav = page.locator(`#landmarkTarget option[value="${site.id}"]`);
    await expect(nav).toContainText(site.name);
    await page.keyboard.press("e");
    await expect(page.locator("#message")).toContainText(site.message);
    const save = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!).survival, key);
    expect(save.generationVersion).toBe(6);
    expect(save.encounterProgress.spent).toContain(site.id);
  }
  expect(await page.evaluate(() => localStorage.getItem("emberwood-survival-1-42"))).toBe(legacy);
});


test("Two seeds start at the same camp with a harvestable berry bush beside the fire", async ({ page }) => {
  await page.goto("/");
  await page.locator('[data-ocid="title.survival_button"]').click();
  for (const seed of ["42", "2026"]) {
    await page.locator("#openWorld").click();
    await page.locator("#seedInput").fill(seed);
    await page.locator("#createWorld").click();
    await expect(page.locator("#worldSeed")).toContainText(seed);
    await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
    const game = page.locator("#game");
    const box = (await game.boundingBox())!;
    const width = await game.evaluate((canvas: HTMLCanvasElement) => canvas.width);
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2 - 16 * box.width / width);
    await expect(page.locator("#pickupList")).toContainText("Wild Berries");
    await page.locator("#saveFarm").click();
    const saved = await page.evaluate((seed) =>
      JSON.parse(localStorage.getItem(`emberwood-survival-1:g6-${seed}`)!).survival,
      seed,
    );
    expect(saved.stock["shiwu-0004"]).toBe(2);
    expect(saved.wildPlantTimers[755]).toBeGreaterThan(saved.age);
  }
});
