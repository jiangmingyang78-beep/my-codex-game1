import { expect, test } from "./browser-fixture";

test("reopening a Survival blueprint keeps its unchanged price node", async ({
  page,
}) => {
  await page.goto("/survival.html");
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
  const wood = page
    .locator("#quickSlots")
    .getByRole("button", { name: /Wood/ });
  const price = page.locator("#buildCost");
  await wood.click();
  await expect(price).toContainText(/Wood/i);
  const original = await price.textContent();
  const result = await page.evaluate(() => {
    const cost = document.querySelector("#buildCost");
    if (!cost) throw new Error("Blueprint price is missing");
    const select = (key: string) => {
      const slot = [
        ...document.querySelectorAll<HTMLButtonElement>("#quickSlots button"),
      ].find((entry) => entry.getAttribute("aria-label")?.includes(key));
      if (!slot) throw new Error(`Missing quick slot ${key}`);
      slot.click();
    };
    const first = cost.firstChild;
    const watch = new MutationObserver(() => {});
    watch.observe(cost, {
      childList: true,
      characterData: true,
      subtree: true,
    });
    for (let i = 0; i < 24; i++) {
      select("Hand");
      select("Wood");
    }
    const writes = watch.takeRecords().length;
    watch.disconnect();
    return { writes, kept: first === cost.firstChild };
  });
  const baseline = process.env.EMBERWOOD_BLUEPRINT_COST_BASELINE === "1";
  expect(result).toEqual({ writes: baseline ? 24 : 0, kept: !baseline });
  await expect(price).toHaveText(original ?? "");
  const picker = page.locator("#blueprintBtn");
  await picker.click();
  await page
    .locator("#blueprintList")
    .getByRole("option", { name: /Gate/i })
    .first()
    .click();
  await expect(page.locator("#blueprint")).toHaveValue("gate");
  await expect(price).not.toHaveText(original ?? "");
  await expect(price).toContainText(/Wood/i);
});
