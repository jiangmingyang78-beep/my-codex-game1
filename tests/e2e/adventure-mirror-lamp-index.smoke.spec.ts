import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("Outpost no longer filters the world list each tick and still lights the last lamp", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const hits = { scans: 0, objects: 0 };
    Reflect.set(window, "mirrorWorldScans", hits);
    const filter = Array.prototype.filter;
    Array.prototype.filter = function (callback, receiver) {
      const predicate = Function.prototype.toString.call(callback);
      if (
        predicate.includes("mirror_lamp") &&
        predicate.includes("regionId") &&
        predicate.includes("changesByObjectId")
      ) {
        hits.scans++;
        hits.objects += this.length;
      }
      return Reflect.apply(filter, this, [callback, receiver]);
    };
  });
  const changes = Object.fromEntries(
    [1, 2].map((index) => [
      `blackened_outpost_lamp_${index}`,
      { lit: true, opened: false },
    ]),
  );
  await page.clock.install();
  await restore(page, {
    elapsed: 85,
    weather: "clear",
    hero: { x: 2503.5, y: 1143.5, light: 100, invulnerableSec: 60 },
    changes,
  });
  // Continue returns before the restored Adventure HUD mounts.
  await expect(button(page, "Pause")).toBeVisible({ timeout: 10_000 });
  const lamp = page.getByRole("button", {
    name: /Light the brass mirror lamp/,
  });
  await expect(lamp).toBeVisible();
  const count = () =>
    page.evaluate(() => Reflect.get(window, "mirrorWorldScans"));
  const before = await count();
  await page.clock.runFor(384);
  const after = await count();
  const scans = after.scans - before.scans;
  const objects = after.objects - before.objects;
  expect({ scans, objects }).toEqual({ scans: 0, objects: 0 });

  await page.keyboard.press("e", { delay: 100 });
  await expect(lamp).toBeHidden();
  await expect(
    page.getByRole("button", { name: /Collect Ember Dust/ }),
  ).toBeVisible();
  await button(page, "Pause").click();
  await button(page, "Save progress").click();
  const lit = await page.evaluate(() => {
    const raw = localStorage.getItem("emberwood-torch:run:v1");
    if (!raw) throw new Error("Missing disposable Adventure save");
    const { state } = JSON.parse(raw);
    return [1, 2, 3].map((index) =>
      Boolean(state.changesByObjectId[`blackened_outpost_lamp_${index}`]?.lit),
    );
  });
  expect(lit).toEqual([true, true, true]);
  console.log(JSON.stringify({ scans, objects }));
});
