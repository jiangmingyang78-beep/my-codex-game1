/** World positions use signed pixel coordinates; integer cells are packed modulo 2^16. */
const cellKey = (x: number, y: number) => ((x & 0xffff) << 16) | (y & 0xffff);

/** Two-component scaled norm on AI paths. Scaling preserves precision at world boundaries. */
export function distance2D(dx: number, dy: number): number {
  const x = Math.abs(dx);
  const y = Math.abs(dy);
  if (!(x < Number.POSITIVE_INFINITY && y < Number.POSITIVE_INFINITY))
    return Math.hypot(dx, dy);
  const wider = x >= y;
  const scale = wider ? x : y;
  if (scale === 0) return 0;
  const ratio = (wider ? y : x) / scale;
  return Math.sqrt(1 + ratio * ratio) * scale;
}

/** Preserve the simulation's exact circle boundary, skipping the norm outside its AABB. */
export function withinRadius(dx: number, dy: number, radius: number): boolean {
  return (
    Math.abs(dx) <= radius &&
    Math.abs(dy) <= radius &&
    Math.hypot(dx, dy) <= radius
  );
}

/** Row-major disk offsets shared by fixed-radius tile operations. */
export function tileDisk(radius: number): Int32Array {
  const offsets: number[] = [];
  for (let y = -radius; y <= radius; y++) {
    for (let x = -radius; x <= radius; x++) {
      if (withinRadius(x, y, radius)) offsets.push(x, y);
    }
  }
  return Int32Array.from(offsets);
}

/** A snapshot of positions. Query results are insertion indices in insertion order. */
export class SpatialHash {
  private xs: Float64Array;
  private ys: Float64Array;
  private links: Int32Array;
  private keys: Int32Array;
  private heads: Int32Array;
  private stamps: Uint32Array;
  private found: Uint32Array;
  private generation = 1;
  private size = 0;
  private indexed = false;

  constructor(
    private readonly cellShift: number,
    capacity = 128,
  ) {
    const slots = 2 ** Math.ceil(Math.log2(capacity));
    this.xs = new Float64Array(slots);
    this.ys = new Float64Array(slots);
    this.links = new Int32Array(slots);
    this.keys = new Int32Array(slots * 2);
    this.heads = new Int32Array(slots * 2);
    this.stamps = new Uint32Array(slots * 2);
    this.found = new Uint32Array(Math.ceil(slots / 32));
  }

  clear(): void {
    this.size = 0;
    this.indexed = false;
    this.generation = (this.generation + 1) >>> 0;
    if (this.generation === 0) {
      this.stamps.fill(0);
      this.generation = 1;
    }
  }

  add(x: number, y: number): number {
    if (this.size === this.xs.length) this.grow();
    const i = this.size++;
    this.xs[i] = x;
    this.ys[i] = y;
    if (this.indexed) this.insert(i);
    return i;
  }

  x(index: number): number {
    return this.xs[index];
  }

  y(index: number): number {
    return this.ys[index];
  }

  private cell(value: number): number {
    return value >= -0x80000000 && value < 0x80000000
      ? Math.floor(value) >> this.cellShift
      : Math.floor(value / (1 << this.cellShift));
  }

  private bucket(key: number): number {
    const mask = this.keys.length - 1;
    let slot =
      (Math.imul(key >>> 16, 0x85ebca6b) ^ Math.imul(key, 0x9e3779b1)) & mask;
    while (this.stamps[slot] === this.generation && this.keys[slot] !== key)
      slot = (slot + 1) & mask;
    return slot;
  }

  private insert(i: number): void {
    const key = cellKey(this.cell(this.xs[i]), this.cell(this.ys[i]));
    const slot = this.bucket(key);
    this.links[i] =
      this.stamps[slot] === this.generation ? this.heads[slot] : -1;
    this.stamps[slot] = this.generation;
    this.keys[slot] = key;
    this.heads[slot] = i;
  }

  private grow(): void {
    const xs = this.xs;
    const ys = this.ys;
    const capacity = xs.length * 2;
    this.xs = new Float64Array(capacity);
    this.ys = new Float64Array(capacity);
    this.xs.set(xs);
    this.ys.set(ys);
    this.links = new Int32Array(capacity);
    this.keys = new Int32Array(capacity * 2);
    this.heads = new Int32Array(capacity * 2);
    this.stamps = new Uint32Array(capacity * 2);
    this.found = new Uint32Array(Math.ceil(capacity / 32));
    if (this.indexed) for (let i = 0; i < this.size; i++) this.insert(i);
  }

  /** Clear an array before calling, or provide a typed buffer sized to the population. */
  queryRadius(
    x: number,
    y: number,
    r: number,
    out: number[] | Int32Array,
  ): number {
    let end = Array.isArray(out) ? out.length : 0;
    if (!this.size || !(r >= 0)) return end;
    const x0 = this.cell(x - r);
    const y0 = this.cell(y - r);
    const x1 = this.cell(x + r);
    const y1 = this.cell(y + r);
    const limit = r * r;
    // Scanning small groups is cheaper than probing more buckets than members.
    if ((x1 - x0 + 1) * (y1 - y0 + 1) >= this.size) {
      for (let i = 0; i < this.size; i++) {
        const dx = this.xs[i] - x;
        const dy = this.ys[i] - y;
        if (dx * dx + dy * dy <= limit) out[end++] = i;
      }
      return end;
    }
    if (!this.indexed) {
      for (let i = 0; i < this.size; i++) this.insert(i);
      this.indexed = true;
    }
    const { found, heads, links, xs, ys, stamps, generation } = this;
    const words = Math.ceil(this.size / 32);
    found.fill(0, 0, words);
    for (let cy = y0; cy <= y1; cy++) {
      const rowKey = cy & 0xffff;
      for (let cx = x0; cx <= x1; cx++) {
        const slot = this.bucket(((cx & 0xffff) << 16) | rowKey);
        if (stamps[slot] !== generation) continue;
        for (let i = heads[slot]; i >= 0; i = links[i]) {
          const dx = xs[i] - x;
          const dy = ys[i] - y;
          if (dx * dx + dy * dy <= limit) found[i >>> 5] |= 1 << (i & 31);
        }
      }
    }
    for (let word = 0; word < words; word++) {
      let mask = found[word];
      while (mask) {
        out[end++] = word * 32 + 31 - Math.clz32(mask & -mask);
        mask &= mask - 1;
      }
    }
    return end;
  }
}
