import spatialGradient from "@/data/spatialGradient.json";
import { SURVIVAL_CAMP } from "./survivalBiomes";
import { campWildness, lerp, seededValue, terrainNoise } from "./survivalNoise";

export interface DensityFieldConfig {
  /** 低频噪音频率 (默认 0.025，即 1/40) */
  lowFrequency: number;
  /** 高频噪音频率 (默认 0.15，即 1/6.67) */
  highFrequency: number;
  /** 高频噪音权重 (默认 0.2) */
  highFrequencyWeight: number;
  /** 密度阈值下限 (默认 0.35) */
  thresholdLow: number;
  /** 密度阈值上限 (默认 0.65) */
  thresholdHigh: number;
  /** 最小树间距 (稀疏区，默认 6 格) */
  minTreeSpacing: number;
  /** 最大树间距 (茂密区，默认 1.5 格) */
  maxTreeSpacing: number;
  /** 树放置基础概率系数 (默认 0.6) */
  treePlacementBase: number;
  /** 矿脉簇噪音种子偏移 */
  oreClusterSeedOffset: number;
  /** 矿脉簇阈值 (默认 0.75) */
  clusterThreshold: number;
  /** 最小矿脉簇大小 (默认 3) */
  minClusterSize: number;
  /** 最大矿脉簇大小 (默认 8) */
  maxClusterSize: number;
  /** 矿脉簇衰减半径 (默认 3) */
  clusterFalloffRadius: number;
  edgeRubbleWeight?: number;
  visualHintRadius?: number;
}

const {
  densityField,
}: Pick<typeof spatialGradient, "oreChance"> & {
  densityField?: DensityFieldConfig;
} = spatialGradient;

const fallbackDensityConfig: DensityFieldConfig = {
  lowFrequency: 0.025, // 1/40
  highFrequency: 0.15, // 1/6.67
  highFrequencyWeight: 0.2,
  thresholdLow: 0.35,
  thresholdHigh: 0.65,
  minTreeSpacing: 6,
  maxTreeSpacing: 1.5,
  treePlacementBase: 0.6,
  oreClusterSeedOffset: 0x1234,
  clusterThreshold: 0.75,
  minClusterSize: 3,
  maxClusterSize: 8,
  clusterFalloffRadius: 3,
};

export const DEFAULT_DENSITY_CONFIG = {
  ...(densityField ?? fallbackDensityConfig),
  edgeRubbleWeight: densityField?.edgeRubbleWeight ?? 0.3,
  visualHintRadius: densityField?.visualHintRadius ?? 2,
} satisfies DensityFieldConfig;

/** 平滑步进函数 (smoothstep) */
export const smoothstep = (t: number): number => t * t * (3 - 2 * t);

/** 在两个阈值之间应用平滑步进 */
export const smoothstepBetween = (
  value: number,
  low: number,
  high: number,
): number => {
  const t = Math.max(0, Math.min(1, (value - low) / (high - low)));
  return smoothstep(t);
};

/** 使用 terrainNoise 实现梯度噪音 */
function gradientNoise(
  seed: number,
  x: number,
  y: number,
  salt: number,
): number {
  // terrainNoise 返回 0-1 范围，我们转换为 -1 到 1
  return terrainNoise(seed, x, y, salt) * 2 - 1;
}

/** 密度场增强器 */
export class DensityFieldEnhancer {
  constructor(
    private seed: number,
    private config: DensityFieldConfig = DEFAULT_DENSITY_CONFIG,
    private camp = SURVIVAL_CAMP,
  ) {}

  get rubbleHintSettings() {
    return {
      probability:
        this.config.edgeRubbleWeight ?? DEFAULT_DENSITY_CONFIG.edgeRubbleWeight,
      radius:
        this.config.visualHintRadius ?? DEFAULT_DENSITY_CONFIG.visualHintRadius,
    };
  }

  /** 获取基础密度场值 (0-1) */
  getBaseDensity(x: number, y: number, salt = 601): number {
    // 低频噪音
    const lowNoise = gradientNoise(
      this.seed,
      x * this.config.lowFrequency,
      y * this.config.lowFrequency,
      salt,
    );

    // 高频噪音（打碎边缘）
    const highNoise = gradientNoise(
      this.seed,
      x * this.config.highFrequency,
      y * this.config.highFrequency,
      salt + 1,
    );

    // 将噪音从 [-1, 1] 转换到 [0, 1]
    const lowNormalized = (lowNoise + 1) / 2;
    const highNormalized = (highNoise + 1) / 2;

    // 应用平滑步进增强对比度
    const lowDensity = smoothstepBetween(
      lowNormalized,
      this.config.thresholdLow,
      this.config.thresholdHigh,
    );

    const highDensity = smoothstepBetween(
      highNormalized,
      this.config.thresholdLow,
      this.config.thresholdHigh,
    );

    // 混合高低频噪音
    const rawDensity =
      lowDensity * (1 - this.config.highFrequencyWeight) +
      highDensity * this.config.highFrequencyWeight;

    // 应用营地距离衰减
    const wildness = campWildness(x, y, this.camp);
    return rawDensity * wildness;
  }

  /** 获取树木生成密度 (考虑生物群系权重) */
  getTreeDensity(x: number, y: number, biomeTree: number): number {
    const baseDensity = this.getBaseDensity(x, y, 611);
    return baseDensity * biomeTree;
  }

  /** 获取树放置间距（基于密度） */
  getTreeSpacing(density: number): number {
    return lerp(
      this.config.minTreeSpacing,
      this.config.maxTreeSpacing,
      density,
    );
  }

  /** 判断是否应该放置树木 */
  shouldPlaceTree(
    x: number,
    y: number,
    biomeTree: number,
    rngValue: number,
    currentSpacing: number,
  ): boolean {
    const density = this.getTreeDensity(x, y, biomeTree);
    const placementProb =
      density * density * this.config.treePlacementBase * biomeTree;

    // 检查概率和最小间距
    return (
      rngValue < placementProb && currentSpacing >= this.getTreeSpacing(density)
    );
  }

  /** 获取矿脉簇密度 */
  getOreClusterDensity(
    x: number,
    y: number,
    biomeRock = 1,
    salt = 621,
  ): number {
    // 使用不同种子的噪音识别矿脉区域
    const oreSeed = this.seed ^ this.config.oreClusterSeedOffset;
    const oreNoise = gradientNoise(
      oreSeed,
      x * (this.config.lowFrequency * 0.8), // 稍低的频率
      y * (this.config.lowFrequency * 0.8),
      salt,
    );

    // 将噪音从 [-1, 1] 转换到 [0, 1]
    const oreNormalized = (oreNoise + 1) / 2;

    // 应用更强的阈值
    const thresholdAdjusted = smoothstepBetween(
      oreNormalized,
      this.config.clusterThreshold - 0.1,
      this.config.clusterThreshold + 0.1,
    );

    // 结合生物群系权重
    return thresholdAdjusted * biomeRock;
  }

  /** 判断是否是矿脉簇中心 */
  isOreClusterCenter(
    x: number,
    y: number,
    biomeRock: number,
    rngValue: number,
  ): boolean {
    // The noise gate shapes clusters. Biome rock only weights the placement roll.
    const clusterDensity = this.getOreClusterDensity(x, y);
    return (
      clusterDensity > this.config.clusterThreshold &&
      rngValue < clusterDensity * biomeRock
    );
  }

  /** 获取矿脉簇大小（基于密度和距离） */
  getClusterSize(
    _x: number,
    _y: number,
    clusterDensity: number,
    distanceFromCamp: number,
  ): number {
    // 离营地越远，簇越大
    const distanceFactor = Math.min(1, distanceFromCamp / 100);
    const densityFactor =
      (clusterDensity - this.config.clusterThreshold) /
      (1 - this.config.clusterThreshold);

    const sizeRange = this.config.maxClusterSize - this.config.minClusterSize;
    const baseSize = this.config.minClusterSize + sizeRange * densityFactor;

    return Math.floor(baseSize * (1 + 0.5 * distanceFactor));
  }

  /** 获取矿脉成员位置（相对于中心） */
  getClusterMemberOffsets(
    clusterSeed: number,
    clusterSize: number,
    memberIndex: number,
  ): [number, number] | null {
    if (memberIndex >= clusterSize) return null;

    // 使用伪随机分布确定成员位置
    const angleHash = seededValue(clusterSeed, memberIndex, 0, 701);
    const radiusHash = seededValue(clusterSeed, memberIndex, 1, 702);

    // 高斯衰减分布
    const maxRadius = this.config.clusterFalloffRadius;
    const radius =
      Math.sqrt(-2 * Math.log(1 - radiusHash * 0.99)) * (maxRadius * 0.5);
    const angle = angleHash * Math.PI * 2;

    const dx = Math.cos(angle) * radius;
    const dy = Math.sin(angle) * radius;

    // 取整到整数坐标
    return [Math.round(dx), Math.round(dy)];
  }

  /** 获取矿脉成员等级（基于距离中心的距离） */
  getClusterMemberTier(distanceFromCenter: number): number {
    // 中心放高阶矿，外围放低阶矿
    const maxDist = this.config.clusterFalloffRadius;
    if (distanceFromCenter <= 1) return 3; // 中心：高阶
    if (distanceFromCenter <= maxDist * 0.5) return 2; // 中间：中阶
    return 1; // 外围：低阶
  }
}
