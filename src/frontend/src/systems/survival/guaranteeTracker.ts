/** 保底机制跟踪器 */
export class GuaranteeTracker {
  private consecutiveEmptyDistricts = new Map<string, number>();

  /** 更新连续空区块计数 */
  updateDistrict(districtKey: string, hasRareCluster: boolean): void {
    if (hasRareCluster) {
      this.consecutiveEmptyDistricts.set(districtKey, 0);
    } else {
      const current = this.consecutiveEmptyDistricts.get(districtKey) || 0;
      this.consecutiveEmptyDistricts.set(districtKey, current + 1);
    }
  }

  /** 获取概率增强系数 */
  getProbabilityBoost(
    districtKey: string,
    baseBoost = 0.5,
    maxBoost = 2.0,
  ): number {
    const consecutiveEmpty =
      this.consecutiveEmptyDistricts.get(districtKey) || 0;
    const boost = 1 + baseBoost * Math.min(consecutiveEmpty, 2); // 最多空2个区块
    return Math.min(boost, maxBoost);
  }
}
