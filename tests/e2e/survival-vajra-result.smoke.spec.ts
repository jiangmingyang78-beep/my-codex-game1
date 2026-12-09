import { expect, test } from "./browser-fixture";

const slot = "emberwood-survival-1:g6-42";
const site = "shade_circle@0,4";
const lynx = `${site}:1`;

for (const encounter of [false, true]) {
  test(`Vajra charge records ${encounter ? "a reached lynx" : "no enemies in range"}`, async ({
    page,
  }) => {
    await page.clock.install();
    await page.goto("/survival.html");
    await page.locator("#openWorld").click();
    await page.locator("#seedInput").fill("42");
    await page.locator("#createWorld").click();
    await expect(page.locator("#worldSeed")).toHaveText("Seeds 42");
    await page.locator("#saveFarm").click();
    await page.goto("/env.json");
    await page.evaluate(
      ({ slot, encounter }) => {
        const file = JSON.parse(localStorage.getItem(slot)!);
        const s = file.survival;
        s.age = 30;
        s.weather = { weatherId: "clear", remainingSec: 100 };
        s.peacefulNight = true;
        s.stock["gongju-0008"] = 1;
        s.quickbar[1] = "gongju-0008";
        s.myth.equipment = { ...s.myth.equipment, vajra_rod: { charges: 2 } };
        if (encounter) Object.assign(file.hero, { x: 264, y: 2440 });
        localStorage.setItem("emberwood-auto-attack", "off");
        localStorage.setItem(slot, JSON.stringify(file));
      },
      { slot, encounter },
    );
    const read = () =>
      page.evaluate(
        ({ slot, lynx }) => {
          const { survival: s } = JSON.parse(localStorage.getItem(slot)!);
          return {
            charges: s.myth.equipment.vajra_rod.charges,
            rod: s.stock["gongju-0008"],
            hp: s.encounterEnemies?.[lynx]?.hp ?? null,
          };
        },
        { slot, lynx },
      );
    await page.goto("/survival.html");
    await expect(page.locator("#worldSeed")).toHaveText("Seeds 42");
    const cue = page.locator("#message");
    if (encounter) {
      await page.locator("#landmarkTarget").selectOption(site);
      await page.locator("#saveFarm").focus();
      await page.keyboard.press("e");
      await expect.poll(async () => (await read()).hp ?? 0).toBeGreaterThan(0);
    }
    const before = await read();
    expect(before.charges).toBe(2);
    const rod = page.locator(
      '#quickSlots button[data-lookup-item="vajra_rod"]',
    );
    await rod.click();
    const discharge = () => page.locator("#game").click({ button: "right" });
    await discharge();
    await expect(cue).toHaveText(
      encounter
        ? "Vajra Rod spent 1 charge. Arc reached 1 enemy."
        : "Vajra Rod spent 1 charge. No enemies in range.",
    );
    const after = await read();
    expect(after.charges).toBe(1);
    expect(after.rod).toBe(1);
    if (encounter) expect(after.hp ?? 0).toBeLessThan(before.hp ?? 0);
    else expect(after.hp).toBeNull();

    await page.reload();
    await expect(page.locator("#worldSeed")).toHaveText("Seeds 42");
    expect((await read()).charges).toBe(1);
    if (!encounter) {
      await rod.click();
      await discharge();
      await expect.poll(async () => (await read()).charges).toBe(0);
      await discharge();
      await expect(cue).toHaveText("The Vajra has no stored lightning.");
      expect((await read()).rod).toBe(1);
    }
  });
}
