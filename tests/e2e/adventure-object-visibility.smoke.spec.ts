import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("Gathering wood changes only that prop’s visibility", async ({ page }) => {
  await restore(
    page,
    {
      camp: 1,
      elapsed: 40,
      weather: "clear",
      hero: { x: 200, y: 344, light: 100, invulnerableSec: 40 },
    },
    false,
  );
  await page.evaluate(() => {
    const { Image } = Reflect.get(window, "Phaser").GameObjects;
    const original = Image.prototype.setVisible;
    const probe = {
      active: false,
      writes: [] as Array<{ x: number; y: number; visible: boolean }>,
    };
    Reflect.set(window, "propVisibilityWrites", probe);
    Image.prototype.setVisible = function (value: boolean) {
      if (
        probe.active &&
        /^(node_|door$|arena-oil-barrel$)/.test(this.texture.key)
      )
        probe.writes.push({ x: this.x, y: this.y, visible: value });
      return original.call(this, value);
    };
  });
  await button(page, "Continue Game").click();
  const gather = page.getByRole("button", { name: /Collect Wood/i });
  await expect(gather).toBeVisible();
  await page.evaluate(() => {
    Reflect.get(window, "propVisibilityWrites").active = true;
  });
  await gather.click();
  await expect(gather).toHaveCount(0);
  const reads = () =>
    page.evaluate(() => Reflect.get(window, "propVisibilityWrites").writes);
  await expect
    .poll(async () =>
      (await reads()).filter((r: { visible: boolean }) => !r.visible),
    )
    .toEqual([{ x: 200, y: 350, visible: false }]);
  const writes = await reads();
  if (process.env.BASELINE_PROP_VISIBILITY === "1") {
    expect(writes.length).toBeGreaterThan(1);
    console.log("original prop visibility calls", writes.length);
  } else {
    expect(writes).toEqual([{ x: 200, y: 350, visible: false }]);
    console.log("candidate prop visibility calls", writes.length);
  }
});
