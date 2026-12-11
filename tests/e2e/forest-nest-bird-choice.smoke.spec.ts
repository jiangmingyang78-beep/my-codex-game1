import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

const key = "emberwood:forest-edge:v1";

async function stopAt(
  page: Page,
  point: { x: number; y: number },
  day?: number,
) {
  await page.evaluate(
    ({ key, point, day }) => {
      const state = JSON.parse(localStorage.getItem(key)!);
      if (day !== undefined) state.day = day;
      state.player = point;
      localStorage.setItem(key, JSON.stringify(state));
    },
    { key, point, day },
  );
  await page.reload();
}

const action = (page: Page, name: string | RegExp) =>
  page.getByRole("button", { name, exact: typeof name === "string" });
const cabin = { x: 6, y: 17 };
const southBank = { x: 32, y: 20 };
const northBank = { x: 32, y: 5 };
const dawn = async (page: Page, day: number) => {
  await stopAt(page, cabin);
  await action(page, "Wait at the cabin until dusk").click();
  await action(page, "Sleep until dawn").click();
  await expect(page.getByText(new RegExp(`Day ${day} · 07:00`))).toBeVisible();
};
const water = (page: Page) =>
  page.evaluate((key) => JSON.parse(localStorage.getItem(key)!).water, key);

for (const loose of [false, true]) {
  test(`Forest Edge ${loose ? "releases the island and misses" : "keeps the island and observes"} the southern nest birds`, async ({
    page,
  }) => {
    await page.goto("/forest-edge.html");
    await expect(page.getByRole("region", { name: "Expedition map" })).toBeVisible();
    await page.keyboard.press("ArrowLeft");
    await expect(
      page.getByText("Progress saved on this device."),
    ).toBeVisible();
    await stopAt(page, northBank, 6);
    await action(page, "Loosen the mooring rope").click();
    await dawn(page, 7);
    await stopAt(page, southBank);
    const waitForIsland = /Wait on dry land (for the island|until 12:00)/;
    await action(page, waitForIsland).click();
    await expect(page.getByText(/Day 7 · 12:00/)).toBeVisible();
    const warning = action(
      page,
      "Loosen the mooring rope · Skips tomorrow’s nest birds",
    );
    await expect(warning).toBeVisible();
    expect((await water(page)).nest).toMatchObject({
      berth: "south",
      bound: true,
      voyage: null,
    });
    if (loose) await warning.click();
    await dawn(page, 8);
    await stopAt(page, southBank);
    const waitForBirds = action(page, "Wait for the nest birds");
    if (loose) {
      await expect(waitForBirds).toHaveCount(0);
      expect((await water(page)).chamber.roots).toBe(false);
      await stopAt(page, northBank);
      await action(page, waitForIsland).click();
      await expect(page.getByText(/Day 8 · 12:00/)).toBeVisible();
      expect((await water(page)).nest.berth).toBe("north");
    } else {
      await expect(warning).toHaveCount(0);
      await waitForBirds.click();
      await expect(page.getByText(/Day 8 · 09:31/)).toBeVisible();
      await action(page, "Watch where the nest birds fly").click();
      await expect(page.locator(".forest-log")).toContainText("Willow roots");
      await page.reload();
      expect((await water(page)).chamber).toMatchObject({
        roots: true,
        rope: false,
      });
      await action(page, "High-bank Well").click();
      await action(page, "Descend the well by the willow roots").click();
      await expect(
        page.getByText("Underriver Cavern · High shelf", { exact: true }),
      ).toBeVisible();
    }
  });
}
