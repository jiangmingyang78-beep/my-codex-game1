# 生存静态地表缓存对照

生存模式的新版缓存将一屏加边缘的静态地表与生物群系边缘预绘到一张 432 × 272 的 Canvas。镜头跨过一格、加载另一世界或资源移除时重绘。水面、岸线和矿脉裂纹按原顺序动态绘制。已有湿地叠色活跃时逐格绘制，以便在地表和边缘之间保留湿地色层。

## 复录

从项目根目录运行

```sh
pnpm install --frozen-lockfile
pnpm --dir src/frontend exec vite --host 127.0.0.1 --port 4191 --strictPort
```

在另一终端运行

```sh
node tools/profiling/compare-static-terrain.mjs ./terrain-cache-comparison
```

`PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` 可指定本地 Chromium。脚本拦截开发服务器上的生存帧启动请求，在真实渲染器上控制时间和镜头，不向生产包加入采样。开发页 `?terrainCache=0` 可关闭缓存对照。

## 来源包的参考测量

以下条件和统计来自交付包的原始测量，不代表合入后的本机复测。当前项目的复测记录见 `docs/AI_HANDOFF.md`；原始输出写入 `.cache/batch20-21-import/terrain-profile/`。

- 种子 42，晴天，384 × 224 游戏 Canvas。浏览器视口 1024 × 640，桌面 Headless Chromium 158.0.8127.0。
- 每种状态预热 25 次。缓存开关各三轮，每轮每个场景 120 帧，交换顺序减小预热影响。
- 静止段在出生点 (88, 264)。沿岸段从世界像素 (672, −304) 往东平移 89 px。采矿段在格 (-74, 45)，对一条真实铜矿完成两镐。
- 总绘图次数合计主画布 `drawImage` 与缓存重绘时离屏画布的 `drawImage`。在各场景每轮抽取 5 帧，用完整 RGBA 的散列比对缓存开关。
- `drawMs` 记录 `run.draw()` 的提交耗时。原始 rAF 间隔用于观察慢帧。测量对应本次桌面环境，提供的 `terrain-cache-samples.json` 可重算分位数与绘图次数。

| 场景 | 总 drawImage / 帧 | P95 绘制提交 | 超过 35 ms 的间隔 |
| --- | ---: | ---: | ---: |
| 静止 | 896.0 → 329.0 | 4.6 → 3.5 ms | 1 → 0 |
| 沿岸移动 | 1094.2 → 503.4 | 5.3 → 4.8 ms | 0 → 0 |
| 挖矿 | 1067.1 → 330.3 | 5.3 → 3.2 ms | 0 → 0 |

各段 rAF P95 均在 16.7–16.8 ms。表中三个场景经抽查得到相同的 RGBA 散列，挖矿均成功移除了矿脉。缓存默认启用，慢帧计数的差异留待更多设备检验。

[MDN 滚动瓦片地图](https://developer.mozilla.org/en-US/docs/Games/Techniques/Tilemaps/Square_tilemaps_implementation%3A_Scrolling_maps) · [Mozilla 示例与 MPL-2.0 许可](https://github.com/mozdevs/gamedev-js-tiles)
