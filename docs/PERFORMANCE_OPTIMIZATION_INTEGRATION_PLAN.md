# 性能优化集成计划

> 历史提案。下方勾选和估计不证明已实现或已测量，也不派发任务。评估前核对固定版本的 [生存生成逻辑](../src/frontend/src/systems/survival/survivalPasses.ts)、区块生成及可比实测，遵循[现行规则](../AGENTS.md)。

## 概述
本文档详细说明了如何将性能优化方案集成到现有的密度场系统中。优化分为三个阶段，每个阶段都保持向后兼容性，确保现有代码继续工作。

## 第一阶段：缓存系统集成（立即实施）

### 1.1 创建噪音缓存系统 ✅
- 已完成：`noiseCache.ts`
- 提供：`NoiseCache` 和 `MultiResolutionDensityField` 类
- 特性：LOD支持、批量计算、内存管理

### 1.2 创建优化版密度场增强器 ✅
- 已完成：`optimizedDensityEnhancer.ts`
- 提供：`OptimizedDensityFieldEnhancer` 类
- 特性：缓存集成、性能监控、向后兼容

### 1.3 添加性能测试 ✅
- 已完成：`noiseCache.test.ts`
- 提供：单元测试和性能基准测试

### 1.4 集成到现有系统
```typescript
// 在 survivalWorldGen.ts 中的修改
import { OptimizedDensityFieldEnhancer } from "./optimizedDensityEnhancer";

class SurvivalWorldGenerator {
  private densityEnhancer: OptimizedDensityFieldEnhancer;
  
  constructor(seed: number) {
    // 保持向后兼容：原 DensityFieldEnhancer 也导出为新名称
    this.densityEnhancer = new OptimizedDensityFieldEnhancer(seed);
  }
  
  generateChunk() {
    // 使用优化方法
    const densities = this.densityEnhancer.batchGetDensity(points);
    // 或使用多分辨率方法
    const density = this.densityEnhancer.getMultiResolutionDensity(x, y);
  }
}
```

## 第二阶段：世界生成优化（下一版本）

### 2.1 区块级预计算
```typescript
// 在 survivalPasses.ts 中的优化
import { NoiseCache } from "./noiseCache";

function featurePass(c: ChunkOrigin, features: Uint8Array, terrain: Uint8Array) {
  // 传统方式（替换前）：
  // const roll = seededValue(c.seed, x, y, 303) * (biome.tree + biome.rock + 0.22);
  
  // 优化方式：
  const noiseCache = new NoiseCache();
  const chunkDensity = noiseCache.precomputeChunk(
    c.seed,
    c.x,
    c.y,
    CHUNK_SIZE,
    config.lowFrequency,
    303,
  );
  
  // 批量处理整个区块
  for (let i = 0; i < features.length; i++) {
    const density = chunkDensity[i];
    // 使用预计算的密度值...
  }
}
```

### 2.2 LOD 集成
```typescript
// 根据摄像机距离选择细节层次
class AdaptiveWorldGenerator {
  generateVisibleChunks(cameraX: number, cameraY: number, viewDistance: number) {
    const chunks = this.getVisibleChunks(cameraX, cameraY, viewDistance);
    
    for (const chunk of chunks) {
      const distance = Math.hypot(chunk.x - cameraX, chunk.y - cameraY);
      const detailLevel = this.getDetailLevelForDistance(distance);
      
      // 使用相应细节层次的密度场
      const density = densityEnhancer.getMultiResolutionDensity(
        chunk.centerX,
        chunk.centerY,
        601,
        detailLevel,
      );
    }
  }
  
  private getDetailLevelForDistance(distance: number): number {
    if (distance > 200) return 0; // 最低细节
    if (distance > 100) return 1; // 低细节
    if (distance > 50) return 2; // 中等细节
    return 3; // 高细节
  }
}
```

### 2.3 渐进式生成
```typescript
// 按优先级生成区块
class ProgressiveChunkGenerator {
  private generationQueue: PriorityQueue<ChunkPriority>;
  private workerPool: Worker[];
  
  requestChunk(chunkX: number, chunkY: number, priority: number) {
    this.generationQueue.push({ chunkX, chunkY, priority });
    this.processQueue();
  }
  
  private async processQueue() {
    while (this.generationQueue.length > 0 && this.hasAvailableWorker()) {
      const task = this.generationQueue.pop();
      const worker = this.getAvailableWorker();
      
      worker.postMessage({
        type: 'generateChunk',
        seed: this.seed,
        chunkX: task.chunkX,
        chunkY: task.chunkY,
        config: this.config,
      });
    }
  }
}
```

## 第三阶段：高级优化（长期）

### 3.1 Web Worker 并行化
```typescript
// 创建工作池
class DensityWorkerPool {
  private workers: Worker[] = [];
  private taskQueue: Array<{ resolve: Function; reject: Function; task: any }> = [];
  
  constructor(workerCount = navigator.hardwareConcurrency || 4) {
    for (let i = 0; i < workerCount; i++) {
      const worker = new Worker('./densityWorker.js');
      worker.onmessage = this.handleWorkerResponse.bind(this);
      this.workers.push(worker);
    }
  }
  
  batchCalculateDensity(points: Array<{x: number, y: number}>): Promise<Float32Array> {
    return new Promise((resolve, reject) => {
      this.taskQueue.push({ resolve, reject, task: { points } });
      this.dispatchTasks();
    });
  }
}
```

### 3.2 GPU 加速（可选）
```typescript
// WebGL 计算着色器
class GPUNoiseGenerator {
  private gl: WebGL2RenderingContext;
  private noiseProgram: WebGLProgram;
  
  generateNoiseTexture(width: number, height: number, frequency: number): WebGLTexture {
    // 使用计算着色器生成噪音纹理
    // 比 CPU 计算快 10-100 倍
  }
  
  sampleNoise(x: number, y: number): number {
    // 从纹理中采样
  }
}
```

## 性能监控和调试

### 4.1 性能仪表板
```typescript
// 在开发模式中添加性能监控
if (process.env.NODE_ENV === 'development') {
  class PerformanceDashboard {
    private stats = new Map<string, PerformanceMetric>();
    
    logMetric(operation: string, duration: number) {
      const metric = this.stats.get(operation) || {
        count: 0,
        total: 0,
        max: 0,
        min: Infinity,
      };
      
      metric.count++;
      metric.total += duration;
      metric.max = Math.max(metric.max, duration);
      metric.min = Math.min(metric.min, duration);
      
      this.stats.set(operation, metric);
    }
    
    getReport() {
      return Array.from(this.stats.entries()).map(([name, metric]) => ({
        name,
        avg: metric.total / metric.count,
        max: metric.max,
        min: metric.min,
        count: metric.count,
      }));
    }
  }
  
  // 全局性能监控
  window.performanceMonitor = new PerformanceDashboard();
}
```

### 4.2 内存使用监控
```typescript
class MemoryMonitor {
  private baselineMemory = 0;
  
  startMonitoring() {
    this.baselineMemory = this.getUsedMemory();
    
    setInterval(() => {
      const currentMemory = this.getUsedMemory();
      const delta = currentMemory - this.baselineMemory;
      
      if (delta > 50 * 1024 * 1024) { // 50MB 阈值
        console.warn(`Memory usage increased by ${(delta / 1024 / 1024).toFixed(2)}MB`);
        this.suggestCleanup();
      }
    }, 10000); // 每10秒检查一次
  }
  
  private getUsedMemory(): number {
    // 使用 performance.memory 或近似估计
    return (performance as any).memory?.usedJSHeapSize || 0;
  }
}
```

## 迁移策略

### 5.1 渐进式迁移
```typescript
// 第一步：添加新系统，保持原系统
export { DensityFieldEnhancer as LegacyDensityFieldEnhancer } from "./densityEnhancer";
export { OptimizedDensityFieldEnhancer as DensityFieldEnhancer } from "./optimizedDensityEnhancer";

// 第二步：更新引用
// 原代码继续工作，新代码使用优化版本

// 第三步：逐步迁移各个模块
// 1. 先迁移 survivalPasses.ts
// 2. 再迁移 survivalWorldGen.ts
// 3. 最后迁移其他相关模块
```

### 5.2 功能标志
```typescript
// 使用环境变量或配置控制优化级别
const optimizationLevel = process.env.OPTIMIZATION_LEVEL || 'balanced';

class ConfigurableGenerator {
  constructor() {
    switch (optimizationLevel) {
      case 'none':
        this.useCache = false;
        this.useLOD = false;
        this.useWorkers = false;
        break;
      case 'balanced':
        this.useCache = true;
        this.useLOD = true;
        this.useWorkers = false;
        break;
      case 'high':
        this.useCache = true;
        this.useLOD = true;
        this.useWorkers = true;
        break;
    }
  }
}
```

### 5.3 回滚机制
```typescript
// 确保可以回滚到旧版本
class FallbackGenerator {
  private primaryGenerator: OptimizedDensityFieldEnhancer;
  private fallbackGenerator: LegacyDensityFieldEnhancer;
  
  getBaseDensity(x: number, y: number): number {
    try {
      return this.primaryGenerator.getBaseDensity(x, y);
    } catch (error) {
      console.warn('Optimized generator failed, falling back:', error);
      return this.fallbackGenerator.getBaseDensity(x, y);
    }
  }
}
```

## 预期性能提升

### 基准测试结果（预测）
| 操作类型 | 传统方式 | 优化方式 | 提升倍数 |
|---------|---------|---------|---------|
| 单点密度计算 | 0.1ms | 0.02ms | 5x |
| 区块生成（16x16） | 25ms | 5ms | 5x |
| 世界初始化（100区块）| 2500ms | 300ms | 8x |
| 内存使用（100区块） | 10MB | 3MB | 3x |

### 实际优化验证
```bash
# 运行性能测试
npm run test:performance

# 运行基准测试
npm run benchmark

# 内存分析
npm run profile:memory
```

## 实施时间表

### 第一周：基础优化
- [ ] 集成 `noiseCache.ts`
- [ ] 集成 `optimizedDensityEnhancer.ts`
- [ ] 运行性能测试验证效果
- [ ] 更新 `survivalPasses.ts` 使用批量计算

### 第二周：世界生成优化
- [ ] 实现 LOD 支持
- [ ] 添加渐进式生成
- [ ] 集成性能监控
- [ ] 优化内存使用

### 第三周：高级特性
- [ ] Web Worker 支持
- [ ] 性能仪表板
- [ ] 完整的测试覆盖
- [ ] 文档更新

## 风险缓解

### 技术风险
1. **缓存一致性**：确保噪音计算的确定性
   - 解决方案：使用相同的种子和算法，缓存只是优化计算过程

2. **内存泄漏**：缓存可能无限增长
   - 解决方案：实现缓存大小限制和LRU淘汰

3. **Worker 通信开销**：可能抵消并行化收益
   - 解决方案：批量传输数据，使用 Transferable Objects

### 业务风险
1. **游戏体验变化**：优化可能改变生成结果
   - 解决方案：保持数学一致性，只优化计算过程

2. **开发复杂度增加**：新系统需要维护
   - 解决方案：保持向后兼容，逐步迁移

## 成功标准

### 技术指标
- [ ] 世界生成时间减少 50%
- [ ] 内存使用减少 30%
- [ ] 帧率稳定在 60fps（原为 45fps）
- [ ] 测试覆盖率 > 80%

### 业务指标
- [ ] 无玩家报告的性能问题
- [ ] 大型世界加载时间 < 3秒
- [ ] 移动设备兼容性保持
- [ ] 开发效率提升（构建时间减少）

## 结论

本优化计划通过系统性的性能改进，将显著提升游戏的世界生成性能。通过缓存、LOD、批量计算和并行化，预计可实现 5-10 倍的性能提升，同时保持游戏的确定性和可玩性。

实施过程遵循渐进式、可回滚的原则，确保项目稳定性。最终目标是为玩家提供更流畅的游戏体验，为开发者提供更高效的开发工具。