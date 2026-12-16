import { launchAdventure } from "./launch";
import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("Ink Rift shows the actual partial refill, caps Wood and stays spent", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => {
    const lines = new Set<string>();
    Reflect.set(window, "inkRiftReceipts", lines);
    const draw = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (...args) {
      if (args[0].startsWith("Tore an Ink Rift:")) lines.add(args[0]);
      return draw.apply(this, args);
    };
  });
  await restore(page, {
    elapsed: 390,
    weather: "clear",
    hero: { x: 440, y: 408, light: 90, hp: 6, invulnerableSec: 40 },
    inventory: { wood: 98 },
  });
  const hud = page.locator("[data-hud-ink]");
  await expect(hud.getByText("0 · Natural")).toBeVisible();
  for (const [stage, name] of [
    [1, "Faded Verdant"],
    [2, "Severed Azure"],
    [3, "Snuffed Crimson"],
    [4, "Return to Ink"],
  ] as const) {
    const label = hud.getByText(`${stage} · ${name}`, { exact: true });
    await expect
      .poll(
        async () => {
          if (await label.isVisible()) return true;
          await page.keyboard.press("c");
          return label.isVisible();
        },
        { timeout: 9000, intervals: [120] },
      )
      .toBe(true);
  }
  await expect(hud).toContainText("Rift Ready");
  await page.keyboard.press("e", { delay: 120 });
  await expect(hud).not.toContainText("Rift Ready");
  const readLines = () =>
    page.evaluate(
      () => [...Reflect.get(window, "inkRiftReceipts")] as string[],
    );
  await expect.poll(readLines).not.toEqual([]);
  const [receipt] = await readLines();
  const gain = Number(
    receipt.match(
      /^Tore an Ink Rift: \+1 Wood · Torchlight \+(\d+(?:\.\d+)?)\.?$/,
    )?.[1],
  );
  expect(gain, receipt).toBeGreaterThanOrEqual(10);
  expect(gain, receipt).toBeLessThan(25);

  await button(page, "Pause").click();
  await button(page, "Save progress").click();
  await expect(
    page.getByText("Progress saved.", { exact: true }),
  ).toBeVisible();
  const saved = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("emberwood-torch:run:v1") ?? "null"),
  );
  expect(saved.state.inventory.wood).toBe(99);
  expect(saved.state.hero.light).toBeGreaterThan(95);
  expect(saved.state.hero.light).toBeLessThanOrEqual(100);
  expect(saved.ink.scars).toContain("27,25");
  await button(page, "Return to title").click();
  await page.evaluate(() => Reflect.get(window, "inkRiftReceipts").clear());
  await launchAdventure(page);
  await button(page, "Continue Game").click();
  await expect(hud).toContainText("4 · Return to Ink");
  await page.keyboard.press("e", { delay: 120 });
  await expect(hud).not.toContainText("Rift Ready");
  expect(await readLines()).toEqual([]);
});
