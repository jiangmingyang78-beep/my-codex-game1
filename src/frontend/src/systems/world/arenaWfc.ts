import { createRng } from "@/core/rng";

export type ArenaBlock = "empty" | "ice_bridge" | "oil_barrel" | "stone_pillar";
const WEIGHTS = { empty: 9, ice_bridge: 2, oil_barrel: 2, stone_pillar: 3 };

/** Collapse a small, initially open footprint. The perimeter and reserved cells stay open. */
export function solveArena(
  width: number,
  height: number,
  seed: number,
  reserved: ReadonlySet<number> = new Set(),
): ArenaBlock[] | null {
  const rng = createRng(seed);
  const cells = Array<ArenaBlock | undefined>(width * height);
  const index = (x: number, y: number) => y * width + x;
  const mutable = (x: number, y: number) =>
    x > 0 &&
    x < width - 1 &&
    y > 0 &&
    y < height - 1 &&
    !reserved.has(index(x, y));

  // Reserve a straight two-tile crossing with two neighboring barrels to start a chain.
  const anchors: number[] = [];
  for (let y = 1; y < height - 2; y++) {
    for (let x = 1; x < width - 2; x++) {
      if (
        !mutable(x, y) ||
        !mutable(x + 1, y) ||
        !mutable(x, y + 1) ||
        !mutable(x + 1, y + 1)
      )
        continue;
      anchors.push(index(x, y));
    }
  }
  if (!anchors.length) return null;
  const adjacent = Array.from(cells, (_, i) => {
    const neighbors: number[] = [];
    const col = i % width;
    if (col > 0 && i >= 1) neighbors.push(i - 1);
    if (col < width - 1) neighbors.push(i + 1);
    if (i >= width) neighbors.push(i - width);
    if (i < cells.length - width && i + width >= 0) neighbors.push(i + width);
    return neighbors;
  });
  // The same four variants per anchor, in the original seeded order.
  const choice = Math.floor(rng() * (anchors.length * 4));
  const anchor = anchors[Math.floor(choice / 4)];
  const variant = choice % 4;
  const step = variant < 2 ? 1 : width;
  const offset = variant < 2 ? width : 1;
  const iceStart = (variant & 1) === 0 ? anchor : anchor + offset;
  const oilStart = (variant & 1) === 0 ? anchor + offset : anchor;
  for (let i = 0; i < cells.length; i++)
    if (!mutable(i % width, Math.floor(i / width))) cells[i] = "empty";
  cells[iceStart] = cells[iceStart + step] = "ice_bridge";
  cells[oilStart] = cells[oilStart + step] = "oil_barrel";

  const cover: number[] = [];
  for (let i = 0; i < cells.length; i++)
    if (cells[i] === undefined) cover.push(i);
  if (!cover.length) return null;
  cells[cover[Math.floor(rng() * cover.length)]] = "stone_pillar";
  let pillars = 1;
  let oils = 2;
  const onAxis = (i: number) =>
    step === 1
      ? Math.floor(i / width) === Math.floor(iceStart / width)
      : i % width === iceStart % width;
  const visited = new Uint32Array(cells.length);
  const queue: number[] = [];
  let traversal = 0;
  const preservesPaths = (blocked: number) => {
    if (traversal === 0xffffffff) {
      visited.fill(0);
      traversal = 0;
    }
    traversal++;
    visited[0] = traversal;
    queue[0] = 0;
    let count = 1;
    for (let head = 0; head < count; head++) {
      for (const i of adjacent[queue[head]]) {
        if (
          i === blocked ||
          cells[i] === "stone_pillar" ||
          visited[i] === traversal
        )
          continue;
        visited[i] = traversal;
        queue[count++] = i;
      }
    }
    return count === cells.length - pillars - 1;
  };

  const domain = (i: number): ArenaBlock[] => {
    const options: ArenaBlock[] = ["empty"];
    if (adjacent[i].some((j) => cells[j] === "ice_bridge")) {
      if (onAxis(i)) options.push("ice_bridge");
      if (oils < 3) options.push("oil_barrel");
    }
    if (
      pillars < 3 &&
      adjacent[i].every((j) => cells[j] !== "stone_pillar") &&
      preservesPaths(i)
    )
      options.push("stone_pillar");
    return options;
  };

  // Recompute domains after each collapse. Every constraint has an empty fallback.
  while (cells.includes(undefined)) {
    let lowest = Number.POSITIVE_INFINITY;
    const choices: { i: number; options: ArenaBlock[] }[] = [];
    for (let i = 0; i < cells.length; i++) {
      if (cells[i] !== undefined) continue;
      const options = domain(i);
      if (options.length > lowest) continue;
      if (options.length < lowest) choices.length = 0;
      lowest = options.length;
      choices.push({ i, options });
    }
    const { i, options } = choices[Math.floor(rng() * choices.length)];
    let roll = rng() * options.reduce((n, block) => n + WEIGHTS[block], 0);
    const block = options.find((option) => {
      roll -= WEIGHTS[option];
      return roll < 0;
    })!;
    cells[i] = block;
    if (block === "stone_pillar") pillars++;
    if (block === "oil_barrel") oils++;
  }
  return cells as ArenaBlock[];
}
