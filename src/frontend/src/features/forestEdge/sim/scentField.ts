const species = ["deer", "human", "wolf"] as const;
export type ScentSpecies = (typeof species)[number];

type ScentOptions = {
  width?: number;
  height?: number;
  retention?: number;
  diffuseEvery?: number;
};

// Clamp each axis independently. The symmetric 3×3 kernel preserves mass even
// at corners and on single-row grids. Read only from the previous buffer.
function diffuse(
  source: Float32Array,
  target: Float32Array,
  width: number,
  height: number,
) {
  for (let y = 0; y < height; y++) {
    const row = y * width;
    const above = Math.max(0, row - width);
    const below = Math.min(source.length - width, row + width);
    for (let x = 0; x < width; x++) {
      const left = Math.max(0, x - 1);
      const right = Math.min(width - 1, x + 1);
      const top =
        source[above + left] + source[above + x] + source[above + right];
      const mid = source[row + left] + source[row + x] + source[row + right];
      const bottom =
        source[below + left] + source[below + x] + source[below + right];
      target[row + x] = (top + mid + bottom) / 9;
    }
  }
}

// Session-only presentation data. Never write to futureEcology or Journal.
// "Days ago" comes exclusively from external cross-era values, never local ticks.
export function createScentField({
  width = 128,
  height = 128,
  retention = 0.98,
  diffuseEvery = 8,
}: ScentOptions = {}) {
  for (const n of [width, height, diffuseEvery]) {
    if (!Number.isSafeInteger(n) || n < 1)
      throw new RangeError("Expected a positive integer");
  }
  if (!(retention >= 0 && retention <= 1))
    throw new RangeError("Invalid retention");

  const size = width * height;
  function layer() {
    return { scent: new Float32Array(size), visits: new Uint32Array(size) };
  }
  const layers = { deer: layer(), human: layer(), wolf: layer() };
  // Rotate one spare buffer through the three private layers.
  let spare = new Float32Array(size);

  function index(x: number, y: number) {
    if (!Number.isInteger(x) || x < 0 || x >= width) return -1;
    if (!Number.isInteger(y) || y < 0 || y >= height) return -1;
    return y * width + x;
  }

  return {
    width,
    height,
    deposit(kind: ScentSpecies, x: number, y: number, amount: number) {
      const i = index(x, y);
      if (i < 0 || !(amount > 0)) return;
      const { scent, visits } = layers[kind];
      const next = Math.fround(scent[i] + amount);
      if (!Number.isFinite(next)) return;
      scent[i] = next;
      if (visits[i] < 0xffffffff) visits[i]++;
    },

    // Call once per consecutive local tick, starting at 1.
    step(tick: number) {
      if (!Number.isSafeInteger(tick) || tick < 1)
        throw new RangeError("Invalid tick");
      for (const kind of species) {
        const current = layers[kind];
        const { scent } = current;
        for (let i = 0; i < size; i++) scent[i] *= retention;
        if (tick % diffuseEvery === 0) {
          diffuse(scent, spare, width, height);
          current.scent = spare;
          spare = scent;
        }
      }
    },

    intensity(kind: ScentSpecies, x: number, y: number) {
      return layers[kind].scent[index(x, y)] ?? 0;
    },

    footprintHeat(kind: ScentSpecies, x: number, y: number) {
      return Math.log1p(layers[kind].visits[index(x, y)] ?? 0);
    },

    territoryMask(threshold: number): boolean[] {
      return Array.from(layers.wolf.scent, (value) => value >= threshold);
    },
  };
}
