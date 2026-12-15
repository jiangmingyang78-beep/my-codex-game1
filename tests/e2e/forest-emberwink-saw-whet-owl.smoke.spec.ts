import { expect, test } from "./browser-fixture";

const slot = "emberwood:forest-edge:v1";

test("Emberwink Saw-whet Owl turns on its night perch without changing expedition supplies", async ({
  page,
}) => {
  await page.clock.install();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/forest-edge.html");
  const map = page.locator(".forest-map canvas");
  await expect(map).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByText("Progress saved on this device.")).toBeVisible();

  async function visit(minute: number, player = { x: 6, y: 16 }) {
    await page.goto("/env.json");
    await page.evaluate(
      ({ slot, minute, player }) => {
        const state = JSON.parse(localStorage.getItem(slot)!);
        const night =
          minute >= 1080
            ? {
                wolf: [],
                deer: [],
                guard: false,
                bit: false,
                damage: 0,
                biteAt: 1439,
                pursuit: null,
              }
            : null;
        localStorage.setItem(
          slot,
          JSON.stringify({ ...state, minute, player, night }),
        );
      },
      { slot, minute, player },
    );
    await page.goto("/forest-edge.html");
    await expect(map).toBeVisible();
  }

  const eyes = () =>
    map.evaluate((canvas: HTMLCanvasElement) => {
      const sample = document.createElement("canvas").getContext("2d")!;
      sample.fillStyle = "#e3a94e";
      sample.fillRect(0, 0, 1, 1);
      sample.fillStyle = "rgba(19,32,48,.43)";
      sample.fillRect(0, 0, 1, 1);
      const amber = sample.getImageData(0, 0, 1, 1).data.join(",");
      const ctx = canvas.getContext("2d")!;
      return [123, 125].filter(
        (x) => ctx.getImageData(x, 121, 1, 1).data.join(",") === amber,
      );
    });

  await visit(1080);
  expect(await eyes()).toEqual([]);
  await visit(1175);
  await expect.poll(eyes).toEqual([123, 125]);
  await page.clock.runFor(1500);
  expect(await eyes()).toEqual([123, 125]);
  const supplies = () =>
    page.evaluate((slot) => {
      const raw = localStorage.getItem(slot)!;
      const { wood, food, herbs, player, day, cuts, crops, health } =
        JSON.parse(raw);
      return {
        wood,
        food,
        herbs,
        player,
        day,
        cuts,
        crops,
        health,
        hasOwl: /emberwink|saw.whet/i.test(raw),
      };
    }, slot);
  const before = await supplies();

  await page.emulateMedia({ reducedMotion: "no-preference" });
  const views = new Set<string>();
  for (let i = 0; i < 42 && views.size < 2; i++) {
    await page.clock.runFor(125);
    const pixels = await eyes();
    if (pixels.length) views.add(pixels.join(","));
  }
  expect([...views].sort()).toEqual(["123,125", "125"]);
  expect(await supplies()).toEqual({ ...before, hasOwl: false });

  await page.emulateMedia({ reducedMotion: "reduce" });
  await visit(1175, { x: 7, y: 9 });
  expect(await eyes()).toEqual([]);
  await visit(1220);
  expect(await eyes()).toEqual([]);
});
