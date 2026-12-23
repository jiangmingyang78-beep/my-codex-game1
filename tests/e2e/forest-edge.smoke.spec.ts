import type { Page, Request } from "@playwright/test";
import { expect, test } from "./browser-fixture";

async function openForest(page: Page, reload = false) {
  const failedScripts: string[] = [];
  const failed = (request: Request) => {
    if (request.resourceType() === "script") {
      failedScripts.push(new URL(request.url()).pathname + " " + request.failure()?.errorText);
    }
  };
  page.on("requestfailed", failed);
  try {
    if (reload) await page.reload();
    else await page.goto("/forest-edge.html");
    expect(failedScripts, "Forest Edge script loads").toEqual([]);
    await expect(page.getByRole("region", { name: "Expedition map" })).toBeVisible();
    // ForestMap draws in its mount effect. A visible container alone can still be blank.
    await expect.poll(() => page.locator(".forest-map canvas").evaluate((node) =>
      (node as HTMLCanvasElement).getContext("2d")!.getImageData(8, 8, 1, 1).data[3],
    )).toBe(255);
  } finally {
    page.off("requestfailed", failed);
  }
}

test("Forest Edge plays from its URL, builds a fence, and reloads the expedition", async ({ page }) => {
  test.setTimeout(55_000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await openForest(page);
  await expect(page).toHaveURL(/forest-edge\.html$/);
  await expect(page.getByRole("heading", { name: "Forest Edge", exact: true })).toBeVisible();
  const canvas = page.locator(".forest-map canvas");
  await expect(canvas).toBeVisible();
  await expect.poll(() => canvas.evaluate((node) => {
    const ctx = (node as HTMLCanvasElement).getContext("2d");
    return ctx?.getImageData(8, 8, 1, 1).data[1];
  })).toBeGreaterThan(30);
  const box = (await canvas.boundingBox())!;
  const leftTile = {
    x: box.x + (6.5 * box.width) / 36,
    y: box.y + (16.5 * box.height) / 22,
  };
  await page.mouse.move(leftTile.x, leftTile.y);
  await page.mouse.down();
  await page.mouse.move(leftTile.x + box.width / 36, leftTile.y);
  await page.mouse.up();
  await expect(page.getByText(/Day 1 · 08:00/)).toBeVisible();
  await page.mouse.click(leftTile.x, leftTile.y);
  await expect(page.getByText(/Day 1 · 08:05/)).toBeVisible();
  await page.getByRole("button", { name: /Clear a forest window/ }).click();
  await expect(page.getByText(/Felled 10 trees/)).toBeVisible({ timeout: 8000 });
  await page.getByRole("button", { name: "Garden", exact: true }).click();
  await page.getByRole("button", { name: /Build a garden fence/ }).click();
  await expect(page.getByText(/fenced the north edge/)).toBeVisible();
  await page.getByRole("button", { name: "Cabin", exact: true }).click();
  await page.getByRole("button", { name: "Wait at the cabin until dusk" }).click();
  await expect(page.getByText(/Day 1 · .* · Night/)).toBeVisible();
  await openForest(page, true);
  await expect(page.getByText(/Day 1 · .* · Night/)).toBeVisible();
  await page.keyboard.press("e");
  await expect(page.getByText(/Day 2 · 07:00/)).toBeVisible();
  await page.getByRole("button", { name: "Garden", exact: true }).click();
  await page.getByRole("button", { name: "Harvest the garden" }).click();
  await expect(page.getByText(/You packed the vegetables/)).toBeVisible();
  await page.getByRole("button", { name: "Restart", exact: true }).click();
  await page.getByRole("button", { name: "Keep playing" }).click();
  await expect(page.getByText(/Day 2 ·/)).toBeVisible();
  await page.getByRole("button", { name: "Restart", exact: true }).click();
  await page.getByRole("button", { name: "Restart expedition" }).click();
  await expect(page.getByText(/Day 1 · 08:00/)).toBeVisible();
  await openForest(page, true);
  await expect(page.getByText(/Day 1 · 08:00/)).toBeVisible();
  await page.getByRole("link", { name: "Main menu" }).click();
  await expect(page.getByRole("heading", { name: "Emberwood: Last Torch" })).toBeVisible();
  expect(errors).toEqual([]);
});

const forestKey = "emberwood:forest-edge:v1";

async function forestCheckpoint(page: Page, day: number, x: number, y: number) {
  await page.evaluate(({ key, day, x, y }) => {
    const state = JSON.parse(localStorage.getItem(key)!);
    state.day = day;
    state.minute = 420;
    state.player = { x, y };
    state.night = null;
    localStorage.setItem(key, JSON.stringify(state));
  }, { key: forestKey, day, x, y });
  await openForest(page, true);
}

async function prepareForest(page: Page) {
  await openForest(page);
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByText("Progress saved on this device.")).toBeVisible();
}

test("Forest Edge shows distinct low and high cavern levels and reloads a visit", async ({ page }) => {
  await prepareForest(page);
  await forestCheckpoint(page, 4, 30, 20);
  await expect(page.getByRole("button", { name: "Underriver Gate", exact: true })).toContainText("Gate exposed");
  await page.keyboard.press("e");
  await expect(page.getByText("Underriver Cavern · Mud floor")).toBeVisible();
  const canvas = page.locator(".forest-map canvas");
  const floorColor = () => canvas.evaluate((element) =>
    Array.from((element as HTMLCanvasElement).getContext("2d")!.getImageData(10 * 16 + 9, 14 * 16 + 9, 1, 1).data).join(","));
  await expect.poll(floorColor).toBe("116,101,75,255");
  await page.getByRole("button", { name: "Stone shaft", exact: true }).click();
  const examineShaft = page.getByRole("button", { name: "Examine the stone shaft" });
  const tieRope = page.getByRole("button", { name: "Tie the old well rope" });
  const log = page.locator(".forest-log");
  await examineShaft.click();
  await expect(log).toContainText("You can fasten the old rope");
  await tieRope.click();
  await openForest(page, true);
  await expect(page.getByText("Underriver Cavern · Mud floor")).toBeVisible();
  await examineShaft.click();
  await expect(log).toContainText("The rope is already tied.");
  await expect(log).toContainText("At high water, use the High-bank Well");
  await expect(tieRope).toHaveCount(0);
  await page.getByRole("button", { name: "Gate to shore", exact: true }).click();
  await page.getByRole("button", { name: "Follow the entrance back to shore" }).click();
  await forestCheckpoint(page, 7, 26, 13);
  await expect(page.getByRole("button", { name: "High-bank Well", exact: true })).toContainText("Well accessible");
  await page.getByRole("button", { name: "Descend the well with the rope" }).click();
  await expect(page.getByText("Underriver Cavern · High shelf")).toBeVisible();
  await expect.poll(floorColor).not.toBe("116,101,75,255");
  await page.getByRole("button", { name: "High shelf", exact: true }).click();
  await page.getByRole("button", { name: "Gather a lantern fern and fruit seeds" }).click();
  await expect(page.getByText(/You took a lantern fern/)).toBeVisible();
});

test("Forest Edge keeps weir and legacy actions in one save and retries an interrupted inheritance", async ({ page }) => {
  await prepareForest(page);
  await forestCheckpoint(page, 1, 27, 16);
  await page.getByRole("button", { name: "Open two gaps in the weir" }).click();
  await expect(page.getByText(/next return flow will feed both side channels/)).toBeVisible();
  await forestCheckpoint(page, 3, 34, 5);
  await page.getByRole("button", { name: /Weave a reed nursery/ }).click();
  await forestCheckpoint(page, 15, 32, 5);
  await page.getByRole("button", { name: "Leave a landmark and start the next expedition" }).click();
  const dialog = page.getByRole("dialog", { name: "What should the next expedition inherit?" });
  await expect(dialog).toHaveAccessibleDescription(
    "This replaces your current expedition. Only the landmark and field map carry over. The next expedition starts on Day 1.",
  );
  const trigger = page.getByRole("button", { name: "Leave a landmark and start the next expedition" });
  await expect(dialog.getByRole("button", { name: "Keep current expedition" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
  await expect(page.getByText(/Day 15 ·/)).toBeVisible();
  await trigger.press("Enter");
  await dialog.getByLabel("Field map").selectOption("weir");
  await page.evaluate((key) => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (name, value) {
      if (name === key) {
        Storage.prototype.setItem = write;
        throw new DOMException("Test storage failure", "QuotaExceededError");
      }
      write.call(this, name, value);
    };
  }, forestKey);
  await dialog.getByRole("button", { name: "Start new expedition with legacy" }).click();
  await expect(dialog.getByRole("alert")).toBeVisible();
  await expect.poll(() => page.evaluate((key) => JSON.parse(localStorage.getItem(key)!).day, forestKey)).toBe(15);
  await dialog.getByRole("button", { name: "Start new expedition with legacy" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText(/Day 1 · 08:00/)).toBeVisible();
  await openForest(page, true);
  const inherited = page.getByRole("button", { name: /Inherited field map/ });
  await expect(inherited).toContainText("Weir set to split the next flow");
  await expect(inherited).toHaveAttribute("aria-pressed", "false");
  await inherited.click();
  await expect(inherited).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "Open two gaps in the weir" })).toBeVisible();
  await expect(inherited).toHaveAttribute("aria-pressed", "false");
});

test("Forest Edge accepts touch map input and recovers from invalid stored data", async ({ browser, baseURL }) => {
  const context = await browser.newContext({
    baseURL,
    viewport: { width: 390, height: 780 },
    hasTouch: true,
    reducedMotion: "reduce",
  });
  try {
    const page = await context.newPage();
    await openForest(page);
    await page.evaluate(() => localStorage.setItem("emberwood:forest-edge:v1", "{bad JSON"));
    await openForest(page, true);
    await expect(page.getByText(/saved expedition could not be read/)).toBeVisible();
    const canvas = page.locator(".forest-map canvas");
    await expect(canvas).toBeVisible();
    const box = (await canvas.boundingBox())!;
    await canvas.tap({ position: { x: box.width * 7.5 / 36, y: box.height * 17.5 / 22 } });
    await expect(page.getByText(/Day 1 · 08:05/)).toBeVisible();
    await page.getByRole("button", { name: /Cut a side opening/ }).tap();
    await expect(page.getByText(/Felled 4 trees/)).toBeVisible({ timeout: 8000 });
    await expect(page.getByText("Progress saved on this device.")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  } finally {
    await context.close();
  }
});
