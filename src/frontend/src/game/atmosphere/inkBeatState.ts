const BEAT1_BASE_SEC = 0.033;
const BEAT2_BASE_SEC = 0.033;
const BEAT3_BASE_SEC = 0.3;
const REVERT_SEC = 0.5;

export type InkBeatId = 0 | 1 | 2 | 3;

/** Zero-allocation 3-beat decree & expansion wave state machine. */
export class InkBeatState {
  beatId: InkBeatId = 0;
  beatProgress = 0;
  beatStrength = 0;
  waveRadius = 2;
  eclipseProgress = 1;
  originX = 0;
  originY = 0;
  revert = false;

  private elapsed = 1;
  private beat1Sec = BEAT1_BASE_SEC;
  private beat2Sec = BEAT2_BASE_SEC;
  private beat3Sec = BEAT3_BASE_SEC;
  private duration = REVERT_SEC;

  get isActive(): boolean {
    return this.beatId !== 0 || this.elapsed < this.duration;
  }

  triggerDecree(ox: number, oy: number, impactFlashMs: number): void {
    const scale = Math.max(0.25, impactFlashMs / 48);
    this.beat1Sec = BEAT1_BASE_SEC * scale;
    this.beat2Sec = BEAT2_BASE_SEC * scale;
    this.beat3Sec = BEAT3_BASE_SEC;
    this.duration = this.beat1Sec + this.beat2Sec + this.beat3Sec;
    this.elapsed = 0;
    this.originX = ox;
    this.originY = oy;
    this.revert = false;
    this.beatId = 1;
    this.beatProgress = 0;
    this.beatStrength = 1;
    this.waveRadius = 0.001;
    this.eclipseProgress = 0.002;
  }

  triggerRevert(ox: number, oy: number): void {
    this.elapsed = 0;
    this.duration = REVERT_SEC;
    this.originX = ox;
    this.originY = oy;
    this.revert = true;
    this.beatId = 0;
    this.beatProgress = 0;
    this.beatStrength = 0;
    this.waveRadius = 0.001;
    this.eclipseProgress = 1;
  }

  advance(sec: number, reducedMotion: boolean): void {
    this.elapsed = Math.min(this.duration, this.elapsed + Math.max(0, sec));
    if (reducedMotion || this.elapsed >= this.duration) {
      this.beatId = 0;
      this.beatProgress = 0;
      this.beatStrength = 0;
      this.waveRadius = 2;
      this.eclipseProgress = 1;
      return;
    }
    if (this.revert) {
      const t = this.elapsed / this.duration;
      this.beatId = 0;
      this.beatProgress = t;
      this.beatStrength = 0;
      this.waveRadius = (1 - (1 - t) ** 3) * 1.45;
      this.eclipseProgress = 1;
      return;
    }
    const t = this.elapsed;
    if (t < this.beat1Sec) {
      const p = t / this.beat1Sec;
      this.beatId = 1;
      this.beatProgress = p;
      this.beatStrength = 1;
      this.waveRadius = 0.001;
      this.eclipseProgress = 0.002 + 0.048 * p;
    } else if (t < this.beat1Sec + this.beat2Sec) {
      const p = (t - this.beat1Sec) / this.beat2Sec;
      this.beatId = 2;
      this.beatProgress = p;
      this.beatStrength = 1;
      this.waveRadius = 0.001;
      this.eclipseProgress = 0.05 + 0.283 * p;
    } else {
      const p = (t - this.beat1Sec - this.beat2Sec) / this.beat3Sec;
      this.beatId = 3;
      this.beatProgress = p;
      this.beatStrength = 1 - p;
      this.waveRadius = (1 - (1 - p) ** 3) * 1.48;
      this.eclipseProgress = 0.333 + 0.667 * p;
    }
  }
}
