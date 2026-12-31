import { expect, test, type Page } from "@playwright/test";

// Specific fingerprints: Phaser's bundle mentions WebGLRenderer once and
// the word THREE twice, so the loose 0.1 absence markers would false-fire
// now that engines actually load. These match only the real bundles.
const PHASER_MARKER = /phaser\.io|Phaser v3/;
const THREE_MARKER = /three\.js/;

const eras = [
  { name: "past", path: "/past.html", engine: "phaser" },
  { name: "present", path: "/present.html", engine: "three" },
  { name: "future", path: "/future.html", engine: "three" },
] as const;

const viewports = [
  { width: 844, height: 390, touch: true },
  { width: 1280, height: 720, touch: false },
] as const;

interface HookState {
  ready: boolean;
  landmarks: Record<string, { x: number; y: number }>;
  player: { x: number; y: number } | null;
  heading?: number;
}

async function hook(page: Page): Promise<HookState> {
  return page.evaluate(() => {
    const graybox = (
      window as unknown as {
        __graybox?: {
          ready: boolean;
          landmarks: Record<string, { x: number; y: number }>;
          player: { x: number; y: number } | null;
          heading?: number;
        };
      }
    ).__graybox;
    if (!graybox) throw new Error("missing __graybox hook");
    return {
      ready: graybox.ready,
      landmarks: graybox.landmarks,
      player: graybox.player,
      heading: graybox.heading,
    };
  });
}

async function focusLighthouse(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const graybox = (
      window as unknown as { __graybox: { focus: (id: string) => Promise<void> } }
    ).__graybox;
    await graybox.focus("lighthouse");
  });
}

for (const viewport of viewports) {
  for (const era of eras) {
    test.describe(`${era.name} ${viewport.width}x${viewport.height}`, () => {
      test.use({
        viewport: { width: viewport.width, height: viewport.height },
        hasTouch: viewport.touch,
        isMobile: viewport.touch,
      });

      test("fits, loads its engine, focuses the lighthouse", async ({ page }) => {
        test.setTimeout(era.name === "future" ? 240_000 : 120_000);
        const errors: string[] = [];
        const scriptBodies: Promise<string>[] = [];
        page.on("console", (message) => {
          if (message.type() === "error") errors.push(`console: ${message.text()}`);
        });
        page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
        page.on("requestfailed", (request) =>
          errors.push(`requestfailed: ${request.url()}`),
        );
        page.on("response", (response) => {
          if (response.status() >= 400) errors.push(`response ${response.status()}: ${response.url()}`);
          if (response.request().resourceType() === "script") {
            scriptBodies.push(response.text().catch(() => ""));
          }
        });

        await page.goto(era.path);
        await page.waitForFunction(
          () =>
            document.body.dataset.ready === "true" &&
            (window as unknown as { __graybox?: { ready: boolean } }).__graybox?.ready === true,
        );
        await expect(page.locator("#scene canvas")).toBeVisible();
        await expect(page.locator("#fps")).toContainText("fps");

        // Acceptance 1: real bounds before any click (clicks scroll into view).
        const fit = await page.evaluate(() => {
          const rects = [...document.querySelectorAll("main#game, main#game *")]
            .filter((element) => (element as HTMLElement).offsetParent !== null || element.tagName === "CANVAS")
            .map((element) => {
              const rect = element.getBoundingClientRect();
              return { top: rect.top, left: rect.left, bottom: rect.bottom, right: rect.right };
            })
            .filter((rect) => rect.bottom > rect.top && rect.right > rect.left);
          return { rects, innerWidth: window.innerWidth, innerHeight: window.innerHeight };
        });
        expect(fit.rects.length).toBeGreaterThan(0);
        for (const rect of fit.rects) {
          expect(rect.top).toBeGreaterThanOrEqual(-0.5);
          expect(rect.left).toBeGreaterThanOrEqual(-0.5);
          expect(rect.bottom).toBeLessThanOrEqual(fit.innerHeight + 0.5);
          expect(rect.right).toBeLessThanOrEqual(fit.innerWidth + 0.5);
        }

        // Positive engine assertions on actually loaded script bodies.
        const scripts = (await Promise.all(scriptBodies)).join("\n");
        expect(scripts.length).toBeGreaterThan(0);
        if (era.engine === "phaser") {
          expect(PHASER_MARKER.test(scripts)).toBe(true);
          expect(THREE_MARKER.test(scripts)).toBe(false);
        } else {
          expect(THREE_MARKER.test(scripts)).toBe(true);
          expect(PHASER_MARKER.test(scripts)).toBe(false);
        }

        const start = await hook(page);
        expect(Object.keys(start.landmarks)).toHaveLength(8);
        if (era.name === "future") expect(start.player).toBeNull();
        else expect(start.player).not.toBeNull();

        // Walking changes the player cell (Past and Present).
        if (era.name !== "future" && start.player) {
          // Hold until the cell changes: headless software rendering can
          // run at a few fps, and sim dt is clamped, so wall time alone
          // does not guarantee a cell crossing.
          if (viewport.touch) {
            // Keep the pad held across frames: at software-rendering frame
            // rates a short hold can start and end between two frames.
            const button = page.getByRole("button", { name: "Move east" });
            const box = await button.boundingBox();
            if (!box) throw new Error("no pad button box");
            await page.evaluate(
              ({ x, y }) => {
                const element = document.elementFromPoint(x, y);
                if (!element) throw new Error("pad button not at point");
                element.dispatchEvent(
                  new PointerEvent("pointerdown", {
                    pointerId: 7,
                    pointerType: "touch",
                    clientX: x,
                    clientY: y,
                    bubbles: true,
                  }),
                );
              },
              { x: box.x + box.width / 2, y: box.y + box.height / 2 },
            );
            try {
              await expect
                .poll(async () => (await hook(page)).player?.x, { timeout: 60_000 })
                .toBeGreaterThan(start.player.x);
            } finally {
              await page.evaluate(() => {
                document
                  .querySelectorAll(".touch-pad-button")
                  .forEach((element) =>
                    element.dispatchEvent(
                      new PointerEvent("pointerup", {
                        pointerId: 7,
                        pointerType: "touch",
                        bubbles: true,
                      }),
                    ),
                  );
              });
            }
          } else {
            await page.keyboard.down("KeyD");
            try {
              await expect
                .poll(async () => (await hook(page)).player?.x, { timeout: 30_000 })
                .toBeGreaterThan(start.player.x);
            } finally {
              await page.keyboard.up("KeyD");
            }
          }
        }

        // Present: four turns return to the starting heading.
        if (era.name === "present") {
          const before = (await hook(page)).heading;
          expect(before).toBe(0);
          if (viewport.touch) {
            for (let i = 0; i < 4; i++) {
              await page.getByRole("button", { name: "Turn right" }).tap();
            }
          } else {
            for (let i = 0; i < 4; i++) await page.keyboard.press("KeyE");
          }
          expect((await hook(page)).heading).toBe(before);
          for (let i = 0; i < 4; i++) await page.keyboard.press("KeyQ");
          expect((await hook(page)).heading).toBe(before);
        }

        // Future: drag pans, wheel and pinch zoom.
        if (era.name === "future") {
          const before = (await hook(page)).landmarks.lighthouse;
          const canvas = page.locator("#scene canvas");
          const box = await canvas.boundingBox();
          if (!box) throw new Error("no canvas box");
          const cx = box.x + box.width / 2;
          const cy = box.y + box.height / 2;
          if (viewport.touch) {
            await page.evaluate(
              ({ x, y }) => {
                const element = document.querySelector("#scene canvas");
                if (!element) throw new Error("no canvas");
                const send = (type: string, id: number, px: number, py: number) =>
                  element.dispatchEvent(
                    new PointerEvent(type, {
                      pointerId: id,
                      pointerType: "touch",
                      clientX: px,
                      clientY: py,
                      bubbles: true,
                    }),
                  );
                send("pointerdown", 1, x, y);
                send("pointermove", 1, x - 120, y - 40);
                send("pointerup", 1, x - 120, y - 40);
              },
              { x: cx, y: cy },
            );
          } else {
            // Dispatched pointer events: CDP mouse moves wait for frames,
            // and headless software rendering of the hex map is slow.
            await page.evaluate(
              ({ x, y }) => {
                const element = document.querySelector("#scene canvas");
                if (!element) throw new Error("no canvas");
                const send = (type: string, px: number, py: number) =>
                  element.dispatchEvent(
                    new PointerEvent(type, {
                      pointerId: 3,
                      pointerType: "mouse",
                      button: 0,
                      clientX: px,
                      clientY: py,
                      bubbles: true,
                    }),
                  );
                send("pointerdown", x, y);
                send("pointermove", x - 160, y - 50);
                send("pointerup", x - 160, y - 50);
              },
              { x: cx, y: cy },
            );
          }
          await expect
            .poll(
              async () => {
                const pos = (await hook(page)).landmarks.lighthouse;
                return Math.hypot(pos.x - before.x, pos.y - before.y);
              },
              { timeout: 30_000 },
            )
            .toBeGreaterThan(20);

          const span = async (): Promise<number> => {
            const landmarks = (await hook(page)).landmarks;
            return Math.hypot(
              landmarks.lighthouse.x - landmarks.camp.x,
              landmarks.lighthouse.y - landmarks.camp.y,
            );
          };
          const spanBefore = await span();
          if (viewport.touch) {
            // Pinch out: two pointers moving apart zooms in.
            await page.evaluate(
              ({ x, y }) => {
                const element = document.querySelector("#scene canvas");
                if (!element) throw new Error("no canvas");
                const send = (type: string, id: number, px: number, py: number) =>
                  element.dispatchEvent(
                    new PointerEvent(type, {
                      pointerId: id,
                      pointerType: "touch",
                      clientX: px,
                      clientY: py,
                      bubbles: true,
                    }),
                  );
                send("pointerdown", 1, x - 40, y);
                send("pointerdown", 2, x + 40, y);
                send("pointermove", 1, x - 130, y);
                send("pointermove", 2, x + 130, y);
                send("pointerup", 1, x - 130, y);
                send("pointerup", 2, x + 130, y);
              },
              { x: cx, y: cy },
            );
          } else {
            await page.evaluate(
              ({ x, y }) => {
                const element = document.querySelector("#scene canvas");
                if (!element) throw new Error("no canvas");
                element.dispatchEvent(
                  new WheelEvent("wheel", {
                    deltaY: -600,
                    clientX: x,
                    clientY: y,
                    bubbles: true,
                    cancelable: true,
                  }),
                );
              },
              { x: cx, y: cy },
            );
          }
          await expect
            .poll(async () => Math.abs((await span()) - spanBefore), { timeout: 30_000 })
            .toBeGreaterThan(10);
        }

        // Focus puts the lighthouse inside the view; screenshot for CI.
        await focusLighthouse(page);
        const focused = (await hook(page)).landmarks.lighthouse;
        expect(focused.x).toBeGreaterThanOrEqual(0);
        expect(focused.x).toBeLessThanOrEqual(viewport.width);
        expect(focused.y).toBeGreaterThanOrEqual(0);
        expect(focused.y).toBeLessThanOrEqual(viewport.height);
        await page.waitForTimeout(350);
        await page.screenshot({
          path: `test-results/graybox-${era.name}-${viewport.width}x${viewport.height}.png`,
        });

        // Unknown landmark rejects instead of hanging.
        const rejected = await page.evaluate(async () => {
          const graybox = (
            window as unknown as { __graybox: { focus: (id: string) => Promise<void> } }
          ).__graybox;
          try {
            await graybox.focus("nowhere");
            return false;
          } catch {
            return true;
          }
        });
        expect(rejected).toBe(true);

        expect(errors).toEqual([]);
      });
    });
  }
}
