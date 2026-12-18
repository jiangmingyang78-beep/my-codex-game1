# 架构与性能优化计划

> 历史提案。下方勾选和估计不证明已实现或已测量，也不派发任务。评估前核对固定版本的 [生存生成逻辑](../src/frontend/src/systems/survival/survivalPasses.ts)、区块生成及可比实测，遵循[现行规则](../AGENTS.md)。

## 1. 模块重构计划

### 1.1 分离关注点
```
survival/noise/           # 噪音计算库
  ├── gradientNoise.ts    # 梯度噪音实现
  ├── valueNoise.ts       # 值噪音实现
  ├── perlinNoise.ts      # Perlin 噪音实现
  └── noiseCache.ts       # 噪音缓存管理

survival/density/         # 密度场系统
  ├── densityField.ts     # 基础密度场
  ├── treePlacer.ts       # 树木放置策略
  ├── oreCluster.ts       # 矿脉簇生成器
  ├── landmarkSystem.ts   # 地标系统
  └── densityConfig.ts    # 配置接口和默认值
```

### 1.2 接口定义清晰化
```typescript
// 当前问题：DensityFieldEnhancer 方法过多
// 优化方案：策略模式
interface DensityStrategy {
  calculateDensity(x: number, y: number): number;
  shouldPlaceFeature(x: number, y: number, rng: number): boolean;
  getFeatureSpacing(density: number): number;
}

interface TreePlacementStrategy extends DensityStrategy {
  // 树木特定方法
}

interface OrePlacementStrategy extends DensityStrategy {
  // 矿脉特定方法
}
```

## 2. 性能优化方案

### 2.1 噪音计算缓存
```typescript
// 当前：每次调用都重新计算噪音
class CachedNoiseGenerator {
  private cache = new Map<string, number>();
  private precomputedChunks = new Map<string, Float32Array>();
  
  getNoise(x: number, y: number, frequency: number, seed: number): number {
    const key = `${Math.floor(x/frequency)},${Math.floor(y/frequency)},${seed}`;
    if (this.cache.has(key)) return this.cache.get(key)!;
    
    const value = gradientNoise(seed, x * frequency, y * frequency, 0);
    this.cache.set(key, value);
    return value;
  }
  
  // 区块级预计算
  precomputeChunk(chunkX: number, chunkY: number, resolution: number) {
    // 提前计算整个区块的噪音值
  }
}
```

### 2.2 LOD（细节层次）支持
```typescript
class MultiResolutionDensityField {
  private resolutions = [1, 4, 16]; // 1x, 4x, 16x 简化
  
  getDensity(x: number, y: number, detailLevel = 0): number {
    const resolution = this.resolutions[detailLevel];
    const simplifiedX = Math.floor(x / resolution);
    const simplifiedY = Math.floor(y / resolution);
    
    // 使用简化的坐标计算
    return this.calculateSimplifiedDensity(simplifiedX, simplifiedY, resolution);
  }
}
```

### 2.3 Web Worker 并行计算
```typescript
// 将世界生成分配到 Web Workers
class ParallelWorldGenerator {
  private workers: Worker[] = [];
  
  generateChunks(chunks: ChunkCoordinate[]): Promise<GeneratedChunk[]> {
    const chunkPerWorker = Math.ceil(chunks.length / this.workers.length);
    const promises = this.workers.map((worker, i) => {
      const assignedChunks = chunks.slice(i * chunkPerWorker, (i + 1) * chunkPerWorker);
      return worker.generateChunks(assignedChunks);
    });
    
    return Promise.all(promises).then(results => results.flat());
  }
}
```

## 3. 内存优化

### 3.1 使用 TypedArray 替代普通数组
```typescript
// 当前：number[][] 数组
// 优化：使用 Float32Array 或 Uint8Array
class OptimizedDensityGrid {
  private data: Float32Array;
  private width: number;
  private height: number;
  
  constructor(width: number, height: number) {
    this.width = width;
    this.height = height;
    this.data = new Float32Array(width * height);
  }
  
  set(x: number, y: number, value: number): void {
    this.data[y * this.width + x] = value;
  }
  
  get(x: number, y: number): number {
    return this.data[y * this.width + x];
  }
}
```

### 3.2 对象池模式
```typescript
// 减少垃圾回收压力
class OreClusterPool {
  private pool: OreCluster[] = [];
  private activeClusters = new Set<OreCluster>();
  
  acquire(): OreCluster {
    if (this.pool.length > 0) {
      const cluster = this.pool.pop()!;
      this.activeClusters.add(cluster);
      return cluster;
    }
    return new OreCluster();
  }
  
  release(cluster: OreCluster): void {
    cluster.reset(); // 重置状态
    this.activeClusters.delete(cluster);
    this.pool.push(cluster);
  }
}
```

## 4. 代码质量改进

### 4.1 测试覆盖率
```typescript
// 创建专门的测试文件
describe('DensityFieldEnhancer', () => {
  it('should calculate smoothstep correctly', () => {
    expect(smoothstep(0)).toBe(0);
    expect(smoothstep(1)).toBe(1);
  });
  
  it('should generate consistent density patterns', () => {
    const enhancer = new DensityFieldEnhancer(12345);
    const density1 = enhancer.getBaseDensity(10, 10);
    const density2 = enhancer.getBaseDensity(10, 10);
    expect(density1).toBe(density2); // 确定性输出
  });
});
```

### 4.2 性能基准测试
```typescript
// 添加性能监控
class PerformanceMonitor {
  static measure<T>(name: string, fn: () => T): T {
    const start = performance.now();
    try {
      return fn();
    } finally {
      const duration = performance.now() - start;
      if (duration > 16) { // 超过 60fps 的一帧时间
        console.warn(`Slow operation ${name}: ${duration.toFixed(2)}ms`);
      }
    }
  }
}

// 使用示例
const density = PerformanceMonitor.measure('getBaseDensity', () => {
  return enhancer.getBaseDensity(x, y);
});
```

## 5. 集成优化建议

### 5.1 渐进式世界生成
```typescript
// 当前：一次性生成所有区块
// 优化：按需生成 + 后台预生成
class ProgressiveWorldGenerator {
  private generationQueue: ChunkCoordinate[] = [];
  private generating = false;
  
  requestChunk(chunkX: number, chunkY: number): Promise<GeneratedChunk> {
    // 立即返回已生成的区块
    // 将未生成的区块加入队列
    // 在空闲时预生成周围区块
  }
}
```

### 5.2 配置热重载
```typescript
// 支持运行时调整参数
class ConfigurableDensitySystem {
  private config: DensityFieldConfig;
  private configWatcher: ConfigWatcher;
  
  constructor() {
    this.config = loadConfig('spatialGradient.json');
    this.configWatcher = watchConfig('spatialGradient.json', (newConfig) => {
      this.onConfigUpdated(newConfig);
    });
  }
  
  private onConfigUpdated(newConfig: Partial<DensityFieldConfig>): void {
    // 平滑过渡到新配置
    this.updateConfig(newConfig);
    this.invalidateCache(); // 清除缓存，重新计算
  }
}
```

## 6. 实施优先级

**高优先级（立即实施）：**
1. 添加密度场系统的单元测试
2. 实现噪音计算缓存
3. 使用 TypedArray 优化内存

**中优先级（下一阶段）：**
1. 模块重构，分离关注点
2. 实现 LOD 支持
3. 添加性能监控

**低优先级（长期优化）：**
1. Web Worker 并行计算
2. 渐进式世界生成
3. 配置热重载

## 7. 预期收益

1. **性能提升**：噪音计算减少 50-70%，内存使用减少 30%
2. **代码质量**：测试覆盖率从 0% 提升到 80%+
3. **可维护性**：模块职责清晰，便于扩展和调试
4. **用户体验**：世界生成更流畅，加载时间减少