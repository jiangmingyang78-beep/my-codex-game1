import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

async function startSurvival(page: Page) {
  await page.goto("/");
  await page.locator('[data-ocid="title.survival_button"]').click();
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
}

test("Stationary minimap coordinates retain the same DOM text node", async ({
  page,
}) => {
  await startSurvival(page);
  const coordinates = page.locator("#mapCoordinates");
  const old = await coordinates.evaluateHandle((node) => node.firstChild);
  const original = await coordinates.textContent();
  await expect(coordinates).toHaveText(/^\d+, \d+$/);
  const replacement = await coordinates.evaluate(
    (node, prior) =>
      new Promise<boolean>((resolve) => {
        let frames = 0;
        const sample = () => {
          frames++;
          if (frames < 28) requestAnimationFrame(sample);
          else resolve(node.firstChild !== prior);
        };
        requestAnimationFrame(sample);
      }),
    old,
  );
  await old.dispose();
  expect(replacement).toBe(false);
  await page.keyboard.down("ArrowRight");
  try {
    await expect(coordinates).not.toHaveText(original!);
  } finally {
    await page.keyboard.up("ArrowRight");
  }
});

test("Selecting quick slots does not rewrite stable Day and mode text", async ({
  page,
}) => {
  await startSurvival(page);
  const day = page.locator("#survivalDay");
  const mode = page.locator("#gameMode");
  const oldDay = await day.evaluateHandle((node) => node.firstChild);
  const oldMode = await mode.evaluateHandle((node) => node.firstChild);
  await page.keyboard.press("2");
  await expect(
    page.locator('#quickSlots [data-quick-slot="1"]'),
  ).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("1");
  await expect(
    page.locator('#quickSlots [data-quick-slot="0"]'),
  ).toHaveAttribute("aria-pressed", "true");
  expect(
    await day.evaluate((node, prior) => node.firstChild === prior, oldDay),
  ).toBe(true);
  expect(
    await mode.evaluate((node, prior) => node.firstChild === prior, oldMode),
  ).toBe(true);
  await oldDay.dispose();
  await oldMode.dispose();
});

test("Survival HUD does not serialize the full stock snapshot in its frame loop", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const stringify = JSON.stringify;
    let signatures = 0;
    Reflect.set(window, "readLegacyHudSignatures", () => signatures);
    JSON.stringify = function (value, ...args: unknown[]) {
      if (
        Array.isArray(value) &&
        value.length === 11 &&
        Array.isArray(value[7]) &&
        Array.isArray(value[10]) &&
        typeof value[0] === "number" &&
        typeof value[9] === "string"
      )
        signatures++;
      return Reflect.apply(stringify, this, [value, ...args]);
    } as typeof JSON.stringify;
  });
  await startSurvival(page);
  const calls = await page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        const read = Reflect.get(
          window,
          "readLegacyHudSignatures",
        ) as () => number;
        const initial = read();
        let frames = 0;
        const sample = () => {
          frames++;
          if (frames < 24) requestAnimationFrame(sample);
          else resolve(read() - initial);
        };
        requestAnimationFrame(sample);
      }),
  );
  expect(calls).toBe(0);
  await page.keyboard.press("2");
  await expect(
    page.locator('#quickSlots [data-quick-slot="1"]'),
  ).toHaveAttribute("aria-pressed", "true");
});

test("Consuming one of several supplies updates its count without replacing stock rows", async ({
  page,
}) => {
  await startSurvival(page);
  await page.locator("#saveFarm").click();
  await page.goto("/");
  await page.evaluate(() => {
    const key = Object.keys(localStorage).find(
      (entry) =>
        entry.includes("emberwood-survival-1") && entry.endsWith("-52"),
    );
    if (!key) throw new Error("Missing test save");
    const save = JSON.parse(localStorage.getItem(key) ?? "null");
    save.survival.hunger = 45;
    localStorage.setItem(key, JSON.stringify(save));
  });
  await page.locator('[data-ocid="title.survival_button"]').click();
  const bread = page.locator("#stock .stock-item").filter({ hasText: "Bread" });
  const wood = page.locator("#stock .stock-item").filter({ hasText: "Wood" });
  const breadNode = await bread.elementHandle();
  const woodNode = await wood.elementHandle();
  const count = await bread.locator("b").textContent();
  expect(Number(count)).toBeGreaterThan(1);
  await page.keyboard.press("f");
  await expect(bread.locator("b")).toHaveText(String(Number(count) - 1));
  expect(await bread.evaluate((node, prior) => node === prior, breadNode)).toBe(
    true,
  );
  expect(await wood.evaluate((node, prior) => node === prior, woodNode)).toBe(
    true,
  );
});
