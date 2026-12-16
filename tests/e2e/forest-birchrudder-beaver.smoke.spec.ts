import { expect, test } from "./browser-fixture";

const key = "emberwood:forest-edge:v1";
const url = "/forest-edge.html";

test("a birchrudder beaver carries a twig and leaves a wake when the player nears", async ({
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

  const visit = async (minute: number, player = { x: 7, y: 16 }) => {
    await page.goto("/env.json");
    const bytes = await page.evaluate(
      ({ key, minute, player }) => {
        const saved = localStorage.getItem(key);
        if (!saved) throw new Error("Missing temporary Forest Edge save");
        const state = JSON.parse(saved);
        Object.assign(state, { minute, player });
        const bytes = JSON.stringify(state);
        localStorage.setItem(key, bytes);
        return bytes;
      },
      { key, minute, player },
    );
    await page.goto(url);
    await expect(map).toBeVisible();
    return bytes;
  };
  const samples = () =>
    map.evaluate((canvas: HTMLCanvasElement) => {
      const pixels = canvas
        .getContext("2d")!
        .getImageData(554, 288, 28, 16).data;
      const eyes: number[][] = [];
      let wake = 0;
      for (let i = 0; i < pixels.length; i += 4) {
        const r = pixels[i];
        const g = pixels[i + 1];
        const b = pixels[i + 2];
        if (r === 228 && g === 184 && b === 110)
          eyes.push([554 + ((i / 4) % 28), 288 + Math.floor(i / 112)]);
        if (r === 145 && g === 182 && b === 172) wake++;
      }
      return { eyes, wake };
    });
  const empty = { eyes: [], wake: 0 };

  await visit(1014);
  expect(await samples()).toEqual(empty);
  const rest = { eyes: [[570, 294]], wake: 0 };
  await visit(1015);
  await expect.poll(samples).toEqual(rest);
  await page.clock.runFor(1300);
  expect(await samples()).toEqual(rest);
  await map.screenshot({ path: info.outputPath("birchrudder-beaver.png") });

  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 500));
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const eyeXs = new Set<number>();
  for (let frame = 0; frame < 22; frame++) {
    await page.clock.runFor(125);
    const { eyes } = await samples();
    expect(eyes).toHaveLength(1);
    eyeXs.add(eyes[0][0]);
  }
  expect([...eyeXs].sort((a, b) => a - b)).toEqual([568, 569, 570, 571, 572]);

  await page.emulateMedia({ reducedMotion: "reduce" });
  const bytes = await visit(1064, { x: 32, y: 18 });
  await expect.poll(samples).toEqual({ eyes: [], wake: 5 });
  await page.clock.runFor(1000);
  expect(await samples()).toEqual({ eyes: [], wake: 5 });
  expect(await page.evaluate((id) => localStorage.getItem(id), key)).toBe(
    bytes,
  );
  await visit(1065);
  expect(await samples()).toEqual(empty);
});
