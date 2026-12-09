import { restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("Stage IV puts polarity bonuses and penalties outside the placed seal", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await restore(page, {
    elapsed: 24,
    weather: "clear",
    hero: { x: 440, y: 408, hp: 6, light: 100, invulnerableSec: 25 },
  });
  const hud = page.locator("[data-hud-ink]");
  for (const name of [
    "1 · Faded Verdant",
    "2 · Severed Azure",
    "3 · Snuffed Crimson",
    "4 · Return to Ink",
  ]) {
    const label = hud.getByText(name, { exact: true });
    await expect
      .poll(
        async () => {
          if (await label.isVisible()) return true;
          await page.keyboard.press("c", { delay: 65 });
          return label.isVisible();
        },
        { timeout: 9000, intervals: [120] },
      )
      .toBe(true);
  }

  const polarity = hud.getByText(/^(Paper|Ink) · /);
  const before =
    /^(Paper · Faster movement · (Extra )?Soul Drain|Ink · Slower movement)/;
  const paper = /^Paper · Outside seal: Faster movement · Extra Soul Drain/;
  const ink = /^Ink · Outside seal: Slower movement/;
  const badge = hud.getByText(/^Cinnabar Seal/);
  await expect(polarity).toHaveText(before);

  await page.keyboard.press("z", { delay: 130 });
  await expect(badge).toBeVisible();
  await expect(polarity).toHaveText(
    new RegExp(`${paper.source}|${ink.source}`),
  );
  await page.keyboard.press("r", { delay: 130 });
  // Invert also changes the clock and lights; polarity need not switch at this tile.
  await expect(page.locator("[data-hud-clock]")).toContainText("Night 1");
  await expect(polarity).toHaveText(
    new RegExp(`${paper.source}|${ink.source}`),
  );

  await page.keyboard.press("z", { delay: 130 });
  await expect(badge).toHaveCount(0);
  await expect(polarity).toHaveText(before);
});
