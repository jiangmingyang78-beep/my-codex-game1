import { SURVIVAL_CAMP } from "./survivalBiomes";
import { chunkHash } from "./survivalNoise";

/** 地标生成器 */
export class LandmarkGenerator {
  constructor(
    private seed: number,
    private probability = 0.1, // 每个区块10%概率
    private camp = SURVIVAL_CAMP,
  ) {}

  /** 检查区块是否应该生成地标 */
  shouldGenerateLandmark(chunkX: number, chunkY: number): boolean {
    // 32×32区块（2×2 chunks）
    const districtX = Math.floor(chunkX / 2);
    const districtY = Math.floor(chunkY / 2);

    const hash = chunkHash(this.seed, districtX, districtY, 801);
    return hash / 0x100000000 < this.probability;
  }

  /** 获取地标类型 */
  getLandmarkType(
    districtX: number,
    districtY: number,
  ): "giant_tree" | "stone_circle" | "small_camp" {
    const hash = chunkHash(this.seed, districtX, districtY, 802);
    const value = hash / 0x100000000;

    if (value < 0.6) return "giant_tree"; // 60% 巨树
    if (value < 0.9) return "stone_circle"; // 30% 古老石阵
    return "small_camp"; // 10% 小营地
  }

  /** 获取地标位置（在区块内） */
  getLandmarkPosition(districtX: number, districtY: number): [number, number] {
    const hashX = chunkHash(this.seed, districtX, districtY, 803);
    const hashY = chunkHash(this.seed, districtX, districtY, 804);

    // 在区块内随机位置（避免边缘）
    const districtSize = 32;
    const x =
      districtX * districtSize +
      8 +
      ((hashX % 0x100000000) / 0x100000000) * (districtSize - 16);
    const y =
      districtY * districtSize +
      8 +
      ((hashY % 0x100000000) / 0x100000000) * (districtSize - 16);

    return [Math.floor(x), Math.floor(y)];
  }
}
