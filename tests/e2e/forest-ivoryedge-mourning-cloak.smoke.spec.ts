import { expect, test } from "./browser-fixture";

const key = "emberwood:forest-edge:v1";
const url = "/forest-edge.html";

test("a mourning cloak visits fresh sap at noon and folds its wings when approached", async ({
  page,
}, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.install();
  await page.goto(url);
  const map = page.locator(".forest-map canvas");
  await expect(map).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await page.clock.runFor(1100);
  await expect(page.getByText("Progress saved on this device.")).toBeVisible();

  const visit = async (
    minute: number,
    cut: number,
    day = 1,
    player = { x: 7, y: 16 },
  ) => {
    await page.goto("/env.json");
    const bytes = await page.evaluate(
      ({ key, cut, day, minute, player }) => {
        const saved = localStorage.getItem(key);
        if (!saved) throw new Error("Missing temporary Forest Edge save");
        const state = JSON.parse(saved);
        Object.assign(state, { day, minute, player });
        state.cuts[2] = cut;
        const bytes = JSON.stringify(state);
        localStorage.setItem(key, bytes);
        return bytes;
      },
      { key, cut, day, minute, player },
    );
    await page.goto(url);
    await expect(map).toBeVisible();
    return bytes;
  };
  const tips = () =>
    map.evaluate((canvas: HTMLCanvasElement) => {
      const pixels = canvas
        .getContext("2d")!
        .getImageData(291, 143, 11, 6).data;
      let count = 0;
      for (let i = 0; i < pixels.length; i += 4) {
        if (pixels[i] === 223 && pixels[i + 1] === 194 && pixels[i + 2] === 124)
          count++;
      }
      return count;
    });

  await visit(690, 0);
  expect(await tips()).toBe(0);
  await visit(689, 1);
  expect(await tips()).toBe(0);
  const bytes = await visit(690, 1);
  await expect.poll(tips).toBe(18);
  await page.clock.runFor(1250);
  expect(await tips()).toBe(18);
  await map.screenshot({
    path: info.outputPath("ivoryedge-mourning-cloak.png"),
  });

  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 500));
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const hover = new Set<number>();
  for (let i = 0; i < 25; i++) {
    await page.clock.runFor(125);
    hover.add(await tips());
  }
  expect([...hover].sort((a, b) => a - b)).toEqual([6, 18]);
  expect(await page.evaluate((id) => localStorage.getItem(id), key)).toBe(
    bytes,
  );

  await page.emulateMedia({ reducedMotion: "reduce" });
  await visit(764, 1, 2, { x: 17, y: 9 });
  await expect.poll(tips).toBe(6);
  await page.clock.runFor(1000);
  expect(await tips()).toBe(6);
  await visit(765, 1, 2);
  expect(await tips()).toBe(0);
  await visit(764, 1, 3);
  expect(await tips()).toBe(0);
});
