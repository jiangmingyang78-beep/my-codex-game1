# Codex 交接 · Batch 5E / 第 5 部分完成

## 1. 工具与改动
基线 19a5270，所有拆分未提交；既有 CI 和后续出现的源码 ZIP 保留。
- 5A：minimapAndHud.js 635 → 103；inputBindings.js 644 → 99。
- 5B：ecologyAndWildlife.js 705 → 82。
- 5C：farmingAndActions.js 1301 → 191。
- 5D：renderer.js 1672 → 160。
- 5E：main.js 2423 → 54；本批新模块如下：
- `main.js`：2423 → 54 行
- `survivalEntryActivities.js`：136 行
- `survivalEntryCombat.js`：100 行
- `survivalEntryData.js`：15 行
- `survivalEntryEcology.js`：77 行
- `survivalEntryElements.js`：103 行
- `survivalEntryEnvironment.js`：114 行
- `survivalEntryFarming.js`：156 行
- `survivalEntryFarmTick.js`：94 行
- `survivalEntryFeedback.js`：121 行
- `survivalEntryFrame.js`：52 行
- `survivalEntryHud.js`：86 行
- `survivalEntryImports.js`：208 行
- `survivalEntryLaunch.js`：127 行
- `survivalEntryModeChange.js`：171 行
- `survivalEntryModes.js`：152 行
- `survivalEntryMovement.js`：105 行
- `survivalEntryPlayer.js`：209 行
- `survivalEntryProjects.js`：77 行
- `survivalEntryRenderer.js`：134 行
- `survivalEntrySaveGear.js`：104 行
- `survivalEntrySession.js`：121 行
- `survivalEntryState.js`：130 行
- `survivalEntryTick.js`：178 行
- `survivalEntryWorld.js`：140 行
- `survivalBatch5e.test.js`：99 行

## 2. 已验证
四项 Windows 门禁通过；单测 331/331。node -e 核对 117 个 JS（112 个 Survival 源码和 5 个测试），最长 236 行。静态核对对外导出、无内部循环。
最终生产构建 Chrome 端到端 51/51 通过；另用隔离 Chrome 验证 Survival 种子 52、地标增删、背包、暂停/继续、保存按钮，未捕获未处理页面异常。

## 3. 待验与风险
未逐像素对比画面或进行长局实测；触屏建筑分支原有未绑定 solidTerrain，未纳入本次行为不变拆分。

## 4. 接口与约束
门面原有导出及返回键保留；main.js 仍无导出，启动调参和系统装配顺序保留。Phaser、VFX 和存档契约不变。

## 5. 下一步
另开改动处理触屏建筑分支并增加实机覆盖，除非用户明确授权否则不提交。
