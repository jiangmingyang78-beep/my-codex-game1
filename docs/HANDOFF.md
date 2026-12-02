# Codex 交接 · 门禁分支与首次 PR CI 验证

## 1. Tool & Changed Files

- Tool: Codex。基线 HEAD 2dee553；origin/main 54471af；当前 chore/add-ci-guards，继承本地领先的 16 个提交。
- 本轮仅提交既有门禁改造、忽略规则和交接文档，不更改游戏业务逻辑。
- 文件（行数）：.github/workflows/check.yml (89)、.gitignore (13)、AGENTS.md (66)。
- knip.json (37)、package.json (40)、scripts/check-hygiene.mjs (149)。
- scripts/hygiene-baseline.json (69)、scripts/validate-data.mjs (58)。
- docs/AI_HANDOFF.md (45)、docs/HANDOFF.md (38)。本次文件无 ≥240 行警告。

## 2. Verified Items

- 卫生脚本扫描路径先转 POSIX /；基线 32 个路径键无反斜杠，计行兼容 CRLF/LF。
- ci-pr.yml 已有 pull_request 触发，并调用新增两个门禁的 check.yml。
- fix 无源码变更；typecheck、check、depcruise、validate:data、check:hygiene、test、build 依次通过。
- 单测 378/378；依赖预算 0 错误、38/38 警告；knip 和 check:production 通过。
- git diff --check 通过；.cache/、output/、*.log 与本地源码导出被忽略；使用显式路径暂存。

## 3. Unverified & Known Risks

- 本机缺少 gh，按用户要求推送后暂停并提供创建 PR 链接，等待网页手动创建。
- GitHub Linux runner 尚未通过 PR 验证，不能把本地通过当作 CI 通过。
- PR 将包含原本领先远程的 16 个既有提交；main 本地/远程历史均未改写。
- 本轮未重跑浏览器冒烟或游戏体验验收；既有冬季视觉/音频风险参见架构审查与 MVP 清单。
- Knip 有既有 run-ldtk-test.mjs 冗余 entry 提示，不影响退出码。

## 4. Locked Interfaces & Constraints

- 不强推、不改写 main 历史、不合并 PR，不放宽任何门禁，不修改游戏业务逻辑。
- 卫生基线仅允许维持或收紧，正常 CI 不使用 --init-baseline / --update-baseline。
- VFX API、存档格式与既有内存所有权约定保持现状。
- CI 失败时只拉取日志和提出最小修复，等待用户确认后才能修复。

## 5. Next Turn Tasks

- 用户网页创建 PR 后跟踪 ci-pr.yml；失败先取精准日志并报告最小修复方案。
- CI 全通过后报告 PR、SHA 与每项结果，交由用户网页手动合入。
