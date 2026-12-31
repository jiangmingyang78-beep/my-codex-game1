import { expect, test, type Page } from "@playwright/test";

// Specific fingerprints: Phaser's bundle mentions WebGLRenderer once and
// THREE twice, so loose markers would false-fire now that engines load.
// The three marker uses matrixWorldInverse/data-engine, which survive
// tree-shaking of a partial three import (unlike /three\.js/, which a
// review injection of partial three code evaded) and never appear in
// the Phaser bundle.
const PHASER_MARKER = /phaser\.io|Phaser v3/;
const THREE_MARKER = /matrixWorldInverse|data-engine/;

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

/**
 * Count exact sky-colour pixels (Present scene background 0x9fd3e8) in
 * the lower half of a screenshot. Below the horizon must be terrain,
 * not sky: with margin 56 this is 0 at every heading/size; a review
 * probe with margin 8 measured sky at 23-26% of the frame touching
 * the bottom edge. Sky above the horizon (top corners at 844x390) is
 * expected and not counted here.
 */
async function skyPixelsInLowerHalf(page: Page, screenshot: Buffer): Promise<number> {
  return page.evaluate(async (base64: string) => {
    const image = new Image();
    image.src = `data:image/png;base64,${base64}`;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("no 2d context");
    ctx.drawImage(image, 0, 0);
    const top = Math.floor(canvas.height / 2);
    const data = ctx.getImageData(0, top, canvas.width, canvas.height - top).data;
    let sky = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i] === 0x9f && data[i + 1] === 0xd3 && data[i + 2] === 0xe8) sky++;
    }
    return sky;
  }, screenshot.toString("base64"));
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
        // Numeric fps, not the placeholder: poll until the meter has
        // enough frames to report average and low.
        await expect
          .poll(async () => (await page.locator("#fps").textContent()) ?? "", {
            timeout: 60_000,
          })
          .toMatch(/^\d+ fps · low \d+$/);
        // touch-action none on the scene canvas, so touch drags reach
        // pointer handlers instead of scrolling/zooming the page.
        const touchAction = await page.evaluate(() => {
          const canvas = document.querySelector("#scene canvas");
          return canvas ? getComputedStyle(canvas).touchAction : "missing";
        });
        expect(touchAction).toBe("none");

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
            // Real touch through the browser input pipeline (CDP), not a
            // synthetic dispatchEvent: this also proves touch-action and
            // pointer capture behave under actual touch.
            const cdp = await page.context().newCDPSession(page);
            const px = box.x + box.width / 2;
            const py = box.y + box.height / 2;
            await cdp.send("Input.dispatchTouchEvent", {
              type: "touchStart",
              touchPoints: [{ x: px, y: py, id: 7 }],
            });
            try {
              await expect
                .poll(async () => (await hook(page)).player?.x, { timeout: 60_000 })
                .toBeGreaterThan(start.player.x);
            } finally {
              await cdp.send("Input.dispatchTouchEvent", {
                type: "touchEnd",
                touchPoints: [],
              });
              await cdp.detach();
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

        // Present: Q and E turn opposite ways (distinct headings, not
        // just four turns returning to 0, which a sign error would pass).
        if (era.name === "present") {
          const before = (await hook(page)).heading;
          expect(before).toBe(0);
          if (viewport.touch) {
            await page.getByRole("button", { name: "Turn right" }).tap();
            expect((await hook(page)).heading).toBe(1);
            await page.getByRole("button", { name: "Turn left" }).tap();
            expect((await hook(page)).heading).toBe(0);
            await page.getByRole("button", { name: "Turn left" }).tap();
            expect((await hook(page)).heading).toBe(3);
            await page.getByRole("button", { name: "Turn right" }).tap();
            expect((await hook(page)).heading).toBe(0);
            for (let i = 0; i < 4; i++) {
              await page.getByRole("button", { name: "Turn right" }).tap();
            }
          } else {
            await page.keyboard.press("KeyE");
            expect((await hook(page)).heading).toBe(1);
            await page.keyboard.press("KeyQ");
            expect((await hook(page)).heading).toBe(0);
            await page.keyboard.press("KeyQ");
            expect((await hook(page)).heading).toBe(3);
            await page.keyboard.press("KeyE");
            expect((await hook(page)).heading).toBe(0);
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
            // Real one-finger drag through CDP touch input.
            const cdp = await page.context().newCDPSession(page);
            await cdp.send("Input.dispatchTouchEvent", {
              type: "touchStart",
              touchPoints: [{ x: cx, y: cy, id: 1 }],
            });
            for (let i = 1; i <= 4; i++) {
              await cdp.send("Input.dispatchTouchEvent", {
                type: "touchMove",
                touchPoints: [{ x: cx - 30 * i, y: cy - 10 * i, id: 1 }],
              });
            }
            await cdp.send("Input.dispatchTouchEvent", {
              type: "touchEnd",
              touchPoints: [],
            });
            await cdp.detach();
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

test.describe("past resize keeps the focused landmark", () => {
  test.use({ viewport: { width: 1280, height: 720 } });

  test("focus then resize, and resize during focus", async ({ page }) => {
    test.setTimeout(120_000);
    await page.goto("/past.html");
    await page.waitForFunction(
      () =>
        document.body.dataset.ready === "true" &&
        (window as unknown as { __graybox?: { ready: boolean } }).__graybox?.ready === true,
    );
    await focusLighthouse(page);
    let pos = (await hook(page)).landmarks.lighthouse;
    expect(pos.x).toBeGreaterThanOrEqual(0);
    expect(pos.x).toBeLessThanOrEqual(1280);
    expect(pos.y).toBeGreaterThanOrEqual(0);
    expect(pos.y).toBeLessThanOrEqual(720);

    // Phone turns: viewport shrinks after focus. Phaser Scale.RESIZE
    // keeps the old scroll, which used to push the lighthouse to
    // (970, 524), outside 844x390.
    await page.setViewportSize({ width: 844, height: 390 });
    await expect
      .poll(
        async () => {
          const p = (await hook(page)).landmarks.lighthouse;
          return p.x >= 0 && p.x <= 844 && p.y >= 0 && p.y <= 390;
        },
        { timeout: 10_000 },
      )
      .toBe(true);

    // Resize during focus must not time out.
    await page.setViewportSize({ width: 1280, height: 720 });
    const focusing = page.evaluate(async () => {
      const graybox = (
        window as unknown as { __graybox: { focus: (id: string) => Promise<void> } }
      ).__graybox;
      await graybox.focus("lighthouse");
      return true;
    });
    await page.setViewportSize({ width: 844, height: 390 });
    await expect(focusing).resolves.toBe(true);
    pos = (await hook(page)).landmarks.lighthouse;
    expect(pos.x).toBeGreaterThanOrEqual(0);
    expect(pos.x).toBeLessThanOrEqual(844);
    expect(pos.y).toBeGreaterThanOrEqual(0);
    expect(pos.y).toBeLessThanOrEqual(390);
  });
});

// Card 0.5: Past and Present get the Future's "Go to lighthouse" button.
// It moves the camera only; movement input returns the camera.
for (const viewport of viewports) {
  for (const era of eras.slice(0, 2)) {
    test.describe(`${era.name} go-to-lighthouse ${viewport.width}x${viewport.height}`, () => {
      test.use({
        viewport: { width: viewport.width, height: viewport.height },
        hasTouch: viewport.touch,
        isMobile: viewport.touch,
      });

      test("button fits, focuses lighthouse, player stays, movement returns camera", async ({
        page,
      }) => {
        test.setTimeout(120_000);
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
        page.on("console", (message) => {
          if (message.type() === "error") errors.push(`console: ${message.text()}`);
        });
        await page.goto(era.path);
        await page.waitForFunction(
          () =>
            document.body.dataset.ready === "true" &&
            (window as unknown as { __graybox?: { ready: boolean } }).__graybox?.ready === true,
        );

        const button = page.getByRole("button", { name: "Go to lighthouse" });
        await expect(button).toBeVisible();

        // Bounds before clicking: fully on screen, overlapping no other
        // control (touch pad, turn buttons, fps meter).
        const layout = await page.evaluate(() => {
          const go = [...document.querySelectorAll("button")].find(
            (element) => element.textContent === "Go to lighthouse",
          );
          if (!go) throw new Error("missing Go to lighthouse button");
          const rect = go.getBoundingClientRect();
          const others = [
            ...document.querySelectorAll("#controls button, #fps"),
          ]
            .filter((element) => element !== go)
            .map((element) => {
              const r = element.getBoundingClientRect();
              return { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
            })
            .filter((r) => r.right > r.left && r.bottom > r.top);
          return {
            rect: { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom },
            others,
            innerWidth: window.innerWidth,
            innerHeight: window.innerHeight,
          };
        });
        expect(layout.rect.left).toBeGreaterThanOrEqual(0);
        expect(layout.rect.top).toBeGreaterThanOrEqual(0);
        expect(layout.rect.right).toBeLessThanOrEqual(layout.innerWidth);
        expect(layout.rect.bottom).toBeLessThanOrEqual(layout.innerHeight);
        for (const other of layout.others) {
          const overlaps =
            layout.rect.left < other.right &&
            layout.rect.right > other.left &&
            layout.rect.top < other.bottom &&
            layout.rect.bottom > other.top;
          expect(overlaps).toBe(false);
        }

        const before = await hook(page);
        expect(before.player).not.toBeNull();
        if (viewport.touch) await button.tap();
        else await button.click();

        await expect
          .poll(
            async () => {
              const pos = (await hook(page)).landmarks.lighthouse;
              return (
                pos.x >= 0 &&
                pos.x <= viewport.width &&
                pos.y >= 0 &&
                pos.y <= viewport.height
              );
            },
            { timeout: 10_000 },
          )
          .toBe(true);
        // Camera only: the character did not move.
        expect((await hook(page)).player).toEqual(before.player);
        await page.waitForTimeout(350);
        await page.screenshot({
          path: `test-results/graybox05-${era.name}-${viewport.width}x${viewport.height}.png`,
        });

        // Present at all four headings from the lighthouse, both sizes:
        // terrain must fill below the horizon in every direction,
        // asserted on sky-colour pixels in the lower half, not only
        // screenshotted. Sky above the horizon may remain.
        if (era.name === "present") {
          for (let heading = 0; heading < 4; heading++) {
            expect((await hook(page)).heading).toBe(heading);
            const pos = (await hook(page)).landmarks.lighthouse;
            expect(pos.x).toBeGreaterThanOrEqual(0);
            expect(pos.x).toBeLessThanOrEqual(viewport.width);
            expect(pos.y).toBeGreaterThanOrEqual(0);
            expect(pos.y).toBeLessThanOrEqual(viewport.height);
            await page.waitForTimeout(350);
            const shot = await page.screenshot({
              path: `test-results/graybox05-present-heading${heading}-${viewport.width}x${viewport.height}.png`,
            });
            expect(await skyPixelsInLowerHalf(page, shot)).toBe(0);
            if (viewport.touch) {
              await page.getByRole("button", { name: "Turn right" }).tap();
            } else {
              await page.keyboard.press("KeyE");
            }
          }
          expect((await hook(page)).heading).toBe(0);
        }

        // Movement input returns the camera to the character: the
        // lighthouse leaves the view again.
        if (viewport.touch) {
          const pad = page.getByRole("button", { name: "Move east" });
          const box = await pad.boundingBox();
          if (!box) throw new Error("no pad button box");
          const cdp = await page.context().newCDPSession(page);
          await cdp.send("Input.dispatchTouchEvent", {
            type: "touchStart",
            touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2, id: 9 }],
          });
          try {
            await expect
              .poll(
                async () => {
                  const pos = (await hook(page)).landmarks.lighthouse;
                  return (
                    pos.x < 0 ||
                    pos.x > viewport.width ||
                    pos.y < 0 ||
                    pos.y > viewport.height
                  );
                },
                { timeout: 30_000 },
              )
              .toBe(true);
          } finally {
            await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
            await cdp.detach();
          }
        } else {
          await page.keyboard.down("KeyD");
          try {
            await expect
              .poll(
                async () => {
                  const pos = (await hook(page)).landmarks.lighthouse;
                  return (
                    pos.x < 0 ||
                    pos.x > viewport.width ||
                    pos.y < 0 ||
                    pos.y > viewport.height
                  );
                },
                { timeout: 30_000 },
              )
              .toBe(true);
          } finally {
            await page.keyboard.up("KeyD");
          }
        }
        expect(errors).toEqual([]);
      });
    });
  }
}
