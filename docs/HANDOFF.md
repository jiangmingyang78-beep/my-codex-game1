# 三境跨浏览器与自然长档补验收

## 1. 工具与改动文件

Codex，分支 `codex/emberwood-trimyth`，基线 `ec9aaa4`。此次改动文件均少于 240 行。

- 数据　`survivalCampProjects.json` 237、`survivalRecipes.json` 213。
- Survival　`survivalEntrySession.js` 163、`inputGameControls.js` 96、`rendererFrame.js` 127。
- 浏览器回归　`myth-motion.smoke.spec.ts` 70、`myth-progression.smoke.spec.ts` 163、`myth-survival-loop.smoke.spec.ts` 176、`omen-climate.smoke.spec.ts` 85、`omen-instruments.smoke.spec.ts` 63、`survival-light2d-showcase.smoke.spec.ts` 102。

## 2. 已验证

种子 52 的 Cozy Hearth 自然档走到第 17 天并成功重载。观象仪第 3 天三级，记录 8 条占辞且覆盖三传统。Hearth Caravan 第 12 天三级，共完成 8 次订单。三境圣所于第 6、12、16 天依次完成印、日、中子包，Parijata 第 6 天种植，重载仍为成熟树。测试命令、日志与路线见 [AI 交接](AI_HANDOFF.md)。

所有门禁、529 项单测、8 项模拟通过。Firefox 13 项、WebKit 13 项、Chrome 14 项定向生产冒烟通过。整包 gzip 2,007,335 B，最大 JS 315,223 B。

## 3. 待验证与风险

真机触控和物理 GPU、长会话内存、Standard 袭击下的收集节奏、Ridge Caravan 的自然升阶及其他神树跨季种植。

## 4. 接口约束

游戏内开关优先于系统 Reduced motion，沿用 `emberwood-survival-reduced-motion`。处于跟随系统的状态时，F9 和世界画面实时更新。和纸由风墙营火解锁，需要木材和水，狐婚仍会掉落。存档格式、VFX 接口和 F9 漫反射／法线关联保持原约定。

## 5. 下一步

在 Standard 新档中以 Ridge Caravan 为主线验收袭击与运营成本。用真机核对夜间可读性、减动效和触屏操作。
