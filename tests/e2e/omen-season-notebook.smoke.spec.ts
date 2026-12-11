import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

const url = "/survival.html?omenDebug=1";
const slot = "emberwood-survival-1:g6-52";
async function checkpoint(page: Page, day: number, seconds: number) {
  await page.goto("/env.json");
  await page.evaluate(
    ({ slot, day, seconds }) => {
      const save = JSON.parse(localStorage.getItem(slot)!);
      save.survival.age = (day - 1) * seconds + 1;
      localStorage.setItem(slot, JSON.stringify(save));
    },
    { slot, day, seconds },
  );
  await page.goto(url);
  await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
}

test("the climate notebook counts this year's observations without losing older notes", async ({
  page,
}) => {
  await page.goto(url);
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
  await page.locator("#saveFarm").click();
  const seconds = await page.evaluate(
    () => Reflect.get(window, "emberwoodSurvey").snapshot().daySeconds,
  );
  const open = () => page.locator("#omenOpen").click();
  const close = () => page.locator("#omenClose").click();
  const records = () => page.locator("#omenRecords").click();
  const today = () => page.locator("#omenToday").click();
  const read = () =>
    page.getByRole("button", { name: "Verify seasonal sign" }).click();
  const winter = page.getByRole("heading", { name: /^Winter ·/ });
  const sun = page.getByText(/^Low winter sun · /);

  await checkpoint(page, 4, seconds);
  await open();
  await records();
  await expect(winter).toHaveText("Winter · 0/2 signs this year");
  await expect(sun).toContainText("Not recorded this year");
  await today();
  await read();
  await expect(page.locator("#omenStatus")).toContainText("Low winter sun");
  await records();
  await expect(winter).toHaveText("Winter · 1/2 signs this year");
  await expect(sun).toContainText("Recorded this year");
  await expect(sun).toContainText("Y1 D4");
  await close();

  await checkpoint(page, 15, seconds);
  await open();
  await records();
  await expect(winter).toHaveText("Winter · 0/2 signs this year");
  await expect(sun).toContainText("Not recorded this year");
  await expect(sun).toContainText("Y1 D4");
  await today();
  await read();
  await records();
  await expect(winter).toHaveText("Winter · 1/2 signs this year");
  await expect(sun).toContainText("Y1 D4");
  await expect(sun).toContainText("Y2 D15");
  await close();
  await page.reload();
  await open();
  await records();
  await expect(winter).toHaveText("Winter · 1/2 signs this year");
  await expect(sun).toContainText(/Y1 D4.*Y2 D15/);
});
