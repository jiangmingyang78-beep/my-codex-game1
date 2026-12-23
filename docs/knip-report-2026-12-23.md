# Knip 清单 · 2026-12-23

检查 [main 的 4d86964](https://github.com/jiangmingyang78-beep/my-codex-game1/commit/4d869647ae88730ddfd21f76a28ca783dcecf0b6)，使用 Node 22.24.0、pnpm 10.26.1 和 Knip 6.49.0。
范围由 [knip.json](../knip.json) 定义，覆盖根工作区和前端。

| 批次 | 检查对象 | 报告项 | 处理 |
| --- | --- | ---: | --- |
| 1 | 未使用的类型导出 | 0 | 保留全部类型 |
| 2 | 未使用的值导出 | 0 | 保留全部导出 |
| 3 | 未使用的文件 | 0 | 保留全部文件 |

在仓库根目录复现，第二条命令使用静默模式，避免 pnpm 的脚本标题混入 JSON。

```sh
pnpm install --frozen-lockfile
pnpm --silent knip --reporter json
```

退出码为 0，完整输出为 `{"issues":[]}`。旧版本统计不适用于此提交。
现有入口和忽略规则未变。静态检查无法证明每个动态入口都能运行。
后续若出现候选项，再逐项核对注册表、字符串引用、动态加载和公共接口。
