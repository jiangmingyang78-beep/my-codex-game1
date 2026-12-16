import { expect, test } from "./browser-fixture";

test("Pewter Ribbon Leech swims below the northwestern pool surface without changing the checkpoint", async ({
  page,
}) => {
  const key = "emberwood:forest-edge:v1";
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.install();
  await page.goto("/forest-edge.html");
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByText("Progress saved on this device.")).toBeVisible();
  const place = async (minute: number) => {
    await page.evaluate(
      ({ key, minute }) => {
        const state = JSON.parse(localStorage.getItem(key)!);
        Object.assign(state, {
          day: 2,
          minute,
          player: { x: 4, y: 4 },
          night: null,
        });
        localStorage.setItem(key, JSON.stringify(state));
      },
      { key, minute },
    );
    await page.reload();
    await expect(page.locator(".forest-map canvas")).toBeVisible();
  };
  const body = () =>
    page.locator(".forest-map canvas").evaluate((canvas: HTMLCanvasElement) => {
      const { data } = canvas.getContext("2d")!.getImageData(36, 39, 9, 3);
      const positions: number[] = [];
      for (let i = 0; i < data.length; i += 4) {
        if (data[i] === 151 && data[i + 1] === 160 && data[i + 2] === 141)
          positions.push(i / 4);
      }
      return positions;
    });
  await place(719);
  expect(await body()).toEqual([]);
  await place(720);
  const rest = await body();
  expect(rest).toHaveLength(2);
  const read = () => page.evaluate((key) => localStorage.getItem(key), key);
  const checkpoint = await read();
  await page.clock.runFor(1500);
  expect(await body()).toEqual(rest);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const poses = new Set<string>();
  for (let n = 0; n < 12; n++) {
    await page.clock.runFor(140);
    poses.add((await body()).join(","));
  }
  expect(poses.size).toBe(3);
  expect(await read()).toBe(checkpoint);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(body).toEqual(rest);
  await place(810);
  expect(await body()).toEqual([]);
});
