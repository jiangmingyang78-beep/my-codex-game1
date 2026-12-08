import { expect, test } from "./browser-fixture";

const key = "emberwood-survival-1:g6-52";

test("Map edits distinguish an active change from a saved change and can be retried", async ({
  page,
}) => {
  await page.goto("/survival.html");
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
  await page.locator("#saveFarm").click();
  const message = page.locator("#message");
  const target = page.locator("#landmarkTarget");
  const read = () =>
    page.evaluate((slot) => {
      const saved = JSON.parse(localStorage.getItem(slot)!);
      return {
        target: saved.survival.landmarkTarget,
        marks: saved.survival.landmarks,
      };
    }, key);
  const block = (blocked: boolean) =>
    page.evaluate(
      (value) => Reflect.set(window, "mapWriteBlocked", value),
      blocked,
    );
  await page.evaluate((slot) => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (name, value) {
      if (
        this === localStorage &&
        name === slot &&
        Reflect.get(window, "mapWriteBlocked")
      )
        throw new DOMException("Disposable test quota", "QuotaExceededError");
      write.call(this, name, value);
    };
  }, key);
  await block(true);
  await page.locator("#landmarkKind").selectOption("mine");
  await page.locator("#addLandmark").click();
  await expect(message).toContainText("Added Mine at 5, 16.");
  await expect(message).toContainText("save again before leaving", {
    timeout: 1500,
  });
  await expect(target).toHaveValue("5,16");
  expect(await read()).toEqual({ target: "camp", marks: [] });

  await block(false);
  await page.locator("#saveFarm").click();
  const mine = [{ x: 5, y: 16, kind: "mine" }];
  expect(await read()).toEqual({ target: "5,16", marks: mine });

  await block(true);
  await target.selectOption("camp");
  await expect(message).toContainText("Tracking Campfire Camp.");
  await expect(message).toContainText("save again before leaving");
  expect(await read()).toEqual({ target: "5,16", marks: mine });
  await target.selectOption("5,16");
  await page.locator("#removeLandmark").click();
  await expect(message).toContainText("Removed Mine. Tracking Campfire Camp.");
  await expect(message).toContainText("save again before leaving");
  await expect(target).toBeFocused();
  await expect(target).toHaveValue("camp");
  expect(await read()).toEqual({ target: "5,16", marks: mine });

  await block(false);
  await page.locator("#saveFarm").click();
  await expect(message).toHaveText("Survival progress saved.");
  await page.reload();
  await expect(target).toHaveValue("camp");
  await expect(target.locator('option[value="5,16"]')).toHaveCount(0);
  expect(await read()).toEqual({ target: "camp", marks: [] });
});
