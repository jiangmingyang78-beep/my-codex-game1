import { expect, test } from "./browser-fixture";

const slot = "emberwood:forest-edge:v1";

test("Frostveil Tundra Swans take turns dipping in shallow water", async ({
  page,
}) => {
  await page.clock.install();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/forest-edge.html");
  const map = page.locator(".forest-map canvas");
  await expect(map).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByText("Progress saved on this device.")).toBeVisible();

  async function visit(day: number, minute: number, player = { x: 7, y: 16 }) {
    await page.goto("/env.json");
    const bytes = await page.evaluate(
      ({ slot, day, minute, player }) => {
        const state = JSON.parse(localStorage.getItem(slot)!);
        const text = JSON.stringify({
          ...state,
          day,
          minute,
          player,
          night: null,
        });
        localStorage.setItem(slot, text);
        return text;
      },
      { slot, day, minute, player },
    );
    await page.goto("/forest-edge.html");
    await expect(map).toBeVisible();
    return bytes;
  }

  const poses = () =>
    map.evaluate((canvas: HTMLCanvasElement) => {
      const ctx = canvas.getContext("2d")!;
      const gold = (x: number, y: number) => {
        const p = ctx.getImageData(x, y, 1, 1).data;
        return p[0] === 213 && p[1] === 177 && p[2] === 108 && p[3] === 255;
      };
      const ripple = (x: number, y: number) => {
        const p = ctx.getImageData(x, y, 1, 1).data;
        return p[0] === 122 && p[1] === 156 && p[2] === 168 && p[3] === 255;
      };
      return [
        gold(559, 227)
          ? "up"
          : gold(556, 232) && ripple(555, 235)
            ? "dip"
            : "gone",
        gold(545, 259)
          ? "up"
          : gold(548, 264) && ripple(542, 267)
            ? "dip"
            : "gone",
      ];
    });

  await visit(4, 659);
  expect(await poses()).toEqual(["gone", "gone"]);
  const bytes = await visit(4, 660);
  await expect.poll(poses).toEqual(["up", "up"]);
  await page.clock.runFor(1800);
  expect(await poses()).toEqual(["up", "up"]);

  await page.emulateMedia({ reducedMotion: "no-preference" });
  const samples = new Set<string>();
  for (let i = 0; i < 48; i++) {
    await page.clock.runFor(125);
    samples.add((await poses()).join(","));
  }
  expect([...samples].sort()).toEqual(["dip,up", "up,dip", "up,up"]);
  expect(await page.evaluate((key) => localStorage.getItem(key), slot)).toBe(
    bytes,
  );

  await page.emulateMedia({ reducedMotion: "reduce" });
  await visit(5, 717, { x: 32, y: 16 });
  await expect.poll(poses).toEqual(["up", "gone"]);
  await visit(5, 718);
  expect(await poses()).toEqual(["gone", "gone"]);
  await visit(6, 680);
  expect(await poses()).toEqual(["gone", "gone"]);
});
