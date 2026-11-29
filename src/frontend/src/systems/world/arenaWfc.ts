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
  const adjacent = Array.from(cells, (_, i) =>
    [
      i % width > 0 ? i - 1 : -1,
      i % width < width - 1 ? i + 1 : -1,
      i >= width ? i - width : -1,
      i < cells.length - width ? i + width : -1,
    ].filter((neighbor) => neighbor >= 0),
  );

  // Reserve a straight two-tile crossing with two neighboring barrels to start a chain.
  const motifs: { ice: number[]; oil: number[] }[] = [];
  for (let y = 1; y < height - 2; y++) {
    for (let x = 1; x < width - 2; x++) {
      if (
        !mutable(x, y) ||
        !mutable(x + 1, y) ||
        !mutable(x, y + 1) ||
        !mutable(x + 1, y + 1)
      )
        continue;
      const a = index(x, y);
      const b = a + 1;
      const c = a + width;
      const d = c + 1;
      motifs.push(
        { ice: [a, b], oil: [c, d] },
        { ice: [c, d], oil: [a, b] },
        { ice: [a, c], oil: [b, d] },
        { ice: [b, d], oil: [a, c] },
      );
    }
  }
  if (!motifs.length) return null;
  const motif = motifs[Math.floor(rng() * motifs.length)];
  for (let i = 0; i < cells.length; i++)
    if (!mutable(i % width, Math.floor(i / width))) cells[i] = "empty";
  for (const i of motif.ice) cells[i] = "ice_bridge";
  for (const i of motif.oil) cells[i] = "oil_barrel";

  const cover = Array.from(cells, (_, i) => i).filter(
    (i) => cells[i] === undefined,
  );
  if (!cover.length) return null;
  cells[cover[Math.floor(rng() * cover.length)]] = "stone_pillar";
  let pillars = 1;
  let oils = motif.oil.length;
  const onAxis = (i: number) =>
    motif.ice[1] - motif.ice[0] === 1
      ? Math.floor(i / width) === Math.floor(motif.ice[0] / width)
      : i % width === motif.ice[0] % width;
  const preservesPaths = (blocked: number) => {
    const reached = new Set([0]);
    for (const current of reached) {
      for (const i of adjacent[current])
        if (i !== blocked && cells[i] !== "stone_pillar") reached.add(i);
    }
    return reached.size === cells.length - pillars - 1;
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
