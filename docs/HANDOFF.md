# Codex 交接 · Survival 补给与保暖

## 1. 工具与改动
- 提交基线 `b0f595f`；按用户要求将已验证的 Survival、Eternal、纹理、测试和交接文档一并提交，未推送；独立 CI 文件及导出 Markdown/ZIP 不纳入。历史在 AI_HANDOFF。
- `src/frontend/src/survival/farmCareAndFood.js`（190 行）：抗寒保留较长时长、拒绝无收益/缺货、报告真实恢复量。
- `src/frontend/src/survival/campPackUi.js`（160 行）：背包共用消费判定、显示拒绝原因和英文可访问名称。
- 新增 `src/frontend/src/survival/provisionEffects.js`（32 行）：独立的补给收益检查。
- 新增 `tests/survivalProvisions.test.js`（224 行）：15 项消费 API 回归。
- 新增 `tests/e2e/survival-provisions.smoke.spec.ts`（105 行）：5 项正式入口、右键/按钮/键盘与读档回归。
- `docs/AI_HANDOFF.md`（1248 行，⚠ ≥240）、`docs/ARCHITECTURE_REVIEW.md`（95 行）、`docs/MVP_CHECKLIST.md`（146 行）、本文件（31 行）。

## 2. 已验证
- 顺序执行 `pnpm typecheck`、`pnpm fix`、`pnpm build`；只读 `pnpm check` 与 `git diff --check` 通过。Biome 475 文件。
- 新增单测修复前 4/15、修复后 15/15；全量单测 364/364，退出 0。
- 新增 Chrome 原生产包 0/5、新包 5/5；另复测 8 项家畜、时段、床、农田和营火用例，合计 13/13，退出 0。
- 核对长抗寒保留、1 HP 实际治疗、饱食上限、无收益不扣物品、缺货不保存及成功后读档；独立审查未发现实际缺陷。

## 3. 未验证与风险
- 未跑物理手机、Firefox/Safari、本版全套浏览器用例或自然长局。
- Cozy 的低温、发抖与最低饱食恢复由单测覆盖，本轮未另作自然场景实玩。
- 本轮 `4190` 预览通过 stdin 正常关闭、退出 0；旧 `4180` 服务的清理仍待原确认，不操作未知归属 PID。

## 4. 锁定接口与约束
- `provisionProblem(provision, survival, player)` 返回空字符串表示可获得收益，否则返回英文拒绝原因；不修改传入状态。
- 背包和真实消费必须共用上述判断；Cozy 预检调用原 useHotProvision 的副本，不复制恢复阈值。
- 抗寒取 `max(旧截止时间, 当前时间 + 配置时长)`；拒绝前不得扣物品、产生收益粒子或保存；成功提示来自实际变化。
- 既有工厂返回键、Eternal 输入约定、WeakMap、JSON 数值、自动选食顺序、存档版本、Phaser 3.90.0 与 VFX 接口保持。

## 5. 下一轮任务
- 在物理设备或 Firefox/Safari 复核补给、背包和 Eternal 键盘/触屏操作。
- 从 Survival 正式入口核对野生动物喂食、产物掉落、拾取及保存/重载。
