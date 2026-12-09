import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

const key = "emberwood-torch:run:v1";

test("Adventure shows active attack speed, keeps the real cooldown and clears the readout at expiry", async ({
  page,
}) => {
  await restore(page, { elapsed: 85, weather: "clear" }, false);
  const fixture = await page.evaluate((saveKey) => {
    const raw = localStorage.getItem(saveKey);
    if (!raw) throw new Error("Missing disposable Adventure save");
    const save = JSON.parse(raw);
    save.state.emberBoons = {
      rngState: 52,
      ranks: { victors_stoke: 3 },
      offers: [],
    };
    save.state.buffs.ember_boon_elite = {
      effect: "attack_speed_multiplier",
      multiplier: 1.75,
      remainingSec: 7,
    };
    return JSON.stringify(save);
  }, key);
  const picker = page.waitForEvent("filechooser");
  await button(page, "Import Save").click();
  await (await picker).setFiles({
    name: "adventure-active-haste.json",
    mimeType: "application/json",
    buffer: Buffer.from(fixture),
  });
  await button(page, "Replace Save").click();
  await expect(page.getByRole("status")).toHaveText(/Adventure save imported/);
  await page.evaluate(() => {
    const systems = Reflect.get(window, "Phaser").Scenes.Systems.prototype;
    const step = systems.step;
    const cooldowns: number[] = [];
    const observed = new WeakSet<object>();
    Reflect.set(window, "hasteCooldownProbe", cooldowns);
    systems.step = function (...args: unknown[]) {
      const hero = this.scene.session?.state.hero;
      if (hero && !observed.has(hero)) {
        // One render frame can execute several simulation ticks. Record the
        // assigned cooldown before subsequent ticks subtract from it.
        let cooldown = hero.attackCooldownSec;
        Object.defineProperty(hero, "attackCooldownSec", {
          configurable: true,
          enumerable: true,
          get: () => cooldown,
          set(value: number) {
            if (value > cooldown) cooldowns.push(value);
            cooldown = value;
          },
        });
        observed.add(hero);
      }
      return Reflect.apply(step, this, args);
    };
  });
  await button(page, "Continue Game").click();

  const active = page.getByText(/^Attack speed ×1\.75 · [1-7] s$/);
  await expect(active).toBeVisible();
  const samples = () =>
    page.evaluate(() => Reflect.get(window, "hasteCooldownProbe") as number[]);
  await page.evaluate(() => {
    if (document.activeElement instanceof HTMLElement)
      document.activeElement.blur();
  });
  await page.keyboard.press("Space", { delay: 130 });
  await expect
    .poll(async () => Math.max(0, ...(await samples())))
    .toBeCloseTo(0.24, 2);
  await expect(page.getByText(/^Attack speed ×/)).toBeHidden({
    timeout: 20_000,
  });
  await page.keyboard.press("Space", { delay: 130 });
  await expect
    .poll(async () => Math.max(0, ...(await samples())))
    .toBeCloseTo(0.42, 2);
});
