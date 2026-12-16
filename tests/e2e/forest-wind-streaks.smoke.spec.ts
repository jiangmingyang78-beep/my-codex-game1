import { expect, test } from "./browser-fixture";

test("Forest Edge wind marks refresh after clearing the belt and a real dawn", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.install();
  await page.addInitScript(() => {
    const fills: [string, number, number, number][] = [];
    Reflect.set(window, "forestWindTrace", fills);
    let anchors = 0;
    const fillRect = CanvasRenderingContext2D.prototype.fillRect;
    CanvasRenderingContext2D.prototype.fillRect = function (x, y, w, h) {
      if (this.canvas.parentElement?.classList.contains("forest-map")) {
        if (this.fillStyle === "#8d9a60") {
          if (anchors === 13) {
            anchors = 0;
            fills.length = 0;
          }
          anchors++;
          fills.push(["anchor", x, y, w]);
        } else if (this.fillStyle === "#b3b775") {
          fills.push(["streak", x, y, w]);
        }
      }
      return fillRect.call(this, x, y, w, h);
    };
  });
  await page.goto("/forest-edge.html");
  const read = () =>
    page.evaluate(() => {
      const trace: [string, number, number, number][] =
        Reflect.get(window, "forestWindTrace");
      let anchor = 0;
      return trace.flatMap(([kind, x, _y, width]) => {
        if (kind === "anchor") {
          anchor = x;
          return [];
        }
        return [{ direction: Math.sign(x - anchor), width }];
      });
    });

  await expect.poll(async () => (await read()).length).toBe(13);
  const initial = await read();
  expect(initial.every((streak) => streak.direction === 1)).toBe(true);
  await page.getByRole("button", { name: /Clear a forest window/ }).click();
  await expect(page.locator(".forest-log")).toContainText("Felled 10 trees");
  await expect.poll(read).not.toEqual(initial);
  const cleared = await read();
  expect(cleared.filter((streak) => streak.width === 4).length).toBeGreaterThan(
    initial.filter((streak) => streak.width === 4).length,
  );

  await page.getByRole("button", { name: "Cabin", exact: true }).click();
  await page.getByRole("button", { name: "Wait at the cabin until dusk" }).click();
  const now = await page.evaluate(() => {
    const raw = localStorage.getItem("emberwood:forest-edge:v1")!;
    const state = JSON.parse(raw);
    return { minute: state.minute, biteAt: state.night?.biteAt };
  });
  if (now.biteAt !== undefined) {
    const ticks = Math.max(0, Math.ceil((now.biteAt - now.minute) / 4));
    await page.clock.runFor((ticks + 2) * 800);
  }
  await page.getByRole("button", { name: "Sleep until dawn" }).click();
  await expect
    .poll(async () => (await read()).map((streak) => streak.direction))
    .toEqual(Array(13).fill(-1));
  const dawn = await read();
  await page.reload();
  await expect.poll(read).toEqual(dawn);
});
