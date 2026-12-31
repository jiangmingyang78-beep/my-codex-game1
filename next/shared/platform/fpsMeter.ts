/**
 * Frame-rate display: average and slowest 5% over the last 10 seconds.
 * Frame times go into a preallocated ring buffer; the display updates at
 * most twice per second and the percentile sort reuses a scratch array,
 * so the per-frame path allocates nothing.
 */
const CAPACITY = 4096;
const WINDOW_MS = 10_000;
const UPDATE_MS = 500;

export class FpsMeter {
  private readonly element: HTMLElement;
  private readonly times = new Float64Array(CAPACITY);
  private readonly durations = new Float64Array(CAPACITY);
  private readonly scratch = new Float64Array(CAPACITY);
  private head = 0;
  private count = 0;
  private lastFrameMs = -1;
  private lastUpdateMs = 0;

  constructor(element: HTMLElement) {
    this.element = element;
    this.element.textContent = "— fps · low —";
  }

  /** Call once per rendered frame with a performance.now() timestamp. */
  frame(nowMs: number): void {
    if (this.lastFrameMs >= 0) {
      const index = (this.head + this.count) % CAPACITY;
      this.times[index] = nowMs;
      this.durations[index] = nowMs - this.lastFrameMs;
      if (this.count < CAPACITY) this.count++;
      else this.head = (this.head + 1) % CAPACITY;
    }
    this.lastFrameMs = nowMs;
    if (nowMs - this.lastUpdateMs >= UPDATE_MS) {
      this.lastUpdateMs = nowMs;
      this.render(nowMs);
    }
  }

  private render(nowMs: number): void {
    while (this.count > 0 && nowMs - this.times[this.head] > WINDOW_MS) {
      this.head = (this.head + 1) % CAPACITY;
      this.count--;
    }
    if (this.count < 2) return;
    let total = 0;
    for (let i = 0; i < this.count; i++) {
      const duration = this.durations[(this.head + i) % CAPACITY];
      this.scratch[i] = duration;
      total += duration;
    }
    const averageFps = (this.count / total) * 1000;
    const sorted = this.scratch.subarray(0, this.count).sort();
    const p95 = sorted[Math.min(this.count - 1, Math.floor(this.count * 0.95))];
    const lowFps = p95 > 0 ? 1000 / p95 : averageFps;
    this.element.textContent =
      `${Math.round(averageFps)} fps · low ${Math.round(lowFps)}`;
  }
}
