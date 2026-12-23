import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";
import { expectForestStill } from "./forest-motion";

const saveKey = "emberwood:forest-edge:v1";
function paletteMask(page: Page) {
  return page.locator(".forest-map canvas").evaluate((element) => {
    const { data } = (element as HTMLCanvasElement)
      .getContext("2d")!
      .getImageData(321, 177, 16, 9);
    let mask = "";
    for (let i = 0; i < data.length; i += 4)
      mask +=
        data[i] === 240 && data[i + 1] === 223 && data[i + 2] === 190
          ? "1"
          : "0";
    return mask;
  });
}

test("Forest Edge Ghostclaw scuttles only in the high cavern pool and is still in reduced motion", async ({
  page,
}) => {
  const stageShore = async (day: number, x: number, y: number) => {
    await page.evaluate(
      ({ key, day, x, y }) => {
        const state = JSON.parse(localStorage.getItem(key)!);
        Object.assign(state, {
          day,
          minute: 420,
          player: { x, y },
          night: null,
        });
        localStorage.setItem(key, JSON.stringify(state));
      },
      { key: saveKey, day, x, y },
    );
    await page.reload();
    await expect(page.getByRole("region", { name: "Expedition map" })).toBeVisible();
  };
  await page.clock.install();
  await page.goto("/forest-edge.html");
  await expect(page.getByRole("region", { name: "Expedition map" })).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByText("Progress saved on this device.")).toBeVisible();
  expect(await paletteMask(page)).not.toContain("1");
  await stageShore(4, 30, 20);
  await page.keyboard.press("e");
  await expect(page.getByText("Underriver Cavern · Mud floor")).toBeVisible();
  expect(await paletteMask(page)).not.toContain("1");
  await page.getByRole("button", { name: "Stone shaft", exact: true }).click();
  await page.getByRole("button", { name: "Tie the old well rope" }).click();
  await page
    .getByRole("button", { name: "Gate to shore", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Follow the entrance back to shore" })
    .click();

  await stageShore(7, 26, 13);
  await page
    .getByRole("button", { name: "Descend the well with the rope" })
    .click();
  await expect(page.getByText("Underriver Cavern · High shelf")).toBeVisible();
  const live = await paletteMask(page);
  expect(live).toContain("1");
  await expect.poll(() => paletteMask(page), { timeout: 7000 }).not.toBe(live);
  await page.emulateMedia({ reducedMotion: "reduce" });
  const frozen = Array.from({ length: 16 * 9 }, (_, i) =>
    [2 * 16 + 9, 4 * 16 + 4, 6 * 16 + 9].includes(i) ? "1" : "0",
  ).join("");
  await expect.poll(() => paletteMask(page)).toBe(frozen);
  await page.reload();
  await expect(page.getByText("Underriver Cavern · High shelf")).toBeVisible();
  await expect.poll(() => paletteMask(page)).toBe(frozen);
  await expectForestStill(page, 2200, async () => {
    expect(await paletteMask(page)).toBe(frozen);
  });
  expect(
    await page.evaluate(
      (key) => localStorage.getItem(key)?.includes("Ghostclaw"),
      saveKey,
    ),
  ).toBe(false);
});
