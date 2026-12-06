import { expect, test } from "./browser-fixture";

test("the angler explains the next step and pays once for a night observation", async ({
  page,
}) => {
  await page.goto("/survival.html");
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
  await page.locator("#saveFarm").click();
  const slot = "emberwood-survival-1:g6-52";
  const enterAt = async (x: number, y: number, age: number) => {
    await page.goto("/env.json");
    await page.evaluate(
      ({ slot, x, y, age }) => {
        const save = JSON.parse(localStorage.getItem(slot)!);
        save.hero.x = x * 16 + 8;
        save.hero.y = y * 16 + 8;
        save.survival.age = age;
        save.survival.fuel = 100;
        save.survival.iceFishingLayout = {
          spots: [{ x: 2, y: 18, dx: -1, dy: 0 }],
        };
        localStorage.setItem(slot, JSON.stringify(save));
      },
      { slot, x, y, age },
    );
    await page.goto("/survival.html");
    await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
  };
  const open = () => page.locator("#omenOpen").click();
  const status = page.locator("#omenStatus");
  const consult = () =>
    page.getByRole("button", { name: "Consult angler / record float" }).click();
  const close = () => page.locator("#omenClose").click();
  const read = () =>
    page.evaluate((key) => {
      const { survival } = JSON.parse(localStorage.getItem(key)!);
      return {
        wheat: survival.stock["cailiao-0006"] ?? 0,
        assignment: survival.omens.assignment ?? null,
        reports: survival.omens.reports ?? [],
      };
    }, slot);
  await enterAt(5, 17, 25);
  await open();
  await consult();
  await expect(status).toContainText("at night");
  const posted = await read();
  expect(posted.assignment.result).toBeUndefined();
  await enterAt(3, 18, 25);
  await open();
  await consult();
  await expect(status).toHaveText(
    "The angler needs a nighttime observation. Return after dark.",
  );
  expect(await read()).toEqual(posted);
  await enterAt(3, 18, 146);
  await open();
  await consult();
  await expect(status).toHaveText(
    "Cast a line at an ice fishing hole, then record the float.",
  );
  expect(await read()).toEqual(posted);
  await close();
  const action = page.locator("#iceFishingAction");
  await expect(action).toBeVisible();
  await action.click();
  await open();
  await consult();
  await expect(status).toHaveText(
    "Observation recorded. Report to the hearth board.",
  );
  const recorded = await read();
  expect(recorded.assignment.result).toMatch(/quiet water|fish near shore/);
  expect(recorded.wheat).toBe(posted.wheat);
  await enterAt(3, 18, 146);
  await open();
  await consult();
  await expect(status).toHaveText(
    "Observation already recorded. Return to the hearth board.",
  );
  expect(await read()).toEqual(recorded);
  await enterAt(5, 17, 146);
  await open();
  await consult();
  await expect(status).toContainText("survey received");
  const paid = await read();
  expect(paid.wheat).toBe(posted.wheat + 1);
  expect(paid.reports).toHaveLength(1);
  expect(paid.assignment).toBeNull();
  await enterAt(5, 17, 146);
  await open();
  await consult();
  await expect(status).toContainText("Last time:");
  expect((await read()).wheat).toBe(paid.wheat);
  expect((await read()).reports).toEqual(paid.reports);
});
