import { writeFile } from "node:fs/promises";
import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

const slot = "emberwood:forest-edge:v1";

async function dusk(page: Page) {
  await page.goto("/forest-edge.html");
  await page.getByRole("button", { name: "Cabin", exact: true }).click();
  await page
    .getByRole("button", { name: "Wait at the cabin until dusk" })
    .click();
  await expect(page.getByText(/Day 1 · 18:00 · Night/)).toBeVisible();
}

test("Forest Edge patrol rendering skips the old per-frame callback arrays", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.addInitScript(() => {
    const probe = { active: false, frames: 0, lists: 0, callbacks: 0 };
    Reflect.set(window, "patrolProbe", probe);
    const draw = CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage = new Proxy(draw, {
      apply(target, context: CanvasRenderingContext2D, args: unknown[]) {
        const [source] = args;
        const { canvas } = context;
        if (
          probe.active &&
          args.length === 3 &&
          canvas.matches(".forest-map canvas") &&
          canvas.width === 576 &&
          canvas.height === 352 &&
          source instanceof HTMLCanvasElement &&
          source.width === canvas.width &&
          source.height === canvas.height
        ) {
          probe.frames++;
          if (probe.frames === 25) probe.active = false;
        }
        return Reflect.apply(target, context, args);
      },
    });
    const flatMap = Array.prototype.flatMap;
    Array.prototype.flatMap = new Proxy(flatMap, {
      apply(target, values: unknown[], args: unknown[]) {
        if (
          probe.active &&
          probe.frames > 0 &&
          values.length === 2 &&
          values[0] === "wolf" &&
          values[1] === "deer" &&
          typeof args[0] === "function"
        ) {
          const original = args[0];
          probe.lists++;
          return Reflect.apply(target, values, [
            new Proxy(original, {
              apply(mapper, receiver, input) {
                const result = Reflect.apply(mapper, receiver, input);
                if (Array.isArray(result)) probe.callbacks++;
                return result;
              },
            }),
            args[1],
          ]);
        }
        return Reflect.apply(target, values, args);
      },
    });
  });
  await dusk(page);
  await page.evaluate(() => {
    Reflect.get(window, "patrolProbe").active = true;
  });
  const read = () => page.evaluate(() => Reflect.get(window, "patrolProbe"));
  await expect.poll(async () => (await read()).frames).toBe(25);
  const { lists, callbacks } = await read();
  const legacy = process.env.FOREST_WILDLIFE_LEGACY === "1";
  expect({ lists, callbacks }).toEqual(
    legacy ? { lists: 24, callbacks: 48 } : { lists: 0, callbacks: 0 },
  );
});

test("Forest Edge paints patrol, pursuit and deer-only night saves differently", async ({
  page,
}, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await dusk(page);
  const canvas = page.locator(".forest-map canvas");
  const capture = async (name: string) => {
    await expect(canvas).toBeVisible();
    await expect
      .poll(() =>
        canvas.evaluate(
          (node: HTMLCanvasElement) =>
            node.getContext("2d")?.getImageData(8, 8, 1, 1).data[3],
        ),
      )
      .toBe(255);
    const png = await canvas.evaluate(
      (node: HTMLCanvasElement) => node.toDataURL("image/png").split(",")[1],
    );
    const bytes = Buffer.from(png, "base64");
    await writeFile(info.outputPath(`${name}.png`), bytes);
    return bytes;
  };
  const original = await page.evaluate(
    (key) => localStorage.getItem(key),
    slot,
  );
  expect(original).not.toBeNull();
  const load = async (fixture: "dusk" | "patrol" | "pursuit" | "deer-only") => {
    await page.evaluate(
      ({ key, raw, fixture }) => {
        if (raw === null)
          throw new Error("The real dusk checkpoint is missing");
        const state = JSON.parse(raw);
        // The walk to the cabin can finish on either of two valid tiles.
        state.player = { x: 7, y: 16 };
        if (fixture !== "dusk") state.minute += 60;
        if (fixture === "pursuit") state.night.pursuit = { x: 12, y: 17 };
        if (fixture === "deer-only") {
          state.night.wolf = [];
          state.night.pursuit = { x: 12, y: 17 };
        }
        localStorage.setItem(key, JSON.stringify(state));
      },
      { key: slot, raw: original, fixture },
    );
    await page.reload();
    const stamp = fixture === "dusk" ? "18:00" : "19:00";
    await expect(page.getByText(`Day 1 · ${stamp} · Night`)).toBeVisible();
    return capture(fixture);
  };
  const duskFrame = await load("dusk");
  const patrol = await load("patrol");
  const pursuit = await load("pursuit");
  const deerOnly = await load("deer-only");
  expect(patrol.equals(duskFrame)).toBe(false);
  expect(pursuit.equals(patrol)).toBe(false);
  expect(deerOnly.equals(pursuit)).toBe(false);
  expect(deerOnly.equals(patrol)).toBe(false);
});
