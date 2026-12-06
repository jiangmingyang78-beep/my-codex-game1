import { expect, test } from "./browser-fixture";

const slot = "emberwood-survival-1:g6-52";
const fiber = "cailiao-0025";
const traps = [
  {
    id: "snare_grove@1,2",
    x: 48,
    y: 90,
    receipt:
      "Health −1. The traps under the dead leaves suddenly converged and the old hunting bag fell from the branch.",
  },
  {
    id: "mire_sluice@1,0",
    x: 44,
    y: 18,
    receipt:
      "Health −1. A loose board snaps underfoot. The sluice drops and shakes loose a bundle of reeds.",
  },
];

for (const trap of traps) {
  test(`${trap.id} reports the Health loss and pays out only once`, async ({
    page,
  }) => {
    await page.goto("/survival.html");
    await page.locator("#openWorld").click();
    await page.locator("#seedInput").fill("52");
    await page.locator("#createWorld").click();
    await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
    await page.locator("#saveFarm").click();
    await page.goto("/env.json");
    await page.evaluate(
      ({ slot, trap }) => {
        const save = JSON.parse(localStorage.getItem(slot)!);
        save.survival.age = 20;
        save.hero.x = (trap.x - 1) * 16 + 8;
        save.hero.y = trap.y * 16 + 8;
        save.hero.hp = 6;
        localStorage.setItem(slot, JSON.stringify(save));
      },
      { slot, trap },
    );
    const read = () =>
      page.evaluate(
        ({ slot, fiber, id }) => {
          const save = JSON.parse(localStorage.getItem(slot)!);
          const piles = Object.values<{ items: Record<string, number> }>(
            save.survival.groundItems ?? {},
          );
          return {
            hp: save.hero.hp,
            visits: save.survival.encounterProgress.spent.filter(
              (entry: string) => entry === id,
            ).length,
            fiber:
              (save.survival.stock[fiber] ?? 0) +
              piles.reduce((sum, pile) => sum + (pile.items[fiber] ?? 0), 0),
          };
        },
        { slot, fiber, id: trap.id },
      );
    const before = await read();
    await page.goto("/survival.html");
    await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
    const message = page.locator("#message");
    await page.keyboard.down("d");
    try {
      await expect(message).toHaveText(trap.receipt, { timeout: 12_000 });
    } finally {
      await page.keyboard.up("d");
    }
    const after = { hp: 5, visits: 1, fiber: before.fiber + 2 };
    await expect.poll(read).toEqual(after);
    await page.goto("/env.json");
    await page.evaluate(
      ({ slot, trap }) => {
        const save = JSON.parse(localStorage.getItem(slot)!);
        save.hero.x = (trap.x - 1) * 16 + 8;
        save.hero.y = trap.y * 16 + 8;
        localStorage.setItem(slot, JSON.stringify(save));
      },
      { slot, trap },
    );
    await page.goto("/survival.html");
    await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
    const coords = page.locator("#mapCoordinates");
    await expect(coords).toHaveText(`${trap.x - 1}, ${trap.y}`);
    await page.keyboard.down("d");
    try {
      await expect
        .poll(async () => Number((await coords.textContent())?.split(",")[0]), {
          timeout: 12_000,
        })
        .toBeGreaterThanOrEqual(trap.x);
    } finally {
      await page.keyboard.up("d");
    }
    await page.locator("#saveFarm").click();
    await expect.poll(read).toEqual(after);
    await expect(message).not.toHaveText(trap.receipt);
  });
}
