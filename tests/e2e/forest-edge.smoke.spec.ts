import { expect, test } from "./browser-fixture";

test("Forest Edge plays from the title, builds a fence, and reloads the expedition", async ({ page }) => {
  test.setTimeout(55_000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
  await page.getByRole("link", { name: /Forest Edge/ }).click();
  await expect(page).toHaveURL(/forest-edge\.html$/);
  await expect(page.getByRole("heading", { name: "Forest Edge", exact: true })).toBeVisible();
  const canvas = page.locator(".forest-map canvas");
  await expect(canvas).toBeVisible();
  await expect.poll(() => canvas.evaluate((node) => {
    const ctx = (node as HTMLCanvasElement).getContext("2d");
    return ctx?.getImageData(8, 8, 1, 1).data[1];
  })).toBeGreaterThan(30);
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByText(/Day 1 · 08:05/)).toBeVisible();
  await page.getByRole("button", { name: /Clear a forest window/ }).click();
  await expect(page.getByText(/Felled 10 trees/)).toBeVisible({ timeout: 8000 });
  await page.getByRole("button", { name: "Garden", exact: true }).click();
  await page.getByRole("button", { name: /Build a garden fence/ }).click();
  await expect(page.getByText(/fenced the north edge/)).toBeVisible();
  await page.getByRole("button", { name: "Cabin", exact: true }).click();
  await page.getByRole("button", { name: "Wait at the cabin until dusk" }).click();
  await expect(page.getByText(/Day 1 · .* · Night/)).toBeVisible();
  await page.reload();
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
  await page.reload();
  await expect(page.getByText(/Day 1 · 08:00/)).toBeVisible();
  await page.getByRole("link", { name: "Main menu" }).click();
  await expect(page.getByRole("heading", { name: "Emberwood: Last Torch" })).toBeVisible();
  expect(errors).toEqual([]);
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
    await page.goto("/forest-edge.html");
    await page.evaluate(() => localStorage.setItem("emberwood:forest-edge:v1", "{bad JSON"));
    await page.reload();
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
