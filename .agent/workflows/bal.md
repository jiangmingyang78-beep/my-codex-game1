---
description: 运行 pnpm bal 并仅汇报前 3 个数值/配置风险（只读不改代码）
---

1. 在项目根目录执行：
   ```bash
   pnpm bal
   ```
2. 结合终端告警摘要与 [docs/BALANCE_REPORT.md](file:///d:/Codex-Antigravity/docs/BALANCE_REPORT.md)，向开发者简明汇报最值得关注的 **前 3 个数值或配置风险**。
3. **严禁自动修改** `src/frontend/src/` 下任何代码或数据文件。
