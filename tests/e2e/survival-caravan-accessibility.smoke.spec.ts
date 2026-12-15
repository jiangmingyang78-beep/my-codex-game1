import { expect, test } from "./browser-fixture";

test("Caravan buttons describe their own route, order, costs and rewards before and after delivery", async ({
  page,
}) => {
  const start = page.locator('[data-ocid="title.survival_button"]');
  const tech = page.locator("#openTech");
  await page.goto("/");
  await start.click();
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("42");
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toContainText("42");
  await page.locator("#saveFarm").click();
  await page.goto("/");
  const key = await page.evaluate(() => {
    const key = Object.keys(localStorage).find(
      (entry) =>
        entry.includes("emberwood-survival-1") && entry.endsWith("-42"),
    );
    if (!key) throw new Error("Missing seed 42");
    const save = JSON.parse(localStorage.getItem(key) ?? "null");
    for (const item of [
      "cailiao-0001",
      "cailiao-0002",
      "cailiao-0006",
      "shiwu-0004",
      "cailiao-0025",
      "cailiao-0026",
    ]) {
      save.survival.stock[item] = 10;
    }
    localStorage.setItem(key, JSON.stringify(save));
    return key;
  });
  await start.click();
  await tech.click();
  const hearth = page.locator('#supplyOrders [data-route="hearth"]');
  const ridge = page.locator('#supplyOrders [data-route="ridge"]');
  const orderDescription = async (button: typeof hearth) => {
    const terms = await button.locator("..").locator("p").allInnerTexts();
    const name = terms[0];
    const [cost, reward] = terms[1].split(/\r?\n/);
    expect(cost.trim()).toMatch(/^Bring .+×\d+/);
    expect(reward.trim()).toMatch(/^Receive .+×\d+/);
    return [name, cost, reward].map((term) => term.trim()).join(" ");
  };
  for (const [button, name] of [
    [hearth, "Hearth Caravan"],
    [ridge, "Ridge Caravan"],
  ] as const) {
    await expect(button).toBeEnabled();
    await expect(button).toHaveText("Deliver");
    await expect(button).toHaveAccessibleName(`Deliver ${name} · Rank 1`);
    await expect(button).toHaveAccessibleDescription(await orderDescription(button));
  }
  await ridge.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#techStatus")).toContainText("Ridge Caravan");
  for (const [button, name] of [
    [hearth, "Hearth Caravan"],
    [ridge, "Ridge Caravan"],
  ] as const) {
    await expect(button).toBeDisabled();
    await expect(button).toHaveText("Tomorrow");
    await expect(button).toHaveAccessibleName(`Tomorrow ${name} · Rank 1`);
    await expect(button).toHaveAccessibleDescription(await orderDescription(button));
  }
  await expect(page.locator("#supplyStatus")).toBeFocused();
  const ledger = await page.evaluate(
    (key) =>
      JSON.parse(localStorage.getItem(key) ?? "null").survival.supplyLedger,
    key,
  );
  expect(ledger).toEqual({ lastDay: 1, deliveries: { hearth: 0, ridge: 1 } });
});
