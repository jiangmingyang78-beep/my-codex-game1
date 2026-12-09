import { expect, test } from "./browser-fixture";

test("A camp trades once, sees tomorrow's orders, and earns rank two after sleeping", async ({page}) => {
  test.setTimeout(60_000);
  const start = page.locator('[data-ocid="title.survival_button"]');
  const tech = page.locator("#openTech");
  const hearth = page.locator('#supplyOrders button[data-route="hearth"]');
  const ridge = page.locator('#supplyOrders button[data-route="ridge"]');
  await page.goto("/");
  await start.click();
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("42");
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toContainText("42");
  await page.locator("#saveFarm").click();
  await page.goto("/");
  const key = await page.evaluate(() => {
    const key = Object.keys(localStorage).find(k => k.includes("emberwood-survival-1") && k.endsWith("-42"));
    if (!key) throw new Error("Missing seed 42");
    const slot = JSON.parse(localStorage.getItem(key)!);
    const s = slot.survival;
    delete s.supplyLedger;
    s.peacefulNight = true;
    s.age = 160;
    s.fuel = 150;
    s.builds["804"] = "jianzhu-0007";
    for (const id of ["cailiao-0001", "cailiao-0002", "cailiao-0006", "shiwu-0004", "cailiao-0025", "cailiao-0026"]) s.stock[id] = 10;
    localStorage.setItem(key, JSON.stringify(slot));
    return key;
  });
  const saved = () => page.evaluate(k => JSON.parse(localStorage.getItem(k)!).survival, key);
  await start.click();
  await tech.click();
  await expect(ridge).toBeEnabled();
  await hearth.click();
  await expect(page.locator("#techStatus")).toContainText("You received");
  await expect(page.locator("#techStatus")).not.toContainText("Reached Rank");
  await expect(ridge).toBeDisabled();
  const tomorrow = await hearth.locator("..").locator("p").first().innerText();
  expect((await saved()).supplyLedger).toMatchObject({lastDay:1, deliveries:{hearth:1,ridge:0}});
  await page.reload();
  await tech.click();
  await expect(hearth).toBeDisabled();
  await page.locator("#closeTech").click();
  const box = (await page.locator("#game").boundingBox())!;
  await page.mouse.click(box.x + 176 * box.width / 384, box.y + box.height / 2);
  await expect.poll(async () => (await saved()).winterDay).toBe(2);
  await tech.click();
  await expect(hearth.locator("..").locator("p").first()).toHaveText(tomorrow);
  await hearth.click();
  await expect(page.locator("#techStatus")).toContainText(
    "Reached Rank 2 with Hearth Caravan. New orders tomorrow.",
  );
  await expect(page.locator("#supplyStatus")).toBeFocused();
  await expect(hearth).toBeDisabled();
  await expect(ridge).toBeDisabled();
  await expect(page.locator("#supplyOrders")).toContainText("Hearth Caravan · Rank 2");
  await expect(page.locator("#supplyOrders")).toContainText("Ridge Caravan · Rank 1");
  expect((await saved()).supplyLedger).toEqual({lastDay:2,deliveries:{hearth:2,ridge:0}});
  await page.reload();
  await tech.click();
  await expect(page.locator("#supplyOrders")).toContainText("Hearth Caravan · Rank 2");
  await expect(page.locator("#techStatus")).not.toContainText("Reached Rank");
  expect((await saved()).supplyLedger).toEqual({lastDay:2,deliveries:{hearth:2,ridge:0}});
});

test("A new camp shows two orders and preserves stock when a route lacks supplies", async ({page}) => {
  await page.goto("/");
  await page.locator('[data-ocid="title.survival_button"]').click();
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("42");
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toContainText("42");
  await page.locator("#saveFarm").click();
  const read = () => page.evaluate(() => {
    const key = Object.keys(localStorage).find(k => k.includes("emberwood-survival-1") && k.endsWith("-42"))!;
    const s = JSON.parse(localStorage.getItem(key)!).survival;
    return { stock: s.stock, ledger: s.supplyLedger };
  });
  await page.locator("#openTech").click();
  await expect(page.locator("#supplyOrders article")).toHaveCount(2);
  const ridge = page.locator('[data-route="ridge"]');
  await expect(ridge).toBeDisabled();
  await expect(ridge).toContainText("Need");
  const before = await read();
  expect(before.ledger).toEqual({lastDay:0,deliveries:{hearth:0,ridge:0}});
  await ridge.dispatchEvent("click");
  expect(await read()).toEqual(before);
});
