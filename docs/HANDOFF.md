# Survival 与头像 WebP 本地交接

## 1. Tool & Changed Files
Codex，基线 41facbb。Survival、头像和交接文档分开提交。
- src/frontend/src/survival/campPackUi.js（168 行）
- src/frontend/src/survival/iceFishingActivity.js（235 行）
- src/frontend/src/survival/inputWorldDialogs.js（118 行）
- src/frontend/src/survival/nightVisitors.js（160 行）
- src/frontend/src/survival/survivalEntryModeChange.js（172 行）
- src/frontend/src/survival/survivalStatusHud.js（82 行）
- tests/e2e/optimization-quickbar.smoke.spec.ts（149 行）
- tests/e2e/survival-sleep-and-hearth.smoke.spec.ts（95 行）
- tests/e2e/survival-context-prompts.smoke.spec.ts（37 行）
- tests/e2e/survival-world-save-failure.smoke.spec.ts（80 行）
- tests/e2e/title-lossless-portraits.smoke.spec.ts（23 行）
- src/frontend/src/game/ui/HeroPortrait.tsx（40 行）
- tools/process-hero-portraits.mjs（62 行）
- public/assets/portraits：alvin_scribe、corvus_hunt、gale_smith、lin_tinder、suheng_herb 的 5 份 PNG 替换为 5 份无损 WebP。
- docs/AI_HANDOFF.md（152 行）及本文件。

## 2. Verified Items
组合工作树完整门禁通过，402/402 单测，常规 2/2、移动端 1/1、生产专项 39/39。gzip 总计 1,899,515 B，最大 JS 315,223 B。

## 3. Unverified & Known Risks
移动端仅用 Chrome 模拟。真机、Firefox/WebKit 和长时间游玩尚待验证。

## 4. Locked Interfaces & Constraints
切换世界前确认存档成功；保持 v8 存档格式、角色 ID、肖像尺寸与 VFX 接口。

## 5. Next Turn Tasks
后续发布以这三个本地提交为范围；四份 context 文件继续仅供本地使用。
