# 门禁改造安全推送与首次 PR CI 验证

- 任务：跨平台预检现有 validate:data / check:hygiene 改造，从当前 HEAD 切分支推送并首次通过 PR 验证 ci-pr.yml；禁止强推、改写 main 或自动合并。
- 基线提交：本地 main 为 `2dee553b694b3c1282e63ee6ace77b80493be2fc`；fetch 后 origin/main 为 `54471af145866b1cf4338a42301c7bd5de9c6fd1`，本地领先 16 个既有提交。
- 开始时未提交变更：check.yml、AGENTS.md、knip.json、package.json；新增 scripts/check-hygiene.mjs、scripts/hygiene-baseline.json、scripts/validate-data.mjs。另有本地导出文件与 output/，不纳入提交。
- 复现：在根目录按下列命令运行；推送 chore/add-ci-guards 后在 GitHub 创建 base=main 的 PR。
- 验收：卫生路径跨平台一致、pull_request 触发有效、临时文件未暂存、本地门禁通过；PR 的 ci-pr.yml 必须最终通过。当前最后一项等待手动创建 PR。

## 改动与范围

- 保留已有门禁实现：validate:data 经 Vite SSR 加载现有 Schema 验证器及生存覆盖校验，再解析辅助 JSON；check:hygiene 对文件行数、类型逃生口与空 catch 实施不可增长基线。
- check.yml 在 Typecheck / Biome 后增加两个门禁，ci-pr.yml 已有 pull_request，并调用 check.yml；未放宽门禁或调整游戏业务逻辑。
- knip.json 纳入 scripts/**/*.mjs；AGENTS.md 记录新增命令及提交检查要求。
- .gitignore 增加 /output/、*.log、/Emberwood-game-source-*.zip、/Emberwood-AI-Source.md；原 .cache/ 规则保留。
- 分支继承本地 16 个未推送的历史提交，因此 PR 相对 origin/main 的总差异包含既有游戏和架构改造，不能描述成只有本次门禁文件。

## 最小相关差异 / 源码

```diff
+    "validate:data": "node scripts/validate-data.mjs",
+    "check:hygiene": "node scripts/check-hygiene.mjs",
+      - name: Validate static data
+        run: pnpm validate:data
+      - name: Check code hygiene
+        run: pnpm check:hygiene
```

卫生扫描在匹配排除规则及查询基线之前统一使用 POSIX 路径：

```js
const rel = relative(root, file).replaceAll("\\", "/");
```

基线的 oversizedFiles 与 defensiveHotspots 共 32 个键均无反斜杠。计行使用 `/\r?\n/`，兼容 Windows CRLF 和 Linux LF；本轮无需修改卫生脚本或重建基线。

## 测试与结果

- pnpm.cmd fix：通过，无源码格式变更。
- 依次通过 pnpm.cmd typecheck、check、depcruise、validate:data、check:hygiene、test、build。
- check:hygiene：扫描 427 个文件，22 个既有超长文件，0 个类型逃生口，14 个既有空 catch；基线未放宽。
- 单测：378/378；depcruise:budget origin/main：0 错误、38/38 警告；knip：通过，仅既有 run-ldtk-test.mjs 冗余 entry 提示。
- check:production 与 git diff --check：通过。git check-ignore 确认缓存、输出截图、日志及源码导出被忽略；提交采用明确路径白名单。
- gh auth status：无法执行，本机 PATH 中无 gh。按用户要求，推送后提供创建 PR 链接并暂停，等待用户网页创建。
- 尚待验证：GitHub ubuntu-latest 的 ci-pr.yml 各步骤（含依赖安装/缓存、Vite SSR、Playwright Chromium 与无头冒烟）。本轮未新增渲染改动，未重跑本地浏览器冒烟。
- 如果 CI 失败：先读取失败日志，区分路径、缓存、SSR 或 Playwright 环境根因，提出最小修复并等用户确认；不自行放宽规则或改游戏业务逻辑。
