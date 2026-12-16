import { freezeBeforeLoad } from "./fixture-clock";
import { expect, test } from "./browser-fixture";

const slot = "emberwood:forest-edge:v1";
const url = "/forest-edge.html";

test("the Silt-Toe Water Bat trawls at dusk without changing the expedition", async ({
  page,
}, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await freezeBeforeLoad(page);
  await page.goto(url);
  const map = page.locator(".forest-map canvas");
  const wait = page.getByRole("button", {
    name: "Wait at the cabin until dusk",
  });
  await expect(map).toBeVisible();
  const readPixels = () =>
    map.evaluate((canvas: HTMLCanvasElement) => {
      const sample = document.createElement("canvas").getContext("2d")!;
      const shades = ["#d5b587", "#8daca7"].map((color, i) => {
        sample.fillStyle = color;
        sample.fillRect(i, 0, 1, 1);
        sample.fillStyle = "rgba(19,32,48,.43)";
        sample.fillRect(i, 0, 1, 1);
        return Array.from(sample.getImageData(i, 0, 1, 1).data).join(",");
      });
      const left = 532;
      const top = 153;
      const w = 40;
      const { data } = canvas.getContext("2d")!.getImageData(left, top, w, 22);
      const eye: number[][] = [];
      const wake: number[][] = [];
      for (let i = 0; i < data.length; i += 4) {
        const color = Array.from(data.subarray(i, i + 4)).join(",");
        const x = left + ((i / 4) % w);
        const y = top + Math.floor(i / 4 / w);
        if (color === shades[0]) eye.push([x, y]);
        if (color === shades[1] && y === 169) wake.push([x, y]);
      }
      return { eye, wake };
    });

  expect((await readPixels()).eye).toEqual([]);
  await page.getByRole("button", { name: "Cabin", exact: true }).click();
  await page.clock.runFor(1500);
  await expect(wait).toBeVisible();
  await wait.click();
  await expect(page.locator(".forest-clock")).toContainText("Night");

  const visit = async (minute: number, player: { x: number; y: number }) => {
    await page.goto("/env.json");
    const bytes = await page.evaluate(
      ({ slot, minute, player }) => {
        const raw = localStorage.getItem(slot);
        if (!raw) throw new Error("No disposable Forest Edge save");
        const state = JSON.parse(raw);
        if (!state.night)
          throw new Error("Expected the game's actual night state");
        Object.assign(state, { minute, player });
        const next = JSON.stringify(state);
        localStorage.setItem(slot, next);
        return next;
      },
      { slot, minute, player },
    );
    await page.goto(url);
    await expect(map).toBeVisible();
    return bytes;
  };

  const home = { x: 7, y: 17 };
  const saved = await visit(1080, home);
  // Pause the night clock but leave the Canvas painter active.
  await page.getByRole("button", { name: "Restart", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect.poll(readPixels).toEqual({ eye: [[552, 160]], wake: [] });
  await page.clock.runFor(1200);
  expect(await readPixels()).toEqual({ eye: [[552, 160]], wake: [] });

  await page.emulateMedia({ reducedMotion: "no-preference" });
  const frames = [];
  // Sample each 125 ms pose inside its window across a full 18-beat pass.
  for (let i = 0; i < 32; i++) {
    await page.clock.runFor(80);
    frames.push(await readPixels());
  }
  expect(frames.every(({ eye }) => eye.length === 1)).toBe(true);
  expect(frames.some(({ eye }) => eye[0][0] < 544)).toBe(true);
  expect(
    frames.some(
      ({ eye, wake }) =>
        eye[0][0] === 564 && eye[0][1] === 164 && wake.length === 2,
    ),
  ).toBe(true);
  expect(
    frames.some(
      ({ eye, wake }) => eye[0][0] > 564 && eye[0][1] < 160 && wake.length >= 4,
    ),
  ).toBe(true);
  expect(await page.evaluate((slot) => localStorage.getItem(slot), slot)).toBe(
    saved,
  );

  await page.emulateMedia({ reducedMotion: "reduce" });
  await visit(1169, home);
  await expect.poll(readPixels).toEqual({ eye: [[552, 160]], wake: [] });
  await map.screenshot({ path: info.outputPath("silt-toe-water-bat.png") });
  await visit(1080, { x: 31, y: 10 });
  expect((await readPixels()).eye).toEqual([]);
  await visit(1170, home);
  expect((await readPixels()).eye).toEqual([]);
});
