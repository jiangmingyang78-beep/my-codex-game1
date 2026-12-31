import { describe, expect, it } from "vitest";
import { FpsMeter } from "./fpsMeter";

function meter(): { fps: FpsMeter; element: { textContent: string } } {
  const element = { textContent: "" };
  return { fps: new FpsMeter(element as unknown as HTMLElement), element };
}

/** Feed frames at a fixed interval from t0 for durationMs; returns end time. */
function feed(fps: FpsMeter, t0: number, intervalMs: number, durationMs: number): number {
  let t = t0;
  fps.frame(t);
  while (t - t0 < durationMs) {
    t += intervalMs;
    fps.frame(t);
  }
  return t;
}

describe("FpsMeter", () => {
  it("starts with a placeholder, then reports average and low", () => {
    const { fps, element } = meter();
    expect(element.textContent).toBe("— fps · low —");
    feed(fps, 0, 1000 / 60, 2000);
    expect(element.textContent).toMatch(/^\d+ fps · low \d+$/);
    expect(element.textContent).toBe("60 fps · low 60");
  });

  it("low is the slowest 5% (p95 frame time), not the average", () => {
    const { fps, element } = meter();
    // 90% of frames at 10 ms, 10% at 100 ms: average ~53 fps,
    // p95 frame time is 100 ms, so low must read ~10.
    let t = 0;
    fps.frame(t);
    for (let i = 0; i < 1000; i++) {
      t += i % 10 === 9 ? 100 : 10;
      fps.frame(t);
    }
    const match = element.textContent.match(/^(\d+) fps · low (\d+)$/);
    expect(match).not.toBeNull();
    expect(Number(match?.[1])).toBeGreaterThan(40);
    expect(Number(match?.[2])).toBeLessThanOrEqual(11);
  });

  it("evicts frames older than the 10 second window", () => {
    const { fps, element } = meter();
    // Two seconds of slow frames, then fast frames past the window:
    // the slow start must no longer drag the average down.
    let t = feed(fps, 0, 100, 2000);
    t = feed(fps, t, 1000 / 60, 11_000);
    expect(element.textContent).toBe("60 fps · low 60");
  });

  it("updates the display at most twice per second", () => {
    const { fps, element } = meter();
    // 20 ms frames: updates land exactly at 500/1000/1500/2000 ms.
    feed(fps, 0, 20, 2000);
    const shown = element.textContent;
    expect(shown).toBe("50 fps · low 50");
    // Slow frames inside one update interval must not repaint until
    // 500 ms have passed since the last update.
    for (const t of [2100, 2200, 2300, 2400]) fps.frame(t);
    expect(element.textContent).toBe(shown);
    fps.frame(2500);
    expect(element.textContent).not.toBe(shown);
  });
});
