import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

const slot = "emberwood-survival-1:g6-52";
const bandage = "zhiliao-0001";

async function restoreBandage(page: Page, hp: number) {
  await page.goto("/survival.html");
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toContainText("52");
  await page.locator("#saveFarm").click();
  await page.goto("/env.json");
  await page.evaluate(
    ({ slot, bandage, hp }) => {
      const source = localStorage.getItem(slot);
      if (!source) throw new Error("Missing disposable Survival save");
      const state = JSON.parse(source);
      state.hero.hp = hp;
      state.survival.stock[bandage] = 1;
      state.survival.quickbar[2] = bandage;
      state.survival.peacefulNight = true;
      localStorage.setItem(slot, JSON.stringify(state));
    },
    { slot, bandage, hp },
  );
  await page.goto("/survival.html");
  await expect(page.locator("#openPack")).toBeVisible();
  return () =>
    page.evaluate(
      ({ slot, bandage }) => {
        const source = localStorage.getItem(slot);
        if (!source) throw new Error("Missing disposable Survival save");
        const state = JSON.parse(source);
        return { hp: state.hero.hp, count: state.survival.stock[bandage] };
      },
      { slot, bandage },
    );
}

test("Field Bandage displays a compact fractional Health gain", async ({
  page,
}) => {
  const read = await restoreBandage(page, 5.7);
  expect(await read()).toEqual({ hp: 5.7, count: 1 });
  await page.locator('#quickSlots [data-quick-slot="2"]').click();
  const count = page.locator("#count");
  const originalText = await count.evaluateHandle((node) => node.firstChild);
  const readCopies = await page.evaluateHandle(() => {
    const original = Array.from;
    const children = document.getElementById("seals")!.children;
    let copies = 0;
    Array.from = new Proxy(original, {
      apply(target, self, args) {
        if (args[0] === children) copies++;
        return Reflect.apply(target, self, args);
      },
    });
    return () => {
      Array.from = original;
      return copies;
    };
  });

  await page.locator("#game").click({ button: "right" });
  await expect(page.locator("#message")).toHaveText(
    "Used Bandage. Health +0.3.",
  );
  expect(await read()).toEqual({ hp: 6, count: 0 });
  expect(await readCopies.evaluate((finish) => finish())).toBe(0);
  expect(
    await count.evaluate((node, old) => node.firstChild === old, originalText),
  ).toBe(true);
});

test("Pack Bandage reports a tiny positive heal instead of zero", async ({
  page,
}) => {
  const read = await restoreBandage(page, 5.9997);
  expect(await read()).toEqual({ hp: 5.9997, count: 1 });
  await page.locator("#openPack").click();
  await page.locator('#packStock [data-use="bandage"]').click();
  await expect(page.locator("#packStatus")).toHaveText(
    "Used Bandage. Health gain <0.01.",
  );
  expect(await read()).toEqual({ hp: 6, count: 0 });
  await page.reload();
  await expect(page.locator("#openPack")).toBeVisible();
  expect(await read()).toEqual({ hp: 6, count: 0 });
});
