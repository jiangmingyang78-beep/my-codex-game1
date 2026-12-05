import type { GameData } from "@/core/dataTypes";
import { createRng } from "@/core/rng";
import type { DensityFieldEnhancer } from "./densityEnhancer";
import type { SurvivalBiome } from "./survivalBiomeCatalog";
import { SURVIVAL_CAMP } from "./survivalBiomes";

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
    const rubbleHints: Array<{ x: number; y: number }> = [];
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

        // 检查是否是矿脉簇中心
        const rngValue = rng();
        if (
          this.densityEnhancer.isOreClusterCenter(
            worldX,
            worldY,
            biome.rock,
            rngValue,
          )
        ) {
          const clusterDensity = this.densityEnhancer.getOreClusterDensity(
            worldX,
            worldY,
            biome.rock,
          );
          const distanceFromCamp = Math.hypot(
            worldX - this.camp.x,
            worldY - this.camp.y,
          );

          // 获取簇大小（使用 densityEnhancer 的方法）
          const clusterSize = this.densityEnhancer.getClusterSize(
            worldX,
            worldY,
            clusterDensity,
            distanceFromCamp,
          );

          // 确定矿石类型（基于距离和稀有度）
          const oreType = this.chooseOreType(
            distanceFromCamp,
            biome.veins,
            rng,
          );

          // 生成成员位置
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
            tier: this.getClusterTier(distanceFromCamp, clusterDensity),
            oreType,
            memberPositions,
          });

          // 在边缘添加碎石提示
          this.addRubbleHints(worldX, worldY, clusterSize, rubbleHints, rng);
        }
      }
    }

    return { clusters, rubbleHints };
  }

  /** 选择矿石类型 */
  private chooseOreType(
    distanceFromCamp: number,
    availableVeins: readonly string[],
    _rng: () => number,
  ): string {
    // 简化版本：根据距离选择矿石类型
    // 实际应使用 spatialGradient.json 中的 oreRarity
    const tier = Math.min(
      5,
      Math.max(1, Math.floor(distanceFromCamp / 30) + 1),
    );

    if (availableVeins.includes("frostOre") && tier >= 4) return "frostOre";
    if (availableVeins.includes("iron") && tier >= 3) return "iron";
    if (availableVeins.includes("copper") && tier >= 2) return "copper";
    if (availableVeins.includes("quartz") && tier >= 1) return "quartz";

    // 默认返回第一个可用的
    return availableVeins[0] || "quartz";
  }

  /** 生成矿脉簇成员 */
  private generateClusterMembers(
    centerX: number,
    centerY: number,
    clusterSize: number,
    clusterSeed: number,
  ): Array<{ x: number; y: number; tier: number }> {
    const members: Array<{ x: number; y: number; tier: number }> = [];
    const _memberRng = createRng(clusterSeed);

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
    // 简化检查：确保坐标不是负数
    return x >= 0 && y >= 0;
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
    clusterSize: number,
    rubbleHints: Array<{ x: number; y: number }>,
    rng: () => number,
  ): void {
    const hintRadius = Math.min(5, clusterSize + 2);

    // 在边缘添加一些碎石提示
    for (let angle = 0; angle < Math.PI * 2; angle += Math.PI / 4) {
      if (rng() < 0.3) {
        // 30%概率添加碎石提示
        const dx = Math.round(Math.cos(angle) * hintRadius);
        const dy = Math.round(Math.sin(angle) * hintRadius);

        rubbleHints.push({
          x: centerX + dx,
          y: centerY + dy,
        });
      }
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

    let clusterIndex = 0;
    for (const cluster of clusters) {
      let memberIndex = 0;
      for (const member of cluster.memberPositions) {
        objects.push({
          id: `ore_cluster_${clusterIndex}_${memberIndex}`,
          x: member.x * tileSize + tileSize / 2,
          y: member.y * tileSize + tileSize / 2,
          oreType: cluster.oreType,
          tier: member.tier,
        });
        memberIndex++;
      }
      clusterIndex++;
    }

    return objects;
  }
}
