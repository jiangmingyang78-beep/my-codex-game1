import type { Page, TestInfo } from "@playwright/test";
import { expect } from "./browser-fixture";

// Read the actual painted map, including the gold observation trail through
// the opening at (22, 9). No access to the forest session or debug hooks.
export async function verifyBank(
  page: Page,
  info: TestInfo,
  restored: boolean,
) {
  const map = page.locator(".forest-map canvas");
  await expect(map).toBeVisible();
  await expect
    .poll(() =>
      map.evaluate((node) => {
        const context = (node as HTMLCanvasElement).getContext("2d");
        if (!context) throw new Error("Missing map surface");
        const count = (
          x: number,
          y: number,
          w: number,
          h: number,
          colors: number[],
        ) => {
          const pixels = context.getImageData(x, y, w, h).data;
          let total = 0;
          for (let i = 0; i < pixels.length; i += 4) {
            if (
              colors.includes(
                pixels[i] * 65536 + pixels[i + 1] * 256 + pixels[i + 2],
              )
            )
              total++;
          }
          return total;
        };
        return {
          water: count(416, 163, 112, 7, [0x337885]) > 100,
          dry: count(416, 163, 112, 7, [0x71583d]) > 100,
          reeds: count(416, 156, 112, 6, [0xadc759]) > 4,
          gapTrail: count(356, 150, 8, 6, [0xedb35d, 0xfff6cd]) > 0,
        };
      }),
    )
    .toEqual({
      water: restored,
      dry: !restored,
      reeds: restored,
      gapTrail: restored,
    });
  await info.attach(restored ? "flowing-east-trail" : "dry-west-trail", {
    body: await map.screenshot(),
    contentType: "image/png",
  });
}
