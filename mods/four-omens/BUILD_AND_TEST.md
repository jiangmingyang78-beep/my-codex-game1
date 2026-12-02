# 天人感应·四象古仪 2.1.0

桌面端《星露谷物语》1.6.15+ 的 SMAPI 模组。地动仪、相风铜乌柱、圭表和简仪各有三阶。罗宾负责前两阶，法师塔的营造书负责三阶原址升级。

## 从源码构建

从 Emberwood 仓库进入 `mods/four-omens` 后执行以下命令。Windows 使用 PowerShell，目录名保留方括号。

1. 准备你已安装的桌面游戏和对应的 SMAPI。构建机需要 .NET 6 SDK，游戏目录中应同时有 Stardew Valley.dll 和 StardewModdingAPI.dll。用 dotnet --list-sdks 检查本机 SDK。
2. 要游玩完整的建造、对话、法师来信与声音内容，先安装 Content Patcher 2.9.0+。2.9.0 的实际最低要求是 SMAPI 4.4.0。C# 核心可独立载入并结算后台占验。建筑数据及其贴图由配套内容包提供。
3. 运行下面的校验和构建命令。仓库包含生成好的 PNG 和 WAV。需要重新生成 PNG 时，运行 `[CP] ChineseDivination/tools/generate_placeholder_sprites.py`。

```powershell
python -m pip install Pillow
python ".github/scripts/check_project.py"
dotnet build "[C#] ChineseDivination/ChineseDivination.csproj" -c Release -p:EnableModDeploy=false -p:EnableModZip=true
```

自定义安装路径的 Windows 示例，替换为含游戏 DLL 的实际目录：

```powershell
$gamePath = 'D:\SteamLibrary\steamapps\common\Stardew Valley'
dotnet build "[C#] ChineseDivination/ChineseDivination.csproj" -c Release "-p:GamePath=$gamePath" -p:EnableModDeploy=false -p:EnableModZip=true
Get-ChildItem -LiteralPath '[C#] ChineseDivination/bin' -Recurse -Filter '*.zip'
```

Linux 和 macOS 也可传入带引号的 -p:GamePath 参数。macOS 使用应用包内实际含 DLL 的目录。构建成功后，将 bin 下生成的发行 ZIP 解压到游戏的 Mods。确认玩家安装内容中含 ChineseDivination.dll、两份 manifest、两包各自的 i18n 和 assets，以及 CP 包的 content.json 和 data。主机与客机使用相同版本，更新时移除 Mods 中旧的同 ID 副本。通过 SMAPI 启动游戏。

## 初次开卷

在罗宾处建成任意一座古仪，然后在农场与仪器交互。平日晨占激活两个维度，节日全部激活。尚未建造的活跃维度按 1.0 倍在后台生效。一级与二级的潜藏象在卷上显示提示。开启 GMCM 的强行叩问后，三级可用双倍祭品唤醒潜藏象。

“今日观象”显示占辞、古籍出处、得位、个人倍率、可见共鸣和祭品价格。“观象录”显示各阶发现数和亲历次数。祭品与体力由主机在确认该次仪式时统一扣除。已封定的凶兆当日不可再问。界面及操作提示提供中文和英文，古籍引文和占验释义保留中文。

| 输入 | 操作 |
| --- | --- |
| 鼠标 | 点击标签、仪式按钮和页码两侧的翻页按钮。滚轮翻页，右上角 × 合卷。 |
| 键盘 | Tab 换标签，左右方向键或 PageUp、PageDown 翻页，上下方向键选择本页动作，Enter 确认，Esc 合卷。 |
| 手柄 | 肩键切换标签，方向键左右翻页、上下选动作，A 确认，B 合卷。 |

## 控制台验收

在进入存档并收到晨占后，把以下命令输入 SMAPI 控制台。使用测试存档，尤其是解锁图鉴命令，会写入当前玩家的记录。

| 命令 | 预期结果 |
| --- | --- |
| div_status | 输出主客机身份、日序、快照修订号 rev、节日、全部维度的状态与占辞 ID、等级、得位、倍率、世界改动标记、共鸣、定力和图鉴。此调试视图可显示未建古仪的后台占辞。 |
| div_reroll LeyLine | 主机强制重抽地脉，排除当前占辞并发布新修订。可换为 CloudQi、Celestial 或 Starlight。这个调试入口可唤醒潜藏象并跳过费用，普通付费路径请用建筑面板验收。 |
| div_festival | 主机强制重结算当日四象，四行均显示激活。再次执行仍遵守同日世界改动标记。 |
| div_unlock_almanac | 当前玩家的已录条目达到 32/32，已有亲历次数保留。四维全部解锁后，图鉴减耗为 30，已建古仪各获得 +0.15 倍。 |

当前数据有四个维度，每维八条，占辞分为一至三阶。

## 单人玩法核对

| 场景 | 操作与观察 |
| --- | --- |
| 常日与特别日期 | 在非特别日的新一天运行 div_status，首次晨占应为二活跃、二潜藏。默认春 24、夏 28、秋 27、冬 17、冬 25，以及绿雨日为四象同现日。有已完工古仪时出现一次节气提示。 |
| 建造与得位 | 在农场建造并升级同一座古仪。一级、二级在罗宾处建造，三级从法师塔升级。在建筑外缘三格内分别测试岩石、开阔地、无树遮阳、水体。搬动后重新开卷。浑天仪得位且激活时，入夜可在附近水面看见星尘。 |
| 起卦与祭品 | 默认一阶 30 体力加 1 石英，每三天一次；二阶 40 加 1 太阳精华，每天一次；三阶 50 加 1 翡翠，每天两次。先用基础起卦，再用火石英或海蓝宝石加献。比较背包、当前 ID 和剩余次数。水木、火系偏向改变权重，单次结果仍可为凶。 |
| 顺天承命 | 在已建且活跃的古仪上找到当日尚未重随的凶兆。承命一次后定力加一，关闭重开仍为封定。累计三点后在另一项可用占验上定吉，核对三点定力已扣、祭品体力不变、占辞为吉。 |
| 观象录 | 连续开合同一卦，亲历数应保持不变。查看五条不同占辞后核对体力减耗五点。重新读取存档后核对发现数和定力。 |
| 世界改动 | 准备未浇的耕地、未熟作物、筒仓空位或可挖空地。记下相关维度状态。出现改动后在同日重复重随并检查该维度标记，宝穴及补草不应因重放同一效果再次增加。双象共鸣有各自独立的日内记录。 |
| 对话与来信 | 节气或三级稀有占辞出现后与法师、莱纳斯、德米特里厄斯或威利对话。首次集齐四座已完工古仪后过夜，检查法师来信；再次开卷不应重寄。 |
| 声音与弱依赖 | 逐一试听地动仪、其他古仪和四象同现；在游戏音效滑块调节音量。仅装核心与 CP 时应有古卷和建筑。GMCM、Cloudy Skies 和 Almanac 可分别加入验证。 |

## 两名玩家的联机验收

1. 主机和客机各运行 div_status，比较日序、rev、四条占辞 ID 与共鸣。角色、定力和图鉴属于个人，可不同。因个人图鉴加成，显示倍率也可不同。
2. 两人带足祭品站在同一座已完工的活跃古仪旁，同时从同一版古卷发起付费起卦。只有首先成功的一次扣费和占用次数。另一方收到过期提示或见到最新读数。重新开卷比较两端占辞、修订号和 Buff。
3. 由客机触发一次起卦以及一次符合条件的承命。核对扣费、定力均落在正确玩家身上，两个屏幕看到相同的封卦状态。主机和客机都检查宝穴数及筒仓变化。
4. 客机退出期间主机执行 div_festival 或 div_reroll，然后让客机在当天重新加入。无需再次抽卦，两端应恢复到相同的最终修订。客机重开古卷及图鉴，复核个人 Buff 与当日已记录卦数。
5. 测跨日时保留至少一座古仪，睡到次日，检查次数、冷却和日内改动标记随新晨占更新。普通日的初始激活数应回到二。分屏测试可在 SMAPI 命令末尾附加 screen=1 指向第二屏。

主机通过 SMAPI 的发件玩家 ID 识别请求，逐项复核日期、修订、距离、祭品和体力。重复的请求 ID 复用回执。一次性世界效果先记账再执行；若第三方模组在过程中抛错，已记账效果不会自动重试，日志会给出效果 ID、日序及异常。

## 可选内容包联调

在 SMAPI 执行 patch summary 查看 CP 补丁状态。有当天快照且建成对应古仪时，Almanac 的本地注记可显示当天可见占辞。Cloudy Skies 的古仪秋霭仅在天气条件符合时出现。测试日内变化时，等待游戏时钟前进一步或切换地点后再打开历书。CP 令牌的刷新跟随补丁的 Update 设置。

扩展包可查询 ChineseDivination.FourOmens/ActiveDomains、ActiveOmens、ActiveSynergies、IsFourOmenFestival，以及带维度参数的 FacilityLevel。游戏 GSQ 为 ChineseDivination.FourOmens_OMEN_ACTIVE、ChineseDivination.FourOmens_FESTIVAL_ALL_FOUR 和 ChineseDivination.FourOmens_FACILITY_LEVEL。最后一项使用维度及最低等级两个参数。

## GitHub 与构建结果

仓库根目录的 [Four Omens 工作流](../../.github/workflows/four-omens.yml) 在模组或工作流变更时运行素材与配置校验，并提供清单制品。确认 Four Omens 发行仓库后，可将仓库变量 `FOUR_OMENS_UPDATE_REPOSITORY` 设为 `owner/repo`，让工作流为制品里的两份清单添加 GitHub 更新地址。也可在本地为发行构建设置更新地址。

```text
python .github/scripts/check_project.py --stamp-repository owner/repo
```

用你实际的仓库替换 owner/repo。两包共用版本号。需要实际编译时，使用带 `self-hosted` 与 `stardew` 标签的 GitHub Actions runner 2.327.1 或更新版本，并安装游戏、SMAPI 和 Bash。设置仓库变量 `STARDEW_GAME_PATH`，在默认分支手动运行 Four Omens 工作流并勾选 `compile`。成功后可下载 `FourOmens-release` 制品。

本仓库的导入范围与验证结果见 [AI 交接记录](../../docs/AI_HANDOFF.md)。

参考文档：[SMAPI 构建包](https://github.com/Pathoschild/SMAPI/blob/develop/docs/technical/mod-package.md) · [Content Patcher](https://github.com/Pathoschild/StardewMods/blob/develop/ContentPatcher/docs/README.md) · [CP 版本依赖](https://github.com/Pathoschild/StardewMods/blob/develop/ContentPatcher/docs/release-notes.md) · [SMAPI 多人 API](https://stardewvalleywiki.com/Modding:Modder_Guide/APIs/Multiplayer) · [Cloudy Skies](https://github.com/KhloeLeclair/StardewMods/blob/main/CloudySkies/author-guide.md) · [Almanac](https://github.com/KhloeLeclair/StardewMods/blob/main/Almanac/author-guide.md)。
