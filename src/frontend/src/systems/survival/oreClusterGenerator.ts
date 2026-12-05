import { createRng } from "@/core/rng";
import { chooseOreByRarity } from "@/core/spatialGradient";
import type { DensityFieldEnhancer } from "./densityEnhancer";
import type { SurvivalBiome } from "./survivalBiomeCatalog";
import {
  SURVIVAL_CAMP,
  WORLD_MAX,
  WORLD_MIN,
  survivalCellKey,
} from "./survivalBiomes";

export interface OreCluster {
  centerX: number;
  centerY: number;
  size: number;
  seed: number;
  tier: number;
  oreType: string;
  memberPositions: Array<{ x: number; y: number; tier: number }>;
}

export interface OreClusterResult {
  clusters: OreCluster[];
  rubbleHints: Array<{ x: number; y: number }>;
}

type RubbleHints = Map<
  ReturnType<typeof survivalCellKey>,
  OreClusterResult["rubbleHints"][number]
>;

/** 矿脉簇生成器 */
export class OreClusterGenerator {
  constructor(
    private seed: number,
    private densityEnhancer: DensityFieldEnhancer,
    private camp = SURVIVAL_CAMP,
  ) {}

  /** 生成矿脉簇 */
  generateClustersInChunk(
    chunkX: number,
    chunkY: number,
    biomes: SurvivalBiome[],
    chunkWidth = 16,
    chunkHeight = 16,
  ): OreClusterResult {
    const clusters: OreCluster[] = [];
    const rubbleHints: RubbleHints = new Map();
    const rng = createRng(this.seed ^ chunkX ^ (chunkY << 8));

    const startX = chunkX * chunkWidth;
    const startY = chunkY * chunkHeight;

    // 扫描整个区块寻找矿脉簇中心
    for (let y = 0; y < chunkHeight; y++) {
      for (let x = 0; x < chunkWidth; x++) {
        const worldX = startX + x;
        const worldY = startY + y;

        // 获取生物群系
        const biome = biomes[y * chunkWidth + x] || biomes[0];
        if (!biome) continue;

        if (
          !this.densityEnhancer.isOreClusterCenter(
            worldX,
            worldY,
            biome.rock,
            rng(),
          )
        )
          continue;

        const clusterDensity = this.densityEnhancer.getOreClusterDensity(
          worldX,
          worldY,
        );
        const distanceFromCamp = Math.hypot(
          worldX - this.camp.x,
          worldY - this.camp.y,
        );
        const tier = this.getClusterTier(distanceFromCamp, clusterDensity);
        const oreType = chooseOreByRarity(biome.veins, rng(), tier);
        if (oreType === null) continue;

        const clusterSize = this.densityEnhancer.getClusterSize(
          worldX,
          worldY,
          clusterDensity,
          distanceFromCamp,
        );
        const clusterSeed = this.seed ^ worldX ^ (worldY << 16);
        const memberPositions = this.generateClusterMembers(
          worldX,
          worldY,
          clusterSize,
          clusterSeed,
        );

        clusters.push({
          centerX: worldX,
          centerY: worldY,
          size: clusterSize,
          seed: clusterSeed,
          tier,
          oreType,
          memberPositions,
        });
        this.addRubbleHints(worldX, worldY, rubbleHints, rng);
      }
    }

    return { clusters, rubbleHints: [...rubbleHints.values()] };
  }

  /** 生成矿脉簇成员 */
  private generateClusterMembers(
    centerX: number,
    centerY: number,
    clusterSize: number,
    clusterSeed: number,
  ): Array<{ x: number; y: number; tier: number }> {
    const members: Array<{ x: number; y: number; tier: number }> = [];

    for (let i = 0; i < clusterSize; i++) {
      const offsets = this.densityEnhancer.getClusterMemberOffsets(
        clusterSeed,
        clusterSize,
        i,
      );
      if (!offsets) continue;

      const [dx, dy] = offsets;
      const memberX = centerX + dx;
      const memberY = centerY + dy;

      // 检查位置是否有效
      if (this.isValidPosition(memberX, memberY)) {
        const distanceFromCenter = Math.sqrt(dx * dx + dy * dy);
        const tier =
          this.densityEnhancer.getClusterMemberTier(distanceFromCenter);

        members.push({
          x: memberX,
          y: memberY,
          tier,
        });
      }
    }

    return members;
  }

  /** 检查位置是否有效 */
  private isValidPosition(x: number, y: number): boolean {
    return x >= WORLD_MIN && x < WORLD_MAX && y >= WORLD_MIN && y < WORLD_MAX;
  }

  /** 获取矿脉簇等级 */
  private getClusterTier(
    distanceFromCamp: number,
    clusterDensity: number,
  ): number {
    // 基于距离和密度计算等级
    const distanceTier = Math.min(
      5,
      Math.max(1, Math.floor(distanceFromCamp / 30) + 1),
    );
    const densityBonus = clusterDensity > 0.85 ? 1 : 0;

    return Math.min(5, distanceTier + densityBonus);
  }

  /** 添加碎石提示 */
  private addRubbleHints(
    centerX: number,
    centerY: number,
    rubbleHints: RubbleHints,
    rng: () => number,
  ): void {
    const { probability, radius } = this.densityEnhancer.rubbleHintSettings;

    for (let angle = 0; angle < Math.PI * 2; angle += Math.PI / 4) {
      if (rng() >= probability) continue;
      const x = centerX + Math.round(Math.cos(angle) * radius);
      const y = centerY + Math.round(Math.sin(angle) * radius);
      if (!this.isValidPosition(x, y)) continue;
      rubbleHints.set(survivalCellKey(x, y), { x, y });
    }
  }

  /** 将矿脉簇转换为世界对象 */
  static convertClustersToWorldObjects(
    clusters: OreCluster[],
    tileSize: number,
  ): Array<{
    id: string;
    x: number;
    y: number;
    oreType: string;
    tier: number;
  }> {
    const objects: Array<{
      id: string;
      x: number;
      y: number;
      oreType: string;
      tier: number;
    }> = [];

    for (const cluster of clusters) {
      for (const [memberIndex, member] of cluster.memberPositions.entries()) {
        objects.push({
          id: `ore_cluster_${cluster.centerX}_${cluster.centerY}_${memberIndex}`,
          x: member.x * tileSize + tileSize / 2,
          y: member.y * tileSize + tileSize / 2,
          oreType: cluster.oreType,
          tier: member.tier,
        });
      }
    }

    return objects;
  }
}
