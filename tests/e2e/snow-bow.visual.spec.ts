import { expect, test } from "./browser-fixture";
import { openWorld } from "./survival-surface-fixture";

test("bow release plays a short cached PCM clip and respects mute", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const clips: {
      duration: number;
      samples: number;
      audible: boolean;
      id: number;
    }[] = [];
    const buffers = new WeakMap<AudioBuffer, number>();
    let next = 0;
    Reflect.set(window, "bowClips", clips);
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      const { buffer } = this;
      if (buffer && buffer.duration >= 0.089 && buffer.duration <= 0.091) {
        if (clips.length === 0) {
          this.addEventListener("ended", () => {
            Reflect.set(window, "firstBowEnded", true);
          }, { once: true });
        }
        if (!buffers.has(buffer)) buffers.set(buffer, ++next);
        clips.push({
          duration: buffer.duration,
          samples: buffer.length,
          audible: buffer
            .getChannelData(0)
            .some((sample) => Math.abs(sample) > 0.001),
          id: buffers.get(buffer)!,
        });
      }
      return Reflect.apply(start, this, args);
    };
  });
  await openWorld(page);
  const play = () =>
    page.evaluate(() => {
      Reflect.get(window, "surfaceRun").sound("bowRelease");
      return Reflect.get(window, "bowClips") as {
        duration: number;
        samples: number;
        audible: boolean;
        id: number;
      }[];
    });
  const first = await play();
  expect(first).toHaveLength(1);
  expect(first[0].duration).toBeCloseTo(0.09, 3);
  expect(first[0].samples).toBeGreaterThan(1_000);
  expect(first[0].audible).toBe(true);
  // The page clock is paused. Wait for real audio completion so the same-voice
  // throttle cannot mask a broken mute or suppress the restored shot.
  await expect
    .poll(() => page.evaluate(() => Reflect.get(window, "firstBowEnded")))
    .toBe(true);
  await page.locator("#mute").click();
  expect(await play()).toEqual(first);
  await page.locator("#mute").click();
  const restored = await play();
  expect(restored).toHaveLength(2);
  expect(restored[1]).toEqual(first[0]);
});
