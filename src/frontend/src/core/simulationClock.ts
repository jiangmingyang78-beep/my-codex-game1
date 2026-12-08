export type SimulationSpeed = 1 | 2 | 4;

/** Simulation time is supplied by the caller. Paused frames add no time debt. */
export class SimulationClock {
  private pending = 0;
  private count = 0;
  private speed: SimulationSpeed = 1;
  private paused = false;

  constructor(
    readonly tickSec: number = 1 / 60,
    private readonly tick?: (sec: number) => void,
    startTick = 0,
  ) {
    this.count = startTick;
    if (!Number.isFinite(tickSec) || tickSec <= 0)
      throw new RangeError("tickSec must be finite and positive");
  }

  get ticks(): number {
    return this.count;
  }

  get isPaused(): boolean {
    return this.paused;
  }

  setSpeed(speed: SimulationSpeed): void {
    if (speed !== 1 && speed !== 2 && speed !== 4)
      throw new RangeError("Simulation speed must be 1, 2 or 4");
    this.speed = speed;
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
  }

  advance(elapsedSec: number): number {
    if (this.paused || !Number.isFinite(elapsedSec) || elapsedSec <= 0)
      return 0;
    const pending = this.pending + (elapsedSec * this.speed) / this.tickSec;
    const whole = Math.floor(pending + 1e-9);
    this.stepTicks(whole);
    this.pending = Math.max(0, pending - whole);
    return whole;
  }

  /** Direct stepping ignores wall time, playback speed and pause. */
  stepTicks(n: number): void {
    if (
      !Number.isSafeInteger(n) ||
      n < 0 ||
      n > Number.MAX_SAFE_INTEGER - this.count
    )
      throw new RangeError("Tick count must be a nonnegative safe integer");
    for (let i = 0; i < n; i++) {
      this.tick?.(this.tickSec);
      this.count++;
    }
  }
}
