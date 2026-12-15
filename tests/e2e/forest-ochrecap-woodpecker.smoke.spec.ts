import { expect, test } from "./browser-fixture";

const key = "emberwood:forest-edge:v1";
const url = "/forest-edge.html";

test("an ochrecap woodpecker lifts bark chips from a standing pine without changing the save", async ({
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
    cut = false,
    player = { x: 7, y: 16 },
  ) => {
    await page.goto("/env.json");
    const bytes = await page.evaluate(
      ({ key, minute, cut, player }) => {
        const saved = localStorage.getItem(key);
        if (!saved) throw new Error("Missing temporary Forest Edge save");
        const state = JSON.parse(saved);
        Object.assign(state, { minute, player });
        state.cuts[5] = cut ? state.day : 0;
        const bytes = JSON.stringify(state);
        localStorage.setItem(key, bytes);
        return bytes;
      },
      { key, minute, cut, player },
    );
    await page.goto(url);
    await expect(map).toBeVisible();
    return bytes;
  };
  const sample = () =>
    map.evaluate((canvas: HTMLCanvasElement) => {
      const colors = canvas
        .getContext("2d")!
        .getImageData(387, 139, 18, 17).data;
      const crowns: number[][] = [];
      let flakes = 0;
      for (let i = 0; i < colors.length; i += 4) {
        const r = colors[i];
        const g = colors[i + 1];
        const b = colors[i + 2];
        if (r === 201 && g === 173 && b === 87)
          crowns.push([387 + ((i / 4) % 18), 139 + Math.floor(i / 72)]);
        if (r === 171 && g === 130 && b === 85) flakes++;
      }
      return { crowns, flakes };
    });

  await visit(871);
  expect(await sample()).toEqual({ crowns: [], flakes: 0 });
  const bytes = await visit(872);
  const resting = { crowns: [[397, 141]], flakes: 0 };
  await expect.poll(sample).toEqual(resting);
  await page.clock.runFor(1100);
  expect(await sample()).toEqual(resting);
  await map.screenshot({ path: info.outputPath("ochrecap-woodpecker.png") });

  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 500));
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const seen = new Set<string>();
  for (let frame = 0; frame < 25; frame++) {
    await page.clock.runFor(125);
    const { crowns, flakes } = await sample();
    expect(crowns).toHaveLength(1);
    seen.add(`${crowns[0][0]}:${flakes}`);
  }
  expect([...seen].sort()).toEqual(["396:0", "397:0", "397:2"]);
  expect(await page.evaluate((id) => localStorage.getItem(id), key)).toBe(
    bytes,
  );

  await page.emulateMedia({ reducedMotion: "reduce" });
  await visit(949, false, { x: 23, y: 9 });
  expect(await sample()).toEqual({ crowns: [], flakes: 0 });
  await visit(949, true);
  expect(await sample()).toEqual({ crowns: [], flakes: 0 });
  await visit(949);
  await expect.poll(sample).toEqual(resting);
  await visit(950);
  expect(await sample()).toEqual({ crowns: [], flakes: 0 });
});
