import { Biome } from "../../shared/contracts";

/**
 * Land tile for a Past cell: 0 ground, 3 snow, 4 forest.
 * Snow/Alpine keep their tile regardless of tree density; other land
 * draws forest by biome (conifer/broadleaf) or by atlas tree density
 * above the Present threshold (170), so the lighthouse coast is not
 * blank. Visual only; walking rules live in sim.
 */
export function landTile(biome: Biome, treeDensity: number): number {
  if (biome === Biome.Snow || biome === Biome.Alpine) return 3;
  if (treeDensity > 170) return 4;
  if (biome === Biome.Conifer || biome === Biome.Broadleaf) return 4;
  return 0;
}
