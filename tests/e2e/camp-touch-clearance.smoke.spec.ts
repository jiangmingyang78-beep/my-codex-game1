import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

const strip = "main > [data-world-menu]";
const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });

async function camp(page: Page) {
  await page.goto("./");
  await button(page, "New Game").tap();
  const repair = button(page, "Repair dais · 1 wood");
  await repair.waitFor();
  return repair;
}

function published(page: Page) {
  return page.evaluate(() => {
    const prefix =
      "emberwood:v6:release:" + localStorage.getItem("emberwood:v6:recent");
    const manifest = JSON.parse(localStorage.getItem(prefix + ":manifest")!).data;
    const save = JSON.parse(
      localStorage.getItem(prefix + ":survival:" + manifest.shards.survival.slot)!,
    );
    return {
      active: manifest.active,
      events: manifest.events.map((event: { kind: string }) => event.kind),
      transfers: manifest.receipts.length,
      wood: save.survival.stock["cailiao-0001"],
      stone: save.survival.stock["cailiao-0002"],
    };
  });
}

// Hit-test in the current viewport. Locator.tap() could scroll the obstruction away.
async function target(control: Locator) {
  const { x, y, misses } = await control.evaluate((element) => {
    const box = element.getBoundingClientRect();
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    const misses = [];
    for (const [px, py] of [
      [x, y],
      [box.left + 4, box.top + 4],
      [box.right - 4, box.top + 4],
      [box.left + 4, box.bottom - 4],
      [box.right - 4, box.bottom - 4],
    ]) {
      const hit = document.elementFromPoint(px, py);
      if (!element.contains(hit)) {
        misses.push({ px, py, hit: hit?.textContent ?? "outside viewport" });
      }
    }
    return { x, y, misses };
  });
  expect(misses, control.toString()).toEqual([]);
  return { x, y };
}

async function alignPad(page: Page) {
  const right = page.locator('[data-key="arrowright"]');
  await right.evaluate((node) => node.scrollIntoView({ block: "end" }));
  const { x, y } = await target(right);
  await page.touchscreen.tap(x, y);
}

async function save(page: Page) {
  await page.locator("#saveFarm").tap();
  await expect(page.locator("#message")).toContainText("World saved");
  return published(page);
}

test.describe("Camp touch clearance", () => {
  test.use({
    viewport: { width: 844, height: 390 },
    hasTouch: true,
    isMobile: process.env.E2E_BROWSER !== "firefox",
  });

  test("Attack and Interact cannot pay for the dais or travel", async ({ page }) => {
    const repair = await camp(page);
    const before = await published(page);
    await alignPad(page);
    for (const key of [" ", "e"]) {
      const { x, y } = await target(page.locator(`[data-key="${key}"]`));
      await page.touchscreen.tap(x, y);
    }
    expect(await save(page)).toEqual(before);
    await expect(repair).toBeVisible();
  });

  test("the unrepaired strip stays clear on tall touch screens", async ({ page }) => {
    const repair = await camp(page);
    const before = await published(page);
    for (const [width, height] of [[844, 641], [1024, 768], [1280, 800], [820, 1180]]) {
      await page.setViewportSize({ width, height });
      await alignPad(page);
      for (const key of [" ", "e"]) {
        const { x, y } = await target(page.locator(`[data-key="${key}"]`));
        await page.touchscreen.tap(x, y);
      }
      await expect(repair).toBeVisible();
    }
    expect(await save(page)).toEqual(before);
  });

  test("repeating a portrait repair tap stays in camp until Past is chosen", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const repair = await camp(page);
    const before = await published(page);
    const { x, y } = await target(repair);
    await page.touchscreen.tap(x, y);
    const past = button(page, "Past");
    await past.waitFor();
    const replacement = await page.evaluate(
      ({ x, y }) => document.elementFromPoint(x, y)?.closest("button, select")?.textContent,
      { x, y },
    );
    await page.touchscreen.tap(x, y);
    expect(replacement).toBeUndefined();
    expect(await save(page)).toEqual({
      ...before,
      wood: before.wood - 1,
      events: ["present.dais_repaired"],
    });
    await past.tap();
    await page.locator("[data-past-anchor]").waitFor();
  });

  test("the repaired strip stays clear across the narrow layout boundary", async ({ page }) => {
    await (await camp(page)).tap();
    await button(page, "Past").waitFor();
    for (const width of [760, 761, 844]) {
      await page.setViewportSize({ width, height: 390 });
      await alignPad(page);
      await target(page.locator('[data-key=" "]'));
      await target(page.locator('[data-key="e"]'));
      await expect(page.locator(strip)).not.toBeInViewport();
    }
  });

  for (const era of ["Past", "Future · Deer"]) {
    test(`the open ${era} receipt leaves both actions clear`, async ({ page }) => {
      await (await camp(page)).tap();
      await button(page, era).tap();
      await button(page, "Return to present").tap();
      const card = page.locator("[data-receipt]");
      await card.waitFor();
      await expect(card.locator("summary")).toContainText(era);
      await expect(card).toHaveJSProperty("open", true);
      await alignPad(page);
      await target(page.locator('[data-key=" "]'));
      await target(page.locator('[data-key="e"]'));
      await expect(card).not.toBeInViewport();
    });
  }
});

test("desktop camp keeps its fixed travel strip", async ({ page }) => {
  await page.goto("./");
  await button(page, "New Game").click();
  await button(page, "Repair dais · 1 wood").waitFor();
  await expect(page.locator(strip)).toHaveCSS("position", "fixed");
  await expect(page.locator(strip)).toBeInViewport();
});
