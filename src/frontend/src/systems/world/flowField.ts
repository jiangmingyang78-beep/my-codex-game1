import type { LightGrid } from "./lightGrid";

type TravelCost = (x: number, y: number) => number;
type Costs = TravelCost | Float64Array;

export function lightAvoidanceCost(block: number): number {
  const brightness = Math.max(0, block - 3) / 12;
  return 8 * brightness ** 2;
}

/** Only opt-in fields pay the gradient. Uniform ambient light gives no steering cue. */
export function withLightAvoidance(
  baseCost: TravelCost,
  light: Pick<LightGrid, "blockAt">,
): TravelCost {
  return (x, y) => {
    const base = baseCost(x, y);
    if (base <= 0 || !Number.isFinite(base)) return base;
    return base + lightAvoidanceCost(light.blockAt(x, y));
  };
}
/** Reverse four-connected Dijkstra with an indexed binary heap and reusable storage.
 * Cost is paid on entering a cell. Nonpositive or infinite cost blocks entry. */
export class FlowField {
  private readonly costs: Float64Array;
  private readonly dist: Float64Array;
  private readonly next: Int32Array;
  private readonly heap: Int32Array;
  private readonly priorities: Float64Array;
  private readonly position: Int32Array;
  private readonly affected: Int32Array;
  private readonly marked: Uint8Array;
  private readonly columns: Uint32Array;
  private initialized = false;
  private count = 0;
  private saveSolve = false;
  private readonly goal: number;
  private left = 0;
  private top = 0;
  private readonly recent: {
    left: number;
    top: number;
    costs: Float64Array;
    dist: Float64Array;
    next: Int32Array;
  }[] = [];
  private cursor = 0;
  readonly size: number;
  constructor(size = 32) {
    this.size = size;
    const half = size >> 1;
    this.goal = half * size + half;
    const area = size * size;
    this.affected = new Int32Array(area);
    this.marked = new Uint8Array(area);
    this.columns = new Uint32Array(area);
    for (let i = 0; i < area; i++) this.columns[i] = i % size;
    this.costs = new Float64Array(area);
    this.dist = new Float64Array(area);
    this.next = new Int32Array(area).fill(-1);
    this.heap = new Int32Array(area);
    this.priorities = new Float64Array(area);
    this.position = new Int32Array(area).fill(-1);
  }
  private push(cell: number) {
    const { position, heap, priorities, dist } = this;
    const value = dist[cell];
    let i = position[cell];
    if (i < 0) i = this.count++;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      const other = heap[parent];
      const priority = priorities[parent];
      if (priority <= value) break;
      heap[i] = other;
      priorities[i] = priority;
      position[other] = i;
      i = parent;
    }
    heap[i] = cell;
    priorities[i] = value;
    position[cell] = i;
  }
  private pop() {
    const { heap, priorities, position } = this;
    const first = heap[0];
    const count = --this.count;
    const last = heap[count];
    const value = priorities[count];
    let i = 0;
    while (i * 2 + 1 < count) {
      let child = i * 2 + 1;
      if (child + 1 < count && priorities[child + 1] < priorities[child])
        child++;
      const other = heap[child];
      const priority = priorities[child];
      if (value <= priority) break;
      heap[i] = other;
      priorities[i] = priority;
      position[other] = i;
      i = child;
    }
    heap[i] = last;
    priorities[i] = value;
    position[last] = i;
    position[first] = -1;
    return first;
  }
  private relax(from: number, to: number, via: number) {
    if (via >= this.dist[to]) return;
    if (!(this.costs[to] > 0 && this.costs[to] < Number.POSITIVE_INFINITY))
      return;
    this.dist[to] = via;
    this.next[to] = from;
    this.push(to);
  }
  // Only reuse full solves. Incremental repairs can retain a different equal-cost
  // successor. Restore distances too, so later repairs have the same starting state.
  private restore(costs: Float64Array) {
    for (const entry of this.recent) {
      if (entry.left !== this.left || entry.top !== this.top) continue;
      let i = 0;
      while (i < costs.length && costs[i] === entry.costs[i]) i++;
      if (i !== costs.length) continue;
      this.costs.set(costs);
      this.dist.set(entry.dist);
      this.next.set(entry.next);
      return true;
    }
    return false;
  }
  private remember() {
    const area = this.costs.length;
    const entry = this.recent[this.cursor] ?? {
      left: 0,
      top: 0,
      costs: new Float64Array(area),
      dist: new Float64Array(area),
      next: new Int32Array(area),
    };
    this.recent[this.cursor] = entry;
    entry.left = this.left;
    entry.top = this.top;
    entry.costs.set(this.costs);
    entry.dist.set(this.dist);
    entry.next.set(this.next);
    this.cursor = (this.cursor + 1) % 32;
  }
  compute(x: number, y: number, cost: Costs) {
    this.begin(x, y, cost);
    if (this.count) this.propagate();
  }
  private begin(x: number, y: number, cost: Costs) {
    // A moving goal invalidates any unfinished frontier from the previous tile.
    if (this.count) {
      this.position.fill(-1);
      this.count = 0;
    }
    this.saveSolve = false;
    const n = this.size;
    const half = n >> 1;
    this.initialized = true;
    this.left = x - half;
    this.top = y - half;
    // At most 32 local grids (640 KiB for 32x32), allocated on demand.
    const cacheable =
      n <= 32 &&
      typeof cost !== "function" &&
      cost.length === this.costs.length;
    if (cacheable && this.restore(cost)) return;
    this.dist.fill(Number.POSITIVE_INFINITY);
    this.next.fill(-1);
    if (typeof cost === "function") {
      for (let row = 0, i = 0; row < n; row++) {
        const tileY = this.top + row;
        for (let col = 0; col < n; col++, i++)
          this.costs[i] = cost(this.left + col, tileY);
      }
    } else {
      this.costs.set(cost);
    }
    this.dist[this.goal] = 0;
    this.push(this.goal);
    this.saveSolve = cacheable;
  }

  /** Keep unaffected shortest paths when hazards or walls change in place. */
  update(x: number, y: number, cost: Costs) {
    const n = this.size;
    const half = n >> 1;
    if (!this.initialized || this.left !== x - half || this.top !== y - half) {
      this.begin(x, y, cost);
      return;
    }
    const goal = this.goal;
    let end = 0;
    for (let row = 0, i = 0; row < n; row++) {
      const tileY = this.top + row;
      for (let col = 0; col < n; col++, i++) {
        const value =
          typeof cost === "function" ? cost(this.left + col, tileY) : cost[i];
        if (value === this.costs[i]) continue;
        // Repair must start from the complete tree with the original tie order.
        if (!end && this.count) this.propagate();
        this.costs[i] = value;
        this.marked[i] = 1;
        this.affected[end++] = i;
      }
    }
    if (!end) return;
    // Invalidate dependent successors all the way to the leaves, including islands
    // cut off by a newly closed gate. Boundary neighbours seed the reverse search.
    for (let k = 0; k < end; k++) {
      const i = this.affected[k];
      this.dist[i] = Number.POSITIVE_INFINITY;
      this.next[i] = -1;
      for (let d = 0; d < 4; d++) {
        const j = this.neighbor(i, d);
        if (j >= 0 && !this.marked[j] && this.next[j] === i) {
          this.marked[j] = 1;
          this.affected[end++] = j;
        }
      }
    }
    this.dist[goal] = 0;
    this.push(goal);
    for (let k = 0; k < end; k++) {
      const i = this.affected[k];
      for (let d = 0; d < 4; d++) {
        const j = this.neighbor(i, d);
        if (j >= 0 && !this.marked[j] && Number.isFinite(this.dist[j]))
          this.push(j);
      }
    }
    for (let k = 0; k < end; k++) this.marked[this.affected[k]] = 0;
    this.propagate();
  }

  private neighbor(i: number, direction: number) {
    const n = this.size;
    switch (direction) {
      case 0:
        return this.columns[i] > 0 ? i - 1 : -1;
      case 1:
        return this.columns[i] < n - 1 ? i + 1 : -1;
      case 2:
        return i >= n ? i - n : -1;
      default:
        return i < this.costs.length - n ? i + n : -1;
    }
  }
  private propagate(target = -1) {
    const { size: n, columns, dist, costs, goal } = this;
    const bottom = n * (n - 1);
    while (this.count) {
      // Positive edge costs cannot improve a path at the heap minimum.
      if (target >= 0 && dist[this.heap[0]] >= dist[target]) return;
      const i = this.pop();
      const col = columns[i];
      const cost = costs[i];
      const via = dist[i] + (i === goal && !(cost > 0) ? 1 : cost);
      if (col > 0) this.relax(i, i - 1, via);
      if (col < n - 1) this.relax(i, i + 1, via);
      if (i >= n) this.relax(i, i - n, via);
      if (i < bottom) this.relax(i, i + n, via);
    }
    if (this.saveSolve) {
      this.remember();
      this.saveSolve = false;
    }
  }
  /** Writes the next tile into caller-owned storage. */
  step(x: number, y: number, out: { x: number; y: number }) {
    const dx = x - this.left;
    const dy = y - this.top;
    if (dx < 0 || dy < 0 || dx >= this.size || dy >= this.size) return false;
    const cell = dy * this.size + dx;
    if (this.count) {
      const cost = this.costs[cell];
      if (!(cost > 0 && Number.isFinite(cost))) return false;
      if (this.dist[this.heap[0]] < this.dist[cell]) this.propagate(cell);
    }
    const i = this.next[cell];
    if (i < 0) return false;
    out.x = this.left + (i % this.size);
    out.y = this.top + Math.floor(i / this.size);
    return true;
  }
}
