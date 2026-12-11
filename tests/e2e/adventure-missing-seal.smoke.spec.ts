import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

for (const { name, id, x, y, flag } of [
  { name: "Ridge gate", id: "beacon_gate", x: 3336, y: 400, flag: "opened" },
  { name: "final Beacon", id: "final_beacon", x: 3656, y: 392, flag: "lit" },
]) {
  test(`the ${name} reports exactly how many Ember Seals are missing`, async ({ page }) => {
    await page.addInitScript(() => {
      const lines = new Set<string>();
      Reflect.set(window, "sealWarningLines", lines);
      const draw = CanvasRenderingContext2D.prototype.fillText;
      CanvasRenderingContext2D.prototype.fillText = function (...args) {
        if (/Ember Seals:|Find 1 more/.test(args[0])) lines.add(args[0]);
        return draw.apply(this, args);
      };
    });
    await restore(page, {
      camp: 3,
      elapsed: 24,
      hero: { x, y, invulnerableSec: 30 },
      seals: ["old_mill_ember_seal"],
    });
    const prompt = page.getByRole("button", { name: /Ridge Beacon(?: gate)?: Ember Seals 1\/2/ });
    await prompt.click();
    const lines = () =>
      page.evaluate(() => [...Reflect.get(window, "sealWarningLines")].join(" "));
    await expect.poll(lines).toContain("Ember Seals: 1/2.");
    await expect.poll(lines).toContain("Find 1 more.");
    await button(page, "Pause").click();
    await button(page, "Save progress").click();
    await expect(page.getByText("Progress saved.", { exact: true })).toBeVisible();
    const saved = await page.evaluate(() =>
      JSON.parse(localStorage.getItem("emberwood-torch:run:v1")!).state,
    );
    expect(saved.seals).toEqual(["old_mill_ember_seal"]);
    expect(saved.changesByObjectId[id]?.[flag]).not.toBe(true);
  });
}
