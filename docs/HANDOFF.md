# Four Omens 2.1.0 导入交接

## 1. 工具与文件

Codex。基线 `d12a995`，导入 `FourOmens-2.1.0-CompleteSource.zip` 至 `mods/four-omens`。括号内为行数，⚠ 表示达到 240 行。

- 仓库根目录：`README.md` (97)、`.github/workflows/four-omens.yml` (99)、`docs/AI_HANDOFF.md` (598⚠)、`docs/HANDOFF.md` (35)。
- 模组根目录：`.gitignore` (5)、`BUILD_AND_TEST.md` (95)、`.github/scripts/check_project.py` (136)。
- `[C#] ChineseDivination`：`ChineseDivination.csproj` (15)、`manifest.json` (17)、`ModConfig.cs` (83)、`ModEntry.cs` (87)。
- C# `assets` 与 `i18n`：`omens.json` (258⚠)、`synergies.json` (108)、`default.json` (99)、`en.json` (99)。
- C# `Integrations`：`ConfigMenu.cs` (45)、`ContentTokens.cs` (65)、`GameQueries.cs` (32)、`IContentPatcherAPI.cs` (9)、`IGenericModConfigMenuApi.cs` (20)。
- C# `Models`：`ActiveDomainState.cs` (49)、`AlmanacRecord.cs` (61)、`OmenDefinition.cs` (43)、`SyncPackets.cs` (70)、`SynergyDefinition.cs` (24)。
- C# `Services`：`AmbientRenderer.cs` (84)、`DataRepository.cs` (81)、`EffectEngine.cs` (122)、`FacilityService.cs` (125)、`FengshuiEvaluator.cs` (97)、`MultiplayerSyncService.cs` (182)、`OmenScheduler.cs` (173)、`OmenSession.cs` (200)、`RitualLedger.cs` (33)、`SynergyGameplay.cs` (70)、`SynergyService.cs` (32)、`VillageEvents.cs` (79)、`WorldEffectsRunner.cs` (81)。
- C# `UI`：`DivinationScrollMenu.cs` (256⚠)、`ScrollContent.cs` (116)、`ScrollPresenter.cs` (36)。
- `[CP] ChineseDivination`：`content.json` (141)、`manifest.json` (20)、`i18n/default.json` (61)、`i18n/en.json` (61)、`tools/generate_placeholder_sprites.py` (76)。
- CP `data`：`Armillary.json` (103)、`Seismoscope.json` (103)、`Sundial.json` (103)、`WindCrow.json` (103)、`festival-notice.json` (39)、`notices-Celestial.json` (292⚠)、`notices-CloudQi.json` (292⚠)、`notices-LeyLine.json` (292⚠)、`notices-Starlight.json` (292⚠)、`village.json` (74)、`weather.json` (77)。
- CP 二进制素材：四种古仪各三张 PNG、`OmenIcon.png`、`BronzeBead.wav`、`DiviningChime.wav`、`FourInAccord.wav`。

## 2. 已验证

Emberwood 的类型、Biome、依赖、数据、卫生、单测 437/437、生产双入口与 Knip 均通过。

Four Omens 的 20 份 JSON、59 条补丁与 28 个 C# 文件的语法通过验证。重生成的 13 张 PNG 与原图像素一致。模组数据层验证了 32 条占验、6 条共鸣。工作流 YAML 与清单打包在本地通过。

## 3. 未验证与风险

NuGet 还原成功，ModBuildConfig 找不到游戏安装。完整 DLL、发行 ZIP、游戏内单人与联机验收，以及远端 GitHub Actions 仍待验证。

## 4. 接口与约束

Four Omens 保留核心与内容包 ID、2.1.0 版本和修订协议。内容包使用 Content Patcher 2.9.0+ 和 SMAPI 4.4.0+。需要添加更新地址时显式设置 `FOUR_OMENS_UPDATE_REPOSITORY`。Emberwood 延续 Phaser 3.90.0、现有 VFX 接口与存档约定。

## 5. 下一步

在有游戏和 SMAPI 的机器上构建发行 ZIP，再按[模组验收说明](../mods/four-omens/BUILD_AND_TEST.md)测试建造与双客户端。导入依据、复现方法与验证细节见 [AI_HANDOFF.md](AI_HANDOFF.md)。
