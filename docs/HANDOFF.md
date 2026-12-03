# F9 材质与光照检视器交接

## 1. 工具与文件

Codex，从 `main` 的 `8359416` 建立隔离分支，提取工作区第 10 批检视器改动。

- `TextureShowcaseOverlay.ts`（222）、`ShowcaseAudit.ts`（48）、`ShowcaseEnvironment.ts`（39）。
- `survival-atlas-navigation.smoke.spec.ts`（88）、`AI_HANDOFF.md`（1175⚠）、`HANDOFF.md`（26）。 [详细交接](AI_HANDOFF.md)

## 2. 已验证

- 隔离版本通过 495 项单测、8 项模拟测试、生产构建及完整门禁。
- Chrome 通过 13 项检视器和 Light2D 回归，覆盖初始焦点、翻页、名称筛选、开关状态、贴图审计、WebGL 恢复和 Canvas 回退。

## 3. 待验证与风险

- 未实测实体触屏、屏幕阅读器或长时间运行的性能。

## 4. 接口与约束

- 筛选和翻页只改变当前类别的显示。审计仍遍历完整目录，并按检视器会话取消。
- 环境开关仍使用预览状态。Light2D、Canvas 回退和游戏存档继续使用原有接口。

## 5. 下一步

- 在真机复核检视器的键盘和辅助功能表现。
