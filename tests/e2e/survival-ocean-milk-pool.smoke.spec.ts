import { freezeBeforeLoad } from "./fixture-clock";
import { expect, test } from "./browser-fixture";

const slot = "emberwood-survival-1:g6-52";
const target = { x: 35, y: 39 };
const ids = ["shiwu-0014", "cailiao-0005", "cailiao-0047", "cailiao-0027"];
const routes = [
  {
    name: "shallows",
    dive: false,
    message:
      "The shallows yielded Glow Icefish and Water. At a future pool, hold Shift while interacting to dive for Soma Dew and Ember Dust at the cost of Temperature and Sanity.",
    paid: [1, 1, 0, 0],
  },
  {
    name: "dive",
    dive: true,
    message:
      "The dark pool yielded Soma Dew and Ember Dust, but cost Temperature and Sanity.",
    paid: [0, 0, 1, 1],
  },
  {
    name: "dive with storage unavailable",
    dive: true,
    blocked: true,
    message:
      "The dark pool yielded Soma Dew and Ember Dust, but cost Temperature and Sanity.",
    paid: [0, 0, 1, 1],
  },
];

for (const route of routes) {
  test(`Ocean of Milk ${route.name} explains the route and settles once per day`, async ({
    page,
  }) => {
    await page.goto("/survival.html");
    await page.locator("#openWorld").click();
    await page.locator("#seedInput").fill("52");
    await page.locator("#createWorld").click();
    await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
    await page.locator("#saveFarm").click();
    await freezeBeforeLoad(page);
    await page.evaluate(
      ({ slot, target }) => {
        const save = JSON.parse(localStorage.getItem(slot)!);
        save.survival.age = 192 * 3 + 20;
        save.survival.peacefulNight = true;
        save.survival.weather = { weatherId: "clear", remainingSec: 90 };
        save.survival.survivalCondition.temperature = 70;
        save.survival.survivalCondition.sanity = 70;
        save.hero.x = (target.x - 1) * 16 + 8;
        save.hero.y = target.y * 16 + 8;
        localStorage.setItem(slot, JSON.stringify(save));
      },
      { slot, target },
    );
    const read = () =>
      page.evaluate(
        ({ slot, ids }) => {
          const file = JSON.parse(localStorage.getItem(slot)!);
          const state = file.survival;
          const piles = Object.values<{ items: Record<string, number> }>(
            state.groundItems ?? {},
          );
          return {
            claim: state.myth.dailyClaims?.claims.samudra_pool === true,
            day: state.myth.dailyClaims?.day,
            total: ids.map(
              (id) =>
                (state.stock[id] ?? 0) +
                piles.reduce((sum, pile) => sum + (pile.items[id] ?? 0), 0),
            ),
            temperature: state.survivalCondition.temperature,
            sanity: state.survivalCondition.sanity,
          };
        },
        { slot, ids },
      );
    const checkpoint = async () => {
      await page.locator("#saveFarm").click();
      return read();
    };
    const raw = () => page.evaluate((key) => localStorage.getItem(key), slot);
    await page.goto("/survival.html");
    await expect.poll(async () => {
      await page.clock.runFor(64);
      return page.locator("#mapCoordinates").textContent();
    }).toBe(`${target.x - 1}, ${target.y}`);
    await page.keyboard.press("1");
    const clickPool = async (checkMessage: boolean) => {
      const box = (await page.locator("#game").boundingBox())!;
      if (route.dive) await page.keyboard.down("Shift");
      try {
        await page.mouse.click(
          box.x + (208 * box.width) / 384,
          box.y + box.height / 2,
        );
        if (checkMessage) {
          await page.clock.runFor(34);
          const log = page.locator("#message");
          if (route.blocked) {
            await expect(log).toContainText(route.message, { timeout: 4000 });
            await expect(log).toContainText("save again before leaving", {
              timeout: 4000,
            });
          } else await expect(log).toHaveText(route.message);
        } else if (route.blocked) await page.clock.runFor(34);
        else await page.waitForTimeout(220);
      } finally {
        if (route.dive) await page.keyboard.up("Shift");
      }
    };
    // Compare the encounter cost without measuring unrelated exposure between clicks.
    await page.locator("#saveFarm").evaluate((button) => button.click());
    const before = await read();
    const oldBytes = route.blocked ? await raw() : null;
    if (route.blocked) {
      await page.evaluate((key) => {
        const set = Storage.prototype.setItem;
        Reflect.set(window, "milkPoolSaveBlocked", true);
        Storage.prototype.setItem = function (slot, value) {
          if (
            this === localStorage &&
            slot === key &&
            Reflect.get(window, "milkPoolSaveBlocked")
          ) {
            throw new DOMException(
              "Disposable quota failure",
              "QuotaExceededError",
            );
          }
          set.call(this, slot, value);
        };
      }, slot);
    }
    await clickPool(true);
    if (route.blocked) {
      expect(await raw()).toBe(oldBytes);
      await clickPool(false);
      expect(await raw()).toBe(oldBytes);
      await page.evaluate(() =>
        Reflect.set(window, "milkPoolSaveBlocked", false),
      );
      await page.locator("#saveFarm").evaluate((button) => button.click());
      await expect(page.locator("#message")).toHaveText(
        "Survival progress saved.",
      );
    }
    const after = await read();
    const total = before.total.map((count, i) => count + route.paid[i]);
    expect(after).toMatchObject({ claim: true, day: 4, total });
    expect(before.temperature - after.temperature).toBeCloseTo(
      route.dive ? 15 : 0,
      0,
    );
    expect(before.sanity - after.sanity).toBeCloseTo(route.dive ? 10 : 0, 0);
    await page.clock.resume();
    await page.reload();
    await expect(page.locator("#mapCoordinates")).toHaveText(
      `${target.x - 1}, ${target.y}`,
    );
    await page.keyboard.press("1");
    await clickPool(false);
    expect(await checkpoint()).toMatchObject({ claim: true, day: 4, total });
  });
}
