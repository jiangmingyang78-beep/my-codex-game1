# 生存模式移动端卡顿采样

交付包描述的基线使用第 16、17 批累计源码的生产构建，运行于桌面 Headless Chrome 158 的 Pixel 7 移动视口，尺寸 412 × 839 CSS px，DPR 2.625，游戏 Canvas 384 × 224。这是来源包的桌面仿真记录，不代表当前合入版本的真机复测。安卓真机尚无样本。

## 20 秒路线

1. 关闭 DevTools 投屏和其它屏幕录制。用同一台手机、Chrome 版本、屏幕刷新率、浏览器视口和游戏缩放录制两版。
2. 用单独的测试源打开游戏，新建种子 42。以同一种子出生点为起点，按 D、S、A、W 各走 5 秒。脚本使用同样的 CDP 键盘输入。每次录制开始前重新从出生点创建世界。
3. 从项目根目录安装现有依赖并构建。通过 USB 调试把电脑的预览服务转发给手机，再把设备 Chrome 的调试端口转发到电脑。

```sh
pnpm install --frozen-lockfile
pnpm build
pnpm --dir src/frontend exec vite preview --host 127.0.0.1 --port 4185 --strictPort
```

在另一个终端执行以下命令。手机需先打开 Chrome 并在设备上授权 USB 调试。

```sh
adb devices
adb forward tcp:9222 localabstract:chrome_devtools_remote
adb reverse tcp:4185 tcp:4185
ANDROID_CDP_URL=http://127.0.0.1:9222 E2E_BASE_URL=http://127.0.0.1:4185 \
  node tools/profiling/capture-mobile-cadence.mjs ./cadence-android-before
```

将预览服务切到待比较版本，保持路线与设备条件相同，输出到另一个目录。省略 `ANDROID_CDP_URL` 会使用桌面 Chromium 的 Pixel 7 视口，`PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` 可指定 Chromium 路径。

## 文件

| 文件 | 内容 |
| --- | --- |
| `Survival-mobile-trace.json` | Chrome CDP 原始事件。可在 Chrome DevTools Performance 面板通过 Load profile 导入，在 `EW.mobile.start` 和 `EW.mobile.end` 之间查看 Frames。 |
| `Survival-mobile-timestamps.json` | 独立的浏览器 rAF 时间戳（毫秒）。相邻值相减即未经过 35 ms 逻辑截断的帧间隔。 |
| `Survival-mobile-summary.json` | 设备标签、屏幕信息、帧间隔分位和呈现分类。帧分类按页面进程、层树、帧源和帧序号去重。同一帧同时有完整呈现和分支 partial 记录时，计为完整呈现。浏览器缺少对应事件时输出 `frames: null`，用 Frames 轨道核查。 |

桌面仿真基线采到 1,200 个帧间隔，P95 为 16.7 ms，最大 16.8 ms。窗口内报告完整呈现 1,201 帧，部分呈现和丢弃各 0。结果记录的是这次桌面运行。

[Chrome DevTools Performance 参考](https://developer.chrome.com/docs/devtools/performance/reference/)
[Chrome Android 远程调试](https://developer.chrome.com/docs/devtools/remote-debugging/)
