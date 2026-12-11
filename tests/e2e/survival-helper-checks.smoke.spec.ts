import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

async function startWithFeeder(page: Page, dryPlot: boolean) {
  await page.clock.install();
  const mode = page.locator('[data-ocid="title.survival_button"]');
  await page.goto("/");
  await mode.click();
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toContainText("52");
  await page.locator("#saveFarm").click();
  await page.goto("/");
  const key = await page.evaluate((dryPlot) => {
    const found = Object.keys(localStorage).find(
      (id) => id.includes("emberwood-survival-1") && id.endsWith("-52"),
    );
    if (!found) throw new Error("Missing seed 52 save");
    const save = JSON.parse(localStorage.getItem(found)!);
    const { survival } = save;
    survival.campProjects.berryFeeder = { wood: 2, berry: 2 };
    survival.critterWorkClock = { nextAt: survival.age + 4, round: 1 };
    survival.weather = { weatherId: "clear", remainingSec: 120 };
    if (dryPlot) {
      survival.plots["804"] = { crop: "zuowu-0001", water: 0, growth: 0 };
    }
    localStorage.setItem(found, JSON.stringify(save));
    return found;
  }, dryPlot);
  await mode.click();
  const status = page.locator("#critterWorkStatus");
  await expect(status).toBeVisible();
  return {
    status,
    save: page.locator("#saveFarm"),
    read: () => page.evaluate(
      (id) => JSON.parse(localStorage.getItem(id)!).survival,
      key,
    ),
  };
}

test.setTimeout(60_000);

const pending = /^Camp helpers · Next work check in \d+ s$/;

test("With no work, camp helpers run the check again without moving materials", async ({ page }) => {
  const camp = await startWithFeeder(page, false);
  const before = await camp.read();
  await expect(camp.status).toHaveText(pending);
  await page.clock.runFor(4400);
  await expect(camp.status).toHaveText(/^Camp helpers · Next work check in (1[4-9]|2[0-5]) s$/);
  await camp.save.click();
  const after = await camp.read();
  expect(after.critterWorkClock.round).toBe(before.critterWorkClock.round + 1);
  expect(after.plots).toEqual(before.plots);
  expect(after.stock).toEqual(before.stock);
  expect(after.groundItems).toEqual(before.groundItems);

  await page.locator("#openTech").click();
  const project = page.locator('[data-project="berryFeeder"]');
  await expect(project).toContainText("While idle, they check for nearby work every 15–25 seconds.");
});

test("When they find a dry crop, the helpers still water it and save the result", async ({ page }) => {
  const camp = await startWithFeeder(page, true);
  await expect(camp.status).toHaveText(pending);
  await page.clock.runFor(4250);
  await expect(camp.status).toHaveText(/^(Fox|Squirrel) · watering crops$/);
  await page.clock.runFor(6500);
  await expect
    .poll(async () => (await camp.read()).plots["804"].water)
    .toBeGreaterThan(0);
  await expect(camp.status).toHaveText(pending);
});

test("A visible helper status avoids redundant hidden writes while the countdown updates", async ({ page }) => {
  const camp = await startWithFeeder(page, false);
  await expect(camp.status).toHaveText(pending);
  await camp.status.evaluate((element) => {
    const property = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "hidden")!;
    Reflect.set(element, "hiddenWrites", 0);
    Object.defineProperty(element, "hidden", {
      configurable: true,
      get: () => property.get!.call(element),
      set: (value) => {
        Reflect.set(element, "hiddenWrites", Reflect.get(element, "hiddenWrites") + 1);
        property.set!.call(element, value);
      },
    });
  });
  const before = await camp.status.textContent();
  await page.clock.runFor(1200);
  await expect(camp.status).toBeVisible();
  await expect(camp.status).toHaveText(pending);
  expect(await camp.status.textContent()).not.toBe(before);
  expect(await camp.status.evaluate((element) => Reflect.get(element, "hiddenWrites"))).toBe(0);
});
