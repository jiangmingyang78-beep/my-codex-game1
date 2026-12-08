import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

const slot = "emberwood-survival-1:g6-52";
const stored = (page: Page) =>
  page.evaluate((key) => localStorage.getItem(key), slot);

const cases = [
  { action: "add", receipt: "Added Mine at 5, 16.", target: "5,16", count: 1 },
  {
    action: "replace",
    receipt: "Changed Mine to Temporary camp at 5, 16.",
    target: "5,16",
    count: 1,
  },
  {
    action: "track",
    receipt: "Tracking Campfire Camp.",
    target: "camp",
    count: 1,
  },
  {
    action: "remove",
    receipt: "Removed Mine. Tracking Campfire Camp.",
    target: "camp",
    count: 0,
  },
] as const;

for (const { action, receipt, target, count } of cases) {
  test(`Survival map can recover a failed save after ${action}`, async ({
    page,
  }) => {
    await page.goto("/survival.html");
    await page.locator("#openWorld").click();
    await page.locator("#seedInput").fill("52");
    await page.locator("#createWorld").click();
    await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
    const kind = page.locator("#landmarkKind");
    const add = page.locator("#addLandmark");
    const route = page.locator("#landmarkTarget");
    await kind.selectOption("mine");
    if (action !== "add") await add.click();
    await page.locator("#saveFarm").click();
    const before = await stored(page);
    expect(before).not.toBeNull();

    await page.evaluate((key) => {
      const write = Storage.prototype.setItem;
      Reflect.set(window, "blockMapSave", true);
      Reflect.set(window, "mapSaveRefused", false);
      Storage.prototype.setItem = function (name, value) {
        if (
          this === localStorage &&
          name === key &&
          Reflect.get(window, "blockMapSave")
        ) {
          Reflect.set(window, "mapSaveRefused", true);
          throw new DOMException(
            "Disposable world quota",
            "QuotaExceededError",
          );
        }
        write.call(this, name, value);
      };
    }, slot);

    if (action === "track") await route.selectOption("camp");
    else if (action === "remove") await page.locator("#removeLandmark").click();
    else {
      if (action === "replace") await kind.selectOption("shelter");
      await add.click();
    }

    await expect(route).toHaveValue(target);
    expect(
      await page.evaluate(() => Reflect.get(window, "mapSaveRefused")),
    ).toBe(true);
    expect(await stored(page)).toBe(before);
    const message = page.locator("#message");
    await expect(message).toContainText(receipt);
    await expect(message).toContainText("save again before leaving", {
      timeout: 2500,
    });

    await page.evaluate(() => Reflect.set(window, "blockMapSave", false));
    await page.locator("#saveFarm").click();
    await expect(message).toHaveText("Survival progress saved.");
    const raw = await stored(page);
    if (!raw) throw new Error("Missing world after retry");
    const save = JSON.parse(raw).survival;
    expect(save.landmarks).toEqual(
      count
        ? [{ x: 5, y: 16, kind: action === "replace" ? "shelter" : "mine" }]
        : [],
    );
    expect(save.landmarkTarget).toBe(target);

    await page.reload();
    await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
    await expect(route).toHaveValue(target);
    await expect(route.locator('option[value="5,16"]')).toHaveCount(count);
    if (action === "replace")
      await expect(route).toContainText("Temporary camp");
  });
}
