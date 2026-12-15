import { expect, test } from "./browser-fixture";

const slot = "emberwood:forest-edge:v1";

test("Inkwake Loon scouts, dives and resurfaces without changing the save", async ({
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
    const fixture = await page.evaluate(
      ({ slot, day, minute, player }) => {
        const state = JSON.parse(localStorage.getItem(slot)!);
        Object.assign(state, { day, minute, player, night: null });
        const bytes = JSON.stringify(state);
        localStorage.setItem(slot, bytes);
        return bytes;
      },
      { slot, day, minute, player },
    );
    await page.goto("/forest-edge.html");
    await expect(map).toBeVisible();
    return fixture;
  }

  const pose = () =>
    map.evaluate((canvas: HTMLCanvasElement) => {
      const ctx = canvas.getContext("2d")!;
      const at = (x: number, y: number, rgb: number[]) => {
        const p = ctx.getImageData(x, y, 1, 1).data;
        return (
          p[0] === rgb[0] && p[1] === rgb[1] && p[2] === rgb[2] && p[3] === 255
        );
      };
      const iris = [182, 90, 81];
      if (at(556, 164, iris)) return "rest";
      if (at(556, 167, iris)) return "peek";
      for (let x = 557; x <= 560; x++)
        if (at(x, 164, iris)) return "resurfaced";
      for (let x = 548; x <= 551; x++)
        if (at(x, 171, [123, 164, 172])) return "dive";
      return "absent";
    });

  await visit(4, 424);
  expect(await pose()).toBe("absent");
  const bytes = await visit(4, 425);
  await expect.poll(pose).toBe("rest");
  await page.clock.runFor(5200);
  expect(await pose()).toBe("rest");

  await page.emulateMedia({ reducedMotion: "no-preference" });
  const seen = new Set<string>();
  for (let i = 0; i < 52; i++) {
    await page.clock.runFor(125);
    seen.add(await pose());
  }
  expect([...seen].sort()).toEqual(["dive", "peek", "rest", "resurfaced"]);
  expect(await page.evaluate((key) => localStorage.getItem(key), slot)).toBe(
    bytes,
  );

  await page.emulateMedia({ reducedMotion: "reduce" });
  await visit(5, 475);
  await expect.poll(pose).toBe("rest");
  await visit(5, 475, { x: 32, y: 10 });
  expect(await pose()).toBe("absent");
  await visit(5, 476);
  expect(await pose()).toBe("absent");
  await visit(6, 440);
  expect(await pose()).toBe("absent");
});
