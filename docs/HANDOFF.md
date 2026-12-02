# Four Omens 工作流 Node.js 24 迁移交接

**1. 工具与文件**　Codex，基线 `7e0d28c`。`.github/workflows/four-omens.yml`（99 行）、`mods/four-omens/BUILD_AND_TEST.md`（95 行）、`docs/AI_HANDOFF.md`（615 行⚠）、`docs/HANDOFF.md`（11 行）。

**2. 已验证**　两个作业的 GitHub Action 均声明 Node.js 24。本地工作流 YAML、20 份 JSON 和 59 条补丁校验通过，基线门禁通过，单测 437/437。

**3. 待验证**　推送后确认自动校验通过、清单制品已上传且弃用警告消失。DLL 构建需要安装游戏和 SMAPI 的自托管 runner。

**4. 接口与约束**　手动构建使用 Actions Runner 2.327.1 或更新版本，制品沿用 `FourOmens-release` 和 `FourOmens-manifests`。

**5. 下一步**　在具备游戏安装的 runner 上验收手动发布构建。复现与验证记录见 [AI_HANDOFF.md](AI_HANDOFF.md)。
