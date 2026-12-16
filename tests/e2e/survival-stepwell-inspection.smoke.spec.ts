import { expect, test } from "./browser-fixture";

test("the Baoli Stepwell explains its passive refill and summer crystal charge", async ({
  page,
}) => {
  await page.goto("/survival.html");
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toContainText("52");
  await page.locator("#saveFarm").click();
  await page.goto("/env.json");
  const key = await page.evaluate(() => {
    const slot = Object.keys(localStorage).find((k) =>
      /^emberwood-survival-1:g\d+-52$/.test(k),
    );
    if (!slot) throw new Error("Missing the disposable Survival world");
    const raw = localStorage.getItem(slot);
    if (!raw) throw new Error("Missing saved world");
    const save = JSON.parse(raw);
    const live = save.survival;
    live.age = 6 * 192 + 20;
    live.peacefulNight = true;
    live.stock["cailiao-0005"] = 0;
    live.stock["cailiao-0043"] = 1;
    live.survivalCondition.coldCharge = 0;
    live.builds["856"] = "jianzhu-0021";
    live.myth.facilitiesByTile = { "6,17": { id: "baoli_stepwell" } };
    localStorage.setItem(slot, JSON.stringify(save));
    return slot;
  });
  await page.goto("/survival.html");
  await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
  await expect(page.locator("#survivalSeason")).toHaveText("Summer heat");
  await expect(
    page.locator("#quickSlots").getByRole("button", { name: /Watering Can/ }),
  ).toHaveAttribute("aria-pressed", "false");
  const bounds = await page.locator("#game").boundingBox();
  if (!bounds) throw new Error("Missing the game canvas");
  await page.mouse.move(
    bounds.x + (208 * bounds.width) / 384,
    bounds.y + (128 * bounds.height) / 224,
  );
  await page.keyboard.press("F1");
  const details = page.getByRole("complementary", { name: "World details" });
  await expect(details).toContainText("Baoli Stepwell");
  await expect(details).toContainText("Automatic refill");
  await expect(details).toContainText("Within 5 tiles · No tool needed");
  await expect(details).toContainText("Summer");
  await expect(details).toContainText(
    "Cools nearby air and recharges a carried Frost Crystal.",
  );
  await expect(details).toContainText("Crystal recharge");
  await expect(details).toContainText(/Recharging a carried Frost Crystal · \d{1,2}%/);
  const charge = async () =>
    Number((await details.textContent())?.match(/Crystal · (\d+)%/)?.[1]);
  const initialCharge = await charge();
  await expect.poll(charge).toBeGreaterThan(initialCharge);
  await page.keyboard.press("Escape");

  await expect(page.locator("#thermalItems")).toContainText(
    /Frost Crystal [1-9]\d*%/,
  );
  await page.locator("#saveFarm").click();
  const saved = await page.evaluate((slot) => {
    const raw = localStorage.getItem(slot);
    if (!raw) throw new Error("Missing stepwell checkpoint");
    return JSON.parse(raw).survival;
  }, key);
  expect(saved.stock["cailiao-0005"]).toBe(6);
  expect(saved.stock["cailiao-0043"]).toBe(1);
  expect(saved.survivalCondition.coldCharge).toBeGreaterThan(0);
  expect(saved.myth.facilitiesByTile["6,17"]).toEqual({ id: "baoli_stepwell" });
});
