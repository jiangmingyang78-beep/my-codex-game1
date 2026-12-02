# Four Omens 工作流的 Node.js 24 迁移

**任务与基线**　修复 Four Omens 工作流的 Node.js 20 弃用警告，基线 `7e0d28c`。开始时工作区已有未提交的生存探索代码、测试和交接记录。本次提交包含 Four Omens 工作流和对应文档。

**复现与验收**　旧版 [Four Omens 运行](https://github.com/jiangmingyang78-beep/my-codex-game1/actions/runs/46955034728) 的 `validate` 作业末尾列出 Node.js 20 弃用警告。将包含 `.github/workflows/four-omens.yml` 改动的提交推送至目标分支后，核对新运行的结论、完整作业日志和 `FourOmens-manifests` 制品。自动校验应通过，日志应无 Node.js 20 弃用警告。

---

# Four Omens 2.1.0 子项目导入

**任务**　将 `FourOmens-2.1.0-CompleteSource.zip` 作为 Emberwood 仓库中的独立子项目导入，修复集成问题，验证后提交。

**基线**　`refactor/architecture-v1` 上的 `d12a99565d0a29e1a3351d5fa55e0bc429a21683`。开始时没有已跟踪或暂存的修改，工作区已有 `task6-context.md` 至 `task9-context.md` 四份未跟踪文件。此次提交范围为模组、模组工作流、README 和交接文档。

**复现**　进入 `mods/four-omens`，安装 Python Pillow 后运行 `python .github/scripts/check_project.py`。需要验证完整 DLL 时，在安装了《星露谷物语》1.6.15+ 和 SMAPI 4.4.0+ 的机器上运行 `dotnet build "[C#] ChineseDivination/ChineseDivination.csproj" -c Release "-p:GamePath=<游戏目录>" -p:EnableModDeploy=false -p:EnableModZip=true`。浏览器项目的门禁从仓库根目录执行。

**验收**　源码包的 C# 核心、Content Patcher 内容包、素材与双语文件可从同一子目录定位。GitHub Actions 在模组变更时校验资源，保留按需发布构建。两条 Emberwood 生产入口构建成功。模组包内应有两个清单、`ChineseDivination.dll` 和各自的数据及素材，游戏内验收见[模组构建说明](../mods/four-omens/BUILD_AND_TEST.md)。

## 架构检查

- 模组以 C# 核心和 Content Patcher 内容包为边界，独立构建由根工作流触发。Emberwood 的 pnpm 工作区和生产输出仍只包含浏览器项目。
- `OmenSession` 组织事件和 UI，`MultiplayerSyncService` 由主机发布递增的快照修订号。C# 核心与内容包保持原有 ID 和 2.1.0 版本，更新地址由 `FOUR_OMENS_UPDATE_REPOSITORY` 显式配置。
- Content Patcher 2.9.0 对应的 SMAPI 运行要求是 4.4.0+，已同步到内容包清单。[Content Patcher 官方发行说明](https://github.com/Pathoschild/StardewMods/blob/develop/ContentPatcher/docs/release-notes.md#290)

此前的 Emberwood 交接记录保留如下。本次的改动摘要和验证见文末。

---

# 合并生存源码与植物修复

**任务与基线**　把 `Emberwood-survival-source-plan-plant-fix.zip` 合并到 `25c957f`。压缩包的共同基线是 `d996e16`。开始时游戏源码和暂存区干净，工作区已有四份本地 context 文档。本次纳入奇遇、野炊、商队、三种群系、固定开局营地、区块流送及植物保留修复。用共同基线合并制作和食物护理，保留已有键盘焦点行为。

**复现**　打开 Survival，在 World 创建种子 42。准备一株人工种植的浆果苗，从 (5, 16) 沿道路向东跨过 x=16，再回营保存。重新载入后再次保存，检查两次存档都包含该幼苗。旧存档回归使用正式版世界目录与第 3 代种子 52，在生产入口载入、保存、重载。

**验收**　人工种植和正在再生的植物保留，生态窗口外未受改动的野生植物可回收。新世界使用第 5 代槽位。正式版旧世界仍可使用原地形版本并保留进度，迁移时保留原存档记录。制作结束和吃完最后一份补给后的键盘焦点保持正确。后续方案收录为[设计建议](../生存模式修改建议.md)。

以下是压缩包随附的历史记录，本次合并的验证见文末。

---

# 生存源码、植物修复与后续计划

**合并基线**　Git 基线 `d996e16` 的区块流送工作树。把植物误删修复、读档与跨区块回归合入附带计划的源码包。437 项单测、生产构建和双入口检查通过。

**实施顺序**　先做分汊河谷与断脊高原，在河谷完成从营火传闻、寻桥到修桥的首条区域远征。随后加入动物预警、寒潮及营地用途，再扩展商队、夜袭和双出口矿洞。 [生存模式修改建议](../生存模式修改建议.md)

**首批验收**　复查相同种子的出生物资、必需资源与地标可达性。从不同方向加载区块时桥位应对齐，区块回收、返程和读档后修好的桥仍可通行。

---

# 修复区块切换和读档时的植物误删

**任务与基线**　在 Git 基线 `d996e16` 的区块流送工作树快照上修复植物状态，变更包含生态回收逻辑和对应测试。

**复现与验收**　Survival 新建种子 42。从营地附近有人工种植的浆果苗的存档进入，沿 y=16 向东跨过 x=16，再回到营地并保存、重载。人工种植的浆果苗在两次存档中均应存在。仍在生态范围内的野生植物、正在再生的野生植物和人工种植的植物应保留。范围外未受改动的野生植物仍应回收。

**最小改动**　`ecologyPlantSeeding.js` 将 `plantRegistry.delete(plant.key)` 移入 `isPristineWildPlant(plant) && far(...)` 分支。移除固体植物时同步使碰撞缓存失效。沿用第 5 代存档槽和原植物序列化格式。

**验证**　两条新增单测在原版复现误删，修复后均通过。全量单测 437/437。生产版 Chromium 验证跨区块、回营、保存、重载后再次保存，另通过 7 项耕作、群系与世界存档回归。类型、Biome、依赖、数据、源码卫生、生产构建、入口和包体预算均通过。

**验证范围**　专项浏览器测试使用种子 42 的独立存档。先前已从存档写掉的植物记录无法从该存档恢复。

---

# 生存地图的按需区块流送

**任务与基线**　在固定出生营地与三种新生态的源码包上，实现按玩家位置预加载、缓存和卸载区块。Git 基线为 `d996e16`，本轮追加了区块调度、自然生态读取与回归测试。

**复现与验收**　进入 Survival → World 新建种子 42。从 (5, 16) 沿路向东走到 (22, 16) 左右，跨过 x=16 的区块边界，再返回营地并保存。地形绘制、碰撞和小地图应继续更新，重载后恢复在保存位置。再次进入远处已回收的区块时，应恢复同样的种子地形，并叠加已采集矿点等世界改动。

| 区块规则 | 行为 |
| --- | --- |
| 地形生成 | 每块 16×16 格。绘制和碰撞的直接查询得到即用地形。种子、气候、道路和奇遇模板仍参与生成。各区块只处理与自身相交的奇遇。 |
| 预加载 | 以玩家所在块为中心，横纵方向各延伸 3 块。近处优先，同一圈优先面对的方向。绘制结束后每帧最多生成 2 块，生成一块后检查 1.5 ms 的目标预算。 |
| 自然生态 | 自然植被和野生动物在玩家周围 2 块内读取已就绪的区块。岸边植物还等到相邻区块可用于判断水域。 |
| 回收 | 缓存最多 64 块。进入新块时释放保留范围之外的地形，缓存有压力时优先回收预加载窗口之外最久未读的区块。重新进入时从同一世界种子重建。 |

**实现摘录**　`getChunk` 处理马上需要的地形。`peekChunk` 仅查询已驻留区块，生态代码读取缓存修订号后重试等待中的区域。`advanceChunkStream` 在游戏绘制结束时消化准备队列。固定营地投放与存档使用上一版格式。

设计参考了《我的世界》的渲染与模拟距离、Luanti 的区块生成队列和 Paper 的生成速率配置。 [Minecraft 文档](https://learn.microsoft.com/en-us/minecraft/creator/documents/simulationrenderdistanceguide) · [Luanti GitHub 源码](https://github.com/luanti-org/luanti/blob/master/src/emerge.cpp) · [Paper 配置](https://docs.papermc.io/paper/reference/global-configuration/#chunk-loading-basic)

**验证结果**　435 项单测和 9 项 Chromium 生产测试通过。单测覆盖方向优先、帧预算、世界边缘、64 块缓存压力下的本地保留、重新生成的确定性、采集改动叠加，以及画面绘制后执行预加载。浏览器验证实际走过地图区块边界、返回营地和存档重载，也覆盖远处群系和地标。类型检查、Biome、依赖、数据、源码卫生、生产构建和包体预算通过。

**待验证**　真机触屏和长距离探索的帧时间尚未量化。

---

# 固定出生营地与种子地图

**任务与基线**　在原有生存世界生成上固定开局营地，并将本次新增群系和生态用于种子地图。上传工作树的 Git 基线为 `d996e16`，开发以商队版源码包为起点。这次使用第 5 版独立存档槽，旧数据留在浏览器原有槽位。

**复现与验收**　进入 Survival，在 World 中分别新建种子 42 和 2026。出生点都在 (5, 16)，营火在 (6, 16)，井在 (10, 13)。营地固定区域为 x=2–16、y=11–22。两座营地都有同样的道路、围栏、两处木材、两处石头、一处煤矿，以及 (5, 15) 和 (8, 19) 的两丛浆果。可点击出生点北边的浆果丛，靠近拾取。浆果按原有野生植物周期再生。营地以外的地图、资源和遗址由种子生成。相同种子和设置可重现同一区块。

**实现**　`terrainPass` 给固定边界内使用同样的气候属性，`roadPass` 预留固定营地并接入周围的种子道路，`featurePass` 放入两丛浆果。浏览器的世界列表、最近世界和存档记录使用同一个第 5 版前缀。

《我的世界》的种子重现、《饥荒联机版》的出生门及开局物资、GitHub 开源项目 Luanti 的固定出生点与程序化地形为本次设计提供参考。 [Minecraft 种子](https://help.minecraft.net/hc/en-us/articles/34467817926925) · [Don't Starve Together 出生区选项](https://dontstarve.wiki.gg/wiki/World_Customization/Don%27t_Starve_Together) · [Luanti 出生算法](https://docs.luanti.org/for-creators/spawn-algorithm/)

---

# 生存模式的三处群系与野生动物

**任务与基线**　在营地商队源码包上扩展生存地图与生态互动。上传工作树的 Git 基线为 `d996e16`，本轮在已有奇遇、营火野炊和商队改动上追加群系、地标、动物行为和验证。

**复现与验收**　从标题进入 Survival，选 World 新建一个未占用的种子。第 5 版世界的生物群系图例列出 12 种群系。种子 42 的三处地标见下表。靠近后，小地图导航应出现地标。按 E 调查，奖励和已调查记录应随存档保存。生存模式启用第 5 版独立槽位和世界列表。相同种子可在新版重新开始，原槽位的数据留在浏览器中。

| 群系 | 种子 42 地标 | 地形与生态 |
| --- | --- | --- |
| Willowbraid Delta | Reedwater Jetty (51, -23) | 低地水汊、泥岸、黏土和盐。下雨时泥岸移动速度额外乘 0.8，沿主路可以绕开泥地。芦蛙的兽穴紧邻水，降雨时它会到成熟芦苇附近觅食。 |
| Lamploom Hollows | Sporewatch Garden (-19, -73) | 潮湿的紫色林地与小水池，出产寒晶和铁。灯蛾在黄昏或夜间寻找成熟菌菇，暴雪时返回出生点附近。 |
| Glasswind Ridge | Glasswind Quarry (-48, -81) | 石脊、岩壁和石英、铁、煤矿。玻角山羊在晴朗的白天取食成熟草丛。调查采石架会惊动霜鸦。 |

三种动物有独立的像素轮廓和食物、产物。附近成熟的目标植物让活动中的动物离开出生点。动物到达后，对三格内的相应幼株带来 30% 的生长加成。采掉目标后，下一次搜索会寻找另一株成熟植物或返回出生点。天气影响生长，下雨利于三角洲芦苇，冻雾利于洼地菌菇，晴朗利于山脊草丛。

地形和奇遇共用群系分类。主道路在铺水域及岩壁后再生成，遗址通过既有连通性检查。新增地标模板由 `introducedIn: 5` 控制。动物搜索限制在出生格周围四格，并在秒数或活动条件变化时重新找植物。新世界局部加成接入 `tickPlants(..., canMature, localGrowth)`，植物存档沿用现有序列化格式。

**参考**　《我的世界》的蛙类栖息地参考自官方介绍，《饥荒联机版》的农耕参考土壤环境对生长的影响。Luanti 的邻水放置与模板生成作为开源参照。 [Minecraft 青蛙](https://www.minecraft.net/en-us/article/mob-menagerie--frog) · [Don't Starve Together 农耕](https://dontstarve.wiki.gg/wiki/Farm_Plant) · [Luanti 地图装饰](https://api.luanti.org/decoration-types/)

**验证结果**　431 项单测、8 项 Chromium 生产测试通过。测试覆盖固定营地、跨种子采摘、独立存档槽、三种群系的地标和兽穴、雨天芦蛙对植物的反馈，以及前几版的发掘、料理和商队回归。类型、Biome、依赖、数据校验、源码卫生、未使用代码检查、生产构建、入口和包体预算通过。

**待验证**　尚待长局生态平衡和触屏实测。浏览器通过预置角色坐标验证地标，野生动物反馈由规则测试验证。

---

# 两条商队路线及营地交付

**任务与基线**　在营火野炊版本上增加跨日贸易和独立路线进度。沿用上传工作树的 Git 基线 `d996e16`，累计包含 14 种奇遇和四道营火料理。本次新增商队规则、订单面板和回归用例，扩展营地配置、存档加载及操作入口。

**复现与验收**　进入 Survival，在营火旁按 T，打开 Caravan orders。当天可在两条路线中交付一单。材料不足或离营地太远时按钮会显示原因。交货后，库存、路线交付次数及已交货日期一起保存，面板展示次日两张订单。睡到次日即可继续交货。同一路线累计交付 2 单升至第二级，5 单升至第三级。其他路线的等级独立。旧存档首次加载时从零次交付开始。

| 路线 | 初级 | 中级 | 高级 |
| --- | --- | --- | --- |
| Hearth Caravan | 小麦、浆果、柴薪 | 麦粥、蜂蜜草药、烤鱼 | 勘测队烤饼、冬叶暖饮、冰鱼浓汤 |
| Ridge Caravan | 石头、树脂、纤维 | 石英、铜、黏土 | 旧铜铃、余烬粉尘、旧怀表 |

每条路线每一级有三张固定订单。世界种子决定各组的起始顺序，游戏日期推进轮换。当天可跳过，不扣信誉。升到最高级后仍可交易。每天共用一次交付机会，所以冲单线等级和同时经营两线会有不同的资源需求。

**参考来源**　[《我的世界》村民补货与信誉](https://www.minecraft.net/en-us/article/village---pillage-out-java-)、[《饥荒》遗物交换](https://dont-starve-together.fandom.com/wiki/Trinkets)、[Cataclysm-DDA 的 JSON 任务定义](https://github.com/CleverRaven/Cataclysm-DDA/blob/master/doc/JSON/MISSIONS_JSON.md)。

**实现**　`survivalCampProjects.json.supplyRoutes` 定义消耗和奖励，构建时检查库存引用。纯规则通过 `settleSupplyOrder(seed, day, ledger, stock, routeId)` 完成扣料、入库与登记。交付入口重读当前日期、模式和营地距离。存档增加 `supplyLedger.lastDay` 和 `supplyLedger.deliveries`，旧库存无需转换。

**验证结果**　427 项单测通过，其中两项新增规则测试覆盖七天轮换、各级晋升、缺料、独立信誉及读档防重复。8 项 Chromium 生产测试通过，含旧档交付并过夜升阶、新世界缺料拒绝，以及 6 项营火烹饪和添柴回归。类型、Biome、依赖、数据、源码卫生、生产构建、入口与包体预算通过。尚待验证触屏手感与长期经济平衡。

---

# 营火野炊与遗址食谱

**任务与基线**　在上版 14 种生存奇遇的源码包上增加四道营火料理和两处食谱发现。上传工作树的 Git 基线为 `d996e16`，本轮修改叠加在前一版未提交的改动上。

**复现与验收**　进入 Survival，在有燃料的营火旁打开背包。1 小麦和 1 水可以制作 Hearthgrain Porridge。新建种子 42，前往 (12, 45) 的 Abandoned Survey Camp，调查主道具并拾取浆果。带 2 浆果和 1 小麦回营，应能烙 Survey Griddlecake。Winterleaf Shelter 的药草盆对应 Winterleaf Infusion。发现地点后还须调查一次才能学会食谱。Field Supplies 和 Herbalism 分别提供这两道料理的科技解锁途径。此前已经调查过对应地点的存档可直接使用调查记录。

| 料理 | 材料 | 饱食增量上限 | 抗寒秒数 |
| --- | --- | ---: | ---: |
| Hearthgrain Porridge | 小麦 1、水 1 | 18 | 18 |
| Icefish Chowder | 荧光冰鱼 1、银叶草 1、水 1 | 40 | 40 |
| Survey Griddlecake | 浆果 2、小麦 1 | 38 | 25 |
| Winterleaf Infusion | 银叶草 1、蜂蜜 1、水 1 | 14 | 75 |

四件成品有各自的像素图标和固定的库存 ID。抗寒使用现有计时器，吃下较短时效的料理会保留较长的剩余保护时间。

**参考**　营火烹饪参考 [Minecraft](https://minecraft.wiki/w/Cooking)，多材料成菜参考 [Don't Starve](https://dontstarve.wiki.gg/wiki/Crock_Pot)，配方和条件的声明方式参考 [Cataclysm-DDA](https://docs.cataclysmdda.org/JSON/JSON_LOADING_ORDER.html)。

**实现摘录**　`survivalRecipes.json` 的勘测烤饼含有以下字段。制作入口根据当前世界的已调查站点判断科技替代条件，沿用原有材料、营火、库存和进食规则。

```json
{ "tech": "foraging", "learnAt": "abandoned_survey_camp" }
```

**验证**　425 项单测通过。两项新 Chromium 生产测试覆盖实际调查、营火制作与食用、旧库存补全、科技解锁及读档。另有 6 项发掘和补给回归通过。类型、静态检查、依赖边界、数据、源码卫生、生产构建、入口及包体预算通过。移动设备手感与长期数值平衡尚待试玩。

---

# Emberwood 交接 · 生存奇遇扩展

## 任务与基线

在《余烬林》生存模式新增六种可探索的奇遇。基线为 2026-12-02 上传的工作树，`SOURCE_SNAPSHOT.json` 记录 Git 基线 `d996e16ff370d8edfd50968165ff2a5d762a130d` 和已有的未提交改动。本轮叠加修改的文件可用源包清单核对。

## 复现与验收

1. 进入 Survival，选择 World，新建一个未使用的种子。种子 42 的 Buried Waystation 在 `(26, -52)`。靠近后，导航列表应出现地点。
2. 在驿站中心附近按 E。没有铜镐时会提示先研究 Copperworking，再制作 Copper Pickaxe。未满足条件的尝试不消耗发掘机会。
3. 带铜镐再次按 E。应掉落 2 个 Pine Resin，另有概率掉落 Ember Dust，并显示已清理的像素造型。拾取后读档、再次调查，奖励数量应保持不变。
4. 旧版种子世界继续用存档中记录的版本生成。第 3 版的道路、奇遇位置和站点 ID 可用原始快照校验。

## 新地点

| 地点 | 作用 |
| --- | --- |
| Buried Waystation | 用铜镐清理被埋的路标，获得树脂和可能掉落的余烬粉尘。 |
| Rime-Seal Vault | 用铜镐凿开冰封石窖，获得余烬粉尘和可能掉落的石料。 |
| Abandoned Survey Camp | 调查遗弃的勘测包，获得浆果、纤维和可能掉落的绷带。 |
| Siltchoked Sluice | 踩上或调查松动水闸会损失 1 点生命，并掉落芦根与纤维。 |
| Ash Signal Post | 调查信号钟会引出一只 Cinder Husk，并掉落树脂和余烬粉尘。 |
| Winterleaf Shelter | 调查药草盆最多恢复 2 点生命，并掉落药草，有概率获得种子。 |

像素道具和小地图图标对应各自地点。发掘地点具备完成后的独立造型。模板使用地形网格、道具、实体、掉落表、权重、限额和生态区限制，世界生成继续检查道路连通性。

发掘借鉴《我的世界》用工具调查掩埋遗址的节奏。遗弃物资、陷阱和伏击借鉴《饥荒联机版》的随机布景。模板使用 Emberwood 原有的放置器，编排参考 Cataclysm-DDA 的 JSON mapgen 及 Luanti 的图样居中放置。

- [Minecraft Java 1.20](https://feedback.minecraft.net/hc/en-us/articles/16499677456781-Minecraft-Java-Edition-1-20-Trails-Tales)
- [Don't Starve Together Set Pieces](https://dontstarve.wiki.gg/wiki/Set_Piece/DST)
- [Cataclysm-DDA JSON mapgen](https://github.com/CleverRaven/Cataclysm-DDA/blob/master/doc/JSON/MAPGEN.md)
- [Luanti Schematics](https://api.luanti.org/schematics/)

## 源码与验证

`encounters.json` 为六个新增模板声明 `introducedIn: 4`。路线规划缓存以种子和生成版本为键。筛选规则如下。

```ts
const templates = encounterTemplates.filter(
  (piece) => (piece.introducedIn ?? 3) <= generation,
);
```

`activateEncounter` 先检查发现记录，再判断发掘条件。满足条件才写入 `spent`，并返回由世界种子确定的奖励。

```ts
if (site.trigger.event.kind === "excavate" && !hasCopperPickaxe) {
  return { status: "needs-pickaxe" } as const;
}
progress.spent.push(site.id);
```

- 单测 425/425。种子 0、42、2026 均生成 14 种奇遇，并通过生物群系、间距、离营地距离与可达性相关断言。第 3 版同种子奇遇清单的 SHA-256 全部与上传基线相同。
- 类型、Biome、依赖拓扑、数据校验、hygiene、生产构建、入口检查和 gzip 包体预算通过。
- 生产版 Chromium 冒烟验证新建种子、发现路标、定向、铜镐提示、掉落拾取和读档幂等。相邻的 4 项生存 HUD 回归及 1 项世界存档失败回归通过。
- 触屏、其他浏览器和长期平衡尚未试玩。浏览器回归使用已布置的存档检验实际交互，因此铜镐的研究及制作过程由原有配方和入口提供。

---

# Emberwood 交接：辅助 JSON 构建门禁（P3）

任务：在 `pnpm validate:data` 校验辅助表的高影响错误引用、枚举和值域。基线 `7d360ab`，叠加工作区原有未提交的 P1、P2、Batch 03–06、交接文档和本地 context 文件。P3 未提交或推送。

复现与验收：原数据运行 `pnpm validate:data` 应通过，并报告 21 张辅助表已做语义检查。在临时副本逐次把 `heroSprites.json` 的 `lin_tinder.file` 改成不存在的 PNG、把 `combatFeelPresets.json` 的 `telegraph.windupTimerMode` 改为 `sideways`，或把 `elements.json` 的 `stepSec` 改为 0。每个错误应返回退出码 1，标明文件和字段。恢复后应再次通过。

变更要点：贴图校验检查文件、帧范围和图案符号。反馈校验检查粒子、音效枚举及透明度、寿命等值域。玩法校验检查生成与奖励 ID、营建设计、科技前置和地图覆盖。LDtk 与地图覆盖复用既有校验逻辑。地图编辑器的对象类型补录了它已能读到的 `oil_barrel`。生产入口不导入新模块，原 JSON、存档与游戏行为保持原样。

最小源码摘录：

```ts
for (const [name, check] of Object.entries(checks)) {
  if (!tables.has(name)) invalid(name, "missing auxiliary table");
  check(tables.get(name), name);
}
```

验证：用真实 `pnpm validate:data` 验证了 11 个语法正确的坏样例，包括缺 PNG、越界帧、非法调色符号、无效特效枚举、增益越界、未知敌人引用及重复关卡。这些样例均被拒绝，原数据逐字节恢复。辅助数据回归 21/21，全量单测 423/423。typecheck、Biome、fix、depcruise、validate:data、hygiene、build、生产入口及包体预算均通过。新增脚本另做了独立 TypeScript 与 Biome 检查。Knip 仅有原有冗余入口提示。

待验证：本轮没有渲染或交互改动，未另跑浏览器套件。校验覆盖当前已知的关键约束，各表新增字段和新辅助表需要按实际读取方式补规则。

---

# Emberwood 交接：生存 HUD 与小地图减少重复工作

## 任务与基线

- 2026-12-02（UTC−05:00）第 6 批，当日累计 24/40；基线 `7d360ab`，保留此前交付和独立工作轮的数据校验改动（不计入 24/40）。本批只修改两份游戏源码和一份回归测试，未提交或推送。
- Windows 隔离的生产构建，从标题进入 Survival、创建 Seed 52 测试世界。以下无修改游戏平衡、存档格式和 VFX。

## 四项优化与复现

1. **小地图静止不重写坐标。** 旧版在 28 帧采样内替换坐标文本节点；新版原节点不变，正常按方向键走动后坐标仍更新。
2. **切快栏不重写未变的 HUD 状态。** 交替按 2 / 1，旧版替换未变的 Day 文本，新版 Day 和模式文本两个原节点均保留。饱食、保暖及安逸模式保持逐值更新。
3. **帧循环不再序列化整个 HUD 签名。** 24 个浏览器帧，旧版匹配完整状态/库存的 JSON 签名调用 24 次，新版 0 次。数值、库存和快栏／科技数组做浅比较，存档序列化不变。
4. **库存数量变化时保留原行。** 测试通过正常 F 吃掉一个面包，数量减 1；旧版面包／木材行随列表重建，新版只更新数量节点。出现或消失一种物品时仍按原顺序重建列表。

## 改动、验收与边界

- `src/frontend/src/survival/minimapTerrain.js` 178 行、`src/frontend/src/survival/survivalStatusHud.js` 135 行；新增 `tests/e2e/survival-hud-work.smoke.spec.ts` 146 行。
- 最小改动：相同坐标和状态短路；库存标签和顺序不变；列表成员稳定时只写变动计数。四条旧版断言均复现；新版新增 4/4 和邻近 14/14 Chrome 回归通过。
- Windows 门禁：fix、typecheck、check、depcruise、validate:data、check:hygiene、test 423/423、build、check:production、check:bundle；Node 核对上述代码文件都 <240 行。gzip 1,900,833 B，最大 JS 315,223 B。
- 测量为浏览器实际调用数与节点身份，不换算为 FPS 或整机功耗。未测长时间游玩、真机或 Firefox/WebKit。
- 参考 [React 最小 DOM 提交](https://react.dev/learn/render-and-commit)、[React 的宿主 DOM 实现](https://github.com/react/react/blob/main/packages/react-dom-bindings/src/client/ReactDOMComponent.js)、[Godot CanvasItem 重绘](https://github.com/godotengine/godot/blob/master/doc/classes/CanvasItem.xml)。未增加第三方依赖。

---

# Emberwood 交接：暂停、导入、新配方和永恒触屏

## 任务与基线

- 2026-12-02（UTC−05:00）第 5 批，当日累计 20/40。主工作树基线 `7d360ab`，保留已验收的标题季节、Survival 建造／背包和独立营火改动；独立工具的启动边界工作不计入本批。
- Windows 隔离生产构建，从标题和真实游戏入口操作。四项均有旧版问题复现。不改游戏数值、存档格式、Phaser 或 VFX；未提交 Git、未推送。

## 四项改进与验收

1. **暂停菜单接管键盘。** Adventure 暂停后焦点落在 Resume，底层 HUD 不接受焦点，Esc 关闭暂停并回到游戏。保留原有鼠标、触屏和暂停存档路径。
2. **导入审阅先聚焦 Cancel。** 从 Adventure 标题选文件，打开审阅时焦点默认取消；Enter 取消后焦点回到 Import Save，未写入存档。显式导入与覆盖规则不变。
3. **永恒模式可设置触屏布局。** 暂停 → Controls → Movement side 可把方向键移至右侧，Off 可隐藏触屏控件。Chrome 390×844 模拟触屏实际验证右移超过 100 CSS px，偏好重载后保留。Adventure 的世界提示说明不出现在永恒模式。
4. **阅读新配方不丢失焦点。** 未筛选时用 Enter 点新配方的 View，入口消失后焦点留在该配方标题；保留“仅显示新配方”筛选下的原有焦点回退。读配方不自动制作。

## 变更与证据

- `src/frontend/src/game/ui/`：`PauseMenu.tsx` 88 行、`PlayControls.tsx` 77 行、`PortableSaveControls.tsx` 212 行、`RecipeCard.tsx` 93 行。
- `tests/e2e/adventure-menu-keyboard.smoke.spec.ts` 77 行，`tests/e2e/crafting-filters.smoke.spec.ts` 167 行（保留既有用例，只补一个配方回归）。
- 最小改动为原生暂停 `dialog.showModal()`、显式取消时的焦点恢复、共用触屏偏好 UI、给新配方标题可编程焦点。四条新 Chrome 用例通过，另有 16 条相邻回归通过；组合构建 20/20。另在此前同样的 Adventure 源码构建通过真实存档导出与导入往返回归。
- Windows 顺序跑过 fix、typecheck、check、depcruise、validate:data、check:hygiene、402 项单测（无失败）、build、check:production、check:bundle。Node 验证所改 TS/TSX 均 <240 行；gzip 1,900,537 B，最大 JS 315,223 B。
- 尚未验证真机触屏、Firefox/WebKit 或屏幕阅读器。参考 [Godot 对话框焦点](https://github.com/godotengine/godot/blob/master/scene/gui/dialogs.cpp)、[Godot 键盘焦点指南](https://docs.godotengine.org/en/stable/tutorials/ui/gui_navigation.html) 、[W3C 模态对话框](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/)和 [Luanti 触屏选项](https://github.com/luanti-org/luanti/blob/master/builtin/settingtypes.txt)，未加入外部依赖。

---

# Emberwood 交接：Survival 启动类型契约（P2）

任务：输入绑定前保证主 canvas、营地位置和距离查询就绪，并保留 `clearRaidPaths` 的延迟读取。基线 `7d360ab`，叠加原有未提交的 Batch 03／04、P1、交接文档及四份本地 context 文件。本轮只调整启动契约，未提交或推送。

复现与验收：

- 从标题打开 Survival，确认世界进入后可打开营地面板、添柴、保存和重载。临时提前启动时，初始装配应缺少三个输入依赖，农务装配前应只缺距离查询。
- 在开发版打开 Survival，替换当前运行对象的 `clearRaidPaths`，然后按 Alt+Shift+R。换成另一实现后再按一次，应各调用当时的实现一次。临时移除 `#game` 时应在绑定输入前报明确错误。

最小源码摘录：

```js
loadWorldTuning(() => assembly.clearRaidPaths());
const state = Object.assign(assembly, initializeSurvivalEntryState(assembly));
// Other services wire into the same object before farming.
const run = Object.assign(state, wireSurvivalFarming(state));
launchSurvivalEntry(run);
```

`SurvivalEntryAssembly` 不含 canvas、营地坐标和距离查询。状态初始化返回前两项，农务装配返回距离查询。输入绑定要求 canvas 与 P1 的 `CampReach`。其余旧服务仍使用现有装配顺序。保留 `clearRaidPaths` 的占位与活动模块替换，两个 `Object.assign` 都扩充同一对象。

验证：提前启动的两处探针分别得到 TS2739 与 TS2741，恢复后 `pnpm typecheck` 通过。开发版 Chrome 确认绑定前依赖就绪、缺 canvas 的错误以及两次热重载分别命中当前实现。生产版 Chrome 回归覆盖添柴和世界存档切换。Biome、fix、依赖图、数据、hygiene、全量单测 402/402、build、生产入口和包体预算通过。既有流场计时断言首次波动，隔离重跑全部通过，阈值未改。尚未在其他浏览器或真机验证。

---

# Emberwood 交接：Survival 启动类型契约（P2）

任务：输入绑定前保证主 canvas、营地位置和距离查询就绪，并保留 `clearRaidPaths` 的延迟读取。基线 `7d360ab`，叠加原有未提交的 Batch 03／04、P1、交接文档及四份本地 context 文件。本轮只调整启动契约，未提交或推送。

复现与验收：

- 从标题打开 Survival，确认世界进入后可打开营地面板、添柴、保存和重载。临时提前启动时，初始装配应缺少三个输入依赖，农务装配前应只缺距离查询。
- 在开发版打开 Survival，替换当前运行对象的 `clearRaidPaths`，然后按 Alt+Shift+R。换成另一实现后再按一次，应各调用当时的实现一次。临时移除 `#game` 时应在绑定输入前报明确错误。

最小源码摘录：

```js
loadWorldTuning(() => assembly.clearRaidPaths());
const state = Object.assign(assembly, initializeSurvivalEntryState(assembly));
// Other services wire into the same object before farming.
const run = Object.assign(state, wireSurvivalFarming(state));
launchSurvivalEntry(run);
```

`SurvivalEntryAssembly` 不含 canvas、营地坐标和距离查询。状态初始化返回前两项，农务装配返回距离查询。输入绑定要求 canvas 与 P1 的 `CampReach`。其余旧服务仍使用现有装配顺序。保留 `clearRaidPaths` 的占位与活动模块替换，两个 `Object.assign` 都扩充同一对象。

验证：提前启动的两处探针分别得到 TS2739 与 TS2741，恢复后 `pnpm typecheck` 通过。开发版 Chrome 确认绑定前依赖就绪、缺 canvas 的错误以及两次热重载分别命中当前实现。生产版 Chrome 回归覆盖添柴和世界存档切换。Biome、fix、依赖图、数据、hygiene、全量单测 402/402、build、生产入口和包体预算通过。既有流场计时断言首次波动，隔离重跑全部通过，阈值未改。尚未在其他浏览器或真机验证。

---

# Emberwood 交接：Survival 营火添柴（P1）

任务：补齐营火输入的距离查询和必需类型，加入真实浏览器回归。基线 `7d360ab`，叠加工作区原有未提交的 Batch 03／04、两份交接文档及本地 context 文件。本轮只处理 P1，未提交或推送。

复现：从标题进入 Survival，打开 Seed 52 的测试世界，在营火旁打开 Campfire 面板，点击 Wood（+30）。旧生产构建抛出 `canReachCell is not a function`，燃料仍为 40。

验收：近处点击一次，木材 2 → 1，燃料 40 → 70，点击期间当前世界的 localStorage 槽写入一次，重载后 UI 保留两项值。远处、无木材和满炉时按钮禁用，直接向委托处理器发出点击也不扣料、不添柴、不写存档。测试只在临时浏览器会话把自然耗火设为零，便于精确断言。

最小改动：

```js
campReach: {
  getSurvivalCamp: () => run.survivalCamp,
  canReachCell: run.canReachCell,
},
```

`inputBindings.js` 要求提供完整的 `CampReach`，并将其原样交给 `inputCampPanels.js`。燃料、库存和保存仍走现有通路。现有输入单测夹具增加该必需参数，存档格式、燃料规则和 VFX 接口保持原样。

验证：Chrome 无头生产构建覆盖四种添柴场景和五项相邻营火回归。暂时移除 `canReachCell` 时，`pnpm typecheck` 在启动器返回 TS2741，恢复后通过。typecheck、fix、Biome、依赖图、数据、hygiene、全量单测 402/402、build、生产入口和包体预算均通过。SWC 相关门禁在 Windows 普通账户下运行，既有流场计时断言在并行验收期间曾失败，单独运行全套后通过，未改阈值。尚未在其他浏览器或真实设备上验证。

---

# Emberwood 交接：生存建造和背包键盘操作

## 任务与基线

- 2026-12-02（UTC−05:00）第 4 批，累计 16/40。基线 `7d360ab` + 未提交的 Batch 03 季节预览、回归用例和交接文档；保留用户工作区与现有 task context 文件。
- Windows 临时副本从实际游戏首页进入 Seed 52 复现。只调整界面输入、DOM 更新和焦点；不改配方、库存结算、存档格式或 VFX。未提交、未推送。

## 四项改进与复现

1. **蓝图键盘可操作。** 持有 Wood 后聚焦蓝图按钮，Space/Enter 或上下方向键打开；上下键循环，Home/End 跳首尾，Enter/Space 确认。Escape 不选中即关闭，焦点回按钮，不触发暂停；原点击和触屏路线保留。
2. **切换蓝图不重建选项。** 旧版选中床时替换全部 11 个选项节点，新版保留节点，仅更新原选项、现选项与按钮文字；换材料仍按原顺序生成该材料的蓝图。未将节点差异换算为 FPS。
3. **制作完成不抢焦点。** 在背包制作 Seeds，制作中转到物品选择框，完成仍保留焦点；焦点没离开关闭按钮时继续原有的配方返回规则。
4. **吃完一类补给后可继续键盘使用其他补给。** 吃掉最后一份莓果恢复至满饱食，跳过不可用的面包并将焦点放到仍可用的绷带，Enter 正常使用。优先保持原补给的焦点，无可用补给才回关闭按钮。

## 改动、验收与边界

- `inputQuickSlots.js` 153 行、`hudQuickbar.js` 212 行、`inputKeyboard.js` 136 行、`campCrafting.js` 223 行、`farmCareAndFood.js` 192 行、`survival.css` 仅补充蓝图焦点样式；以上位于 `src/frontend/src/survival/`。
- `tests/e2e/survival-keyboard-feedback.smoke.spec.ts` 121 行。旧生产构建 4 个断言均能复现失败；新生产构建新增 4/4、邻近触屏快栏、制作及补给回归 11/11。
- Windows 门禁：fix、typecheck、check、depcruise、validate:data、check:hygiene、test（402/402）、build、check:production、check:bundle；Node 核对改动 JS/TS 均 <240 行。包体 gzip 1,900,269 B，最大 JS 315,223 B。
- 最小改动：蓝图列表仅按材料重建，选择变化只设 `aria-selected`；焦点恢复遵守当前焦点和可用品条件。尚未用真机触屏、Firefox/WebKit 或屏幕阅读器手测。
- 参考：[Godot PopupMenu](https://github.com/godotengine/godot/blob/master/scene/gui/popup_menu.cpp) 与 [Godot 键盘焦点指南](https://docs.godotengine.org/en/stable/tutorials/ui/gui_navigation.html)；[Luanti 表单焦点](https://github.com/luanti-org/luanti/blob/master/src/gui/guiFormSpecMenu.cpp)。借鉴界面焦点管理，未复制代码或增加依赖。

---

# Emberwood 交接：无损肖像和标题季节预览

## 任务与基线

- 2026-12-02（UTC−05:00）第 3 批；当日累计 12/40。分支 `refactor/architecture-v1`，联测基线 `41facbb` 加 Batch 02，合入时本地基线已推进到 `7d360ab`。无损肖像已由独立工作轮提交为 `8dc819e`；本轮没有提交或推送新增的标题预览改动。
- Windows 临时快照通过验证，再按哈希合入本地。保留 Phaser 3.90.0、渲染内容、存档、VFX、平衡数值与包体阈值。

## 四项独立改进

1. **角色肖像无损瘦身。** 五张 Adventure 标题肖像改为 512×512 无损 WebP。原始 JPEG 保留，生成器沿用原裁切和 Lanczos 缩放。解码后全部 5,242,880 个 RGBA 通道值一致；Chrome 确认五张肖像均以 `image/webp` 加载，尺寸和角色对应关系不变。
2. **预览滚出视口即停画。** 390×180 视口，旧版滚出屏幕后 18 个浏览器帧仍有 6,910 次 `fillRect` 调用，新版为 0。滚回后继续；季节时间与场景内容保持原规则。没有把绘图调用数换算为 FPS 或电量。
3. **系统“减少动态效果”立即生效。** 旧版打开标题后再切系统偏好，18 帧仍有 6,966 次采样绘制调用。新版停止自动绘制，仍可点击切换季节；取消偏好后恢复，不用刷新。
4. **四季切换支持键盘。** 左右方向键在四季间循环，Home/End 跳到首尾，焦点和选中状态同步；鼠标与触屏原按钮行为不变。

## 文件与验证

- `HeroPortrait.tsx` 40 行，`tools/process-hero-portraits.mjs` 62 行，替换 5 张发布肖像，新增 `title-lossless-portraits.smoke.spec.ts`（23 行）。
- `SeasonsDiorama.tsx` 197 行，新增 `title-seasons-interaction.smoke.spec.ts`（69 行）；不改场景绘制函数、季节速度或配色。
- Chrome 4/4 新用例通过，Adventure/Eternal 相邻回归 8/8；旧版三个季节用例均可复现。Windows 隔离完整门禁通过，单测 402/402，生产包体检查通过。一次既有流场计时测试受运行环境波动影响，原样重跑全套通过，未改阈值。
- 肖像单项减少 248,808 B（gzip 计）；本批最终总 gzip 2,148,337 → 1,899,856 B，净减少 248,481 B，可用余量 248,496 B。阈值未提高。
- 开源参考：[Godot 无损纹理导入](https://github.com/godotengine/godot/blob/master/editor/import/resource_importer_texture.cpp)、[Godot 可见性通知](https://github.com/godotengine/godot/blob/master/scene/2d/visible_on_screen_notifier_2d.cpp)；键盘操作参考 [W3C Tabs Pattern](https://www.w3.org/WAI/ARIA/apg/patterns/tabs/)。

## 尚未验证

没有测试物理手机、不同浏览器、屏幕阅读器或长时间运行中的耗电。

---

# Survival 与头像 WebP 组合验收

基线 `41facbb`，分支 `refactor/architecture-v1`。本次将工作树中的 10 个 Survival 文件、13 个头像文件和两份交接文档分三次本地提交，四份 context 导出留在本地。

复现与验收：Chrome 生产版中拒绝当前世界存档写入，尝试切换世界，再恢复写入重试；核对提示按钮、跨夜天数和快捷槽反馈。打开 Adventure 角色列表，检查五张 512×512 WebP 均加载。

## 2026-12-02 · 无损肖像（当日 Batch 03 进度）

- 基线 `41facbb` + 已交付 Batch 02，未提交。5 张 Adventure 入口 512×512 角色肖像从 PNG 改为无损 WebP；全部 5,242,880 个 RGBA 通道值逐一相等，原始 JPEG 保留，生成器仍用同一裁切和缩放。登录/存档/VFX/英雄 ID 不变。
- 标题画面使用原 HeroPortrait 组件、角色 ID 和降级图标；浏览器实测五张肖像均以 `image/webp` 加载，尺寸一致。
- Windows 隔离完整门禁和生产包体通过，单测 402/402。总 gzip 2,148,337 → 1,899,529 B（减少 248,808 B）。包体阈值未改。不将 5 张肖像拆作 5 项；本轮已获授权将头像独立提交。
- 依据：参考 [Godot 无损纹理导入实现](https://github.com/godotengine/godot/blob/master/editor/import/resource_importer_texture.cpp)。尚未跑真机/跨浏览器。

---

# Emberwood 交接：存档保护与 Survival 界面修正

## 任务与基线

- 2026-12-02（UTC−05:00）第 2 批，累计 8/40。分支 `refactor/architecture-v1`，基线 `41facbb`（前批冰钓和 Task 7–9 已在基线上），本批不提交、不推送。
- Windows 临时快照与当前已交接源码比对后验证，再按文件哈希只合入本批范围。保持原 Phaser 版本、数据、接口、存档格式/代际和包体阈值。

## 四项改进及复现

1. **切换世界前确认存档成功。** Seed 52，仅拒绝当前存档键的写入。旧版仍切入 seed 53；新版停在当前世界，提示失败、恢复焦点并保留旧存档字节。重新允许写入后，能切换、回到 seed 52、重开并保留新位置。手动保存与回标题的原有保护不变。
2. **去掉钓鱼/夜访提示按钮每帧重复写入。** 在 seed 52 的正常白天实测 45 个连续浏览器帧，两个隐藏按钮各从 45 次 `hidden` 属性修改降到 0，过程中依旧隐藏；冰钓动作和运作顺序不变。没有把 DOM 写入数当作帧率或 CPU 提升。
3. **生存 HUD 显示易懂的当前天数。** 从误导的 “No. No 1 days” 改为 “Day 1”，用床度过夜晚后实测显示 “Day 2”；天数计算不变。
4. **背包反馈明确是快捷槽，而非地块。** 用触屏选第 5 槽、放入 Watering Can、清除；确认 “Slot 5”、物品名、“Cleared slot 5.” 和快捷栏实际空槽，装备规则不变。

## 文件与验证

- `inputWorldDialogs.js` 118 行、`survivalEntryModeChange.js` 172 行；失败不执行模式加载，初次打开不额外写档。
- `iceFishingActivity.js` 235 行、`nightVisitors.js` 160 行；相同状态不再重复赋值 `hidden`。
- `survivalStatusHud.js` 82 行、`campPackUi.js` 168 行；只调整相应英文文案。
- E2E 新增 `survival-world-save-failure.smoke.spec.ts`（80 行）和 `survival-context-prompts.smoke.spec.ts`（37 行），并补充 `survival-sleep-and-hearth.smoke.spec.ts`（95 行）和 `optimization-quickbar.smoke.spec.ts`（149 行）。
- Chrome 真实入口：新验收 4/4，邻近用例 5/5；按钮按需更新版本另过冰钓 4/4。旧版四项可分别复现。
- Windows 隔离副本的 fix/typecheck/check/depcruise/validate:data/check:hygiene/test/build/check:production/check:bundle 全通过，402/402 单测；总 gzip 2,148,337 B，最大 JS 315,223 B，预算仅剩 15 B。
- 开源参考：[Mindustry SaveIO](https://github.com/Anuken/Mindustry/blob/v160.8/core/src/mindustry/io/SaveIO.java) 的存档失败上报和备份处理；[Luanti 操作表](https://github.com/luanti-org/luanti/blob/master/README.md#controls) 把编号对应的操作作为物品选择，而非地图地块。

## 剩余风险

未跑真机、跨浏览器或完整长时局。新版本存档保护通过定向拒写验证，尚未覆盖所有浏览器禁用存储方式。包体只余 15 B；后续优先测量并减少体积，不调高阈值。

---

# 2026-12-02 · 冰钓反馈与触屏操作（当日 Batch 01）

## 任务、基线与验收范围

- 2026-12-02（UTC−05:00）第 1 批，今日累计 4/40。Windows 本地分支 `refactor/architecture-v1`，验证基线 `4c2d68c`。
- 本批交付时未提交或推送；之后由独立工作轮提交为 41facbb。未修改 CI。另一个工作轮随后修改了 Adventure 桥接代码；为避开并发写入，完整门禁在仅叠加本批三份文件的 Windows 隔离副本运行。保留 Task 9 交接，补记本批；Task 9 随后独立验证 Survival 33/33（含冰钓 4 项）。
- 用游戏首页进入 Survival，在 Chrome 的临时浏览器配置创建种子 52 世界并保持玩家出生位置；仅在临时存档旁放置一个确定的冰钓点。真实按钮、键盘和触屏动作，不改真实存档。

## 四项已验收改进

1. 抛竿后提前收线，提示等待浮标下沉；等待状态、道具数量和现有计时规则不变。
2. 鱼脱钩时提示线仍在水里，无须再抛。错过第一口不加道具，等到下一口并成功收线，存档恰好多一件鱼获，重新进入仍是同一数量。
3. 走出钓鱼范围时解释收竿原因，不再显示旧的抛竿提示。桌面保留 E 键，按钮标记了对应键盘快捷键。
4. 触屏显示直接可点的 Cast line / Reel in!，按钮在粗指针设备至少 44×44 CSS px；390×844 模拟触屏实测可抛竿并收线。

## 文件与验证

- `src/frontend/src/survival/iceFishingActivity.js`：228 → 235 行（Biome 后，严格 <240）；状态机、奖励权重、保存结构和对外接口未改，继续用既有咬钩与收线特效。
- `src/frontend/src/survival/survival.css`：仅为钓鱼按钮新增 6 行触屏样式。
- `tests/e2e/survival-fishing-feedback.smoke.spec.ts`：新增 107 行，断言版本 8 存档中的正式道具 ID。
- Chrome：旧构建复现全部 4 项，修改后新用例 4/4、相邻营地回归 8/8；未跑全量浏览器矩阵、物理手机或屏幕阅读器。
- Windows 隔离副本：`pnpm.cmd fix`、`typecheck`、`check`、`depcruise`、`validate:data`、`check:hygiene`、`test`、`build`、`check:production` 全部退出 0；单测 394/394。格式化前后 3 个验证文件的 SHA-256 一致。
- 开源参考：[PaperMC 钓鱼状态](https://github.com/PaperMC/Paper/blob/main/paper-api/src/main/java/org/bukkit/event/player/PlayerFishEvent.java)区分咬钩、脱钩和收获；[Cataclysm-DDA 活动生命周期](https://github.com/CleverRaven/Cataclysm-DDA/blob/master/doc/PLAYER_ACTIVITY.md)区分进行与结束；触屏目标参考 [WCAG 2.2](https://www.w3.org/WAI/WCAG22/Understanding/target-size-enhanced.html)。

## 下一步

- 下一批优先复现 Survival 写入被拒后的保存反馈和离开流程，先验证现状再决定是否修改。

---

# Task 9 — Merge Survival entry type guardrails

## Baseline, working tree, reproduction and acceptance

- Request: merge the eight source files in `Emberwood-Task9-Complete.zip`, resolve TS5097, run the project gates and Survival smoke tests, and update the handoff locally.
- Baseline: `4c2d68c07166ea5a1e75d14951d073b2cbc0e3bc`, branch `refactor/architecture-v1`, 2026-12-02. Task 7 bridge and tests, Task 8 art data and renderers, and fishing JS, CSS and tests were already uncommitted, alongside the Playwright config, four context exports and three handoff/review docs.
- Reproduction: compare the eight ZIP members under `src/frontend/src/survival/` with the working tree. Under the existing strict compiler options, the original archive reports TS5097 at the `survivalRockArt.ts` import in `main.js`. The repository already has `survivalEntryLifecycle.js`, so the archive notes' TS2307 does not reproduce.
- Acceptance: the seven annotated entry files and one declaration are present, the import resolves under TypeScript and Vite, existing source/test/config/context files match their intake hashes, project gates pass, and the production Survival flow is exercised.
- Publication: Task 7, Task 8, Task 9 and Fishing ship as four separate commits on the current branch. The handoff and architecture notes accompany Task 9. PR #5 records the final pushed SHA and its CI results. The four Repomix context exports are local review inputs.

## Implementation

- Added `survivalRunContext.d.ts`. It models the shared `run` object with typed state and selected factory return members grouped by world, combat and farming, rendering and HUD, and session bindings.
- Enabled `@ts-check` for `main.js` and `survivalEntry{State,World,Combat,Farming,Renderer,Launch}.js`. JSDoc annotates shared state, callbacks, and initialization assumptions. `checkJs` stays off globally.
- Removed the explicit `.ts` suffix from the one affected import. All other contents of the eight source files match the ZIP. The existing lifecycle module, runtime wiring order, save format/generation, dependency versions and VFX contracts were preserved.
- The declaration is 491 content lines. Before extending it, split the domain types into separate declarations and keep the existing `SurvivalRunContext` import as the composition point. The hygiene script excludes declarations.
- The bootstrap assertion types an initially empty object, so compilation cannot verify the installation order. For example, `newRun()` sets `defeated` to zero before the combat callback increments it, and the `version`, `game` and `map` elements are provided by the Survival HTML page.

## Reproduction commands

Run from repository root. On this Windows host the SWC native cache loads under the normal user, while the restricted account fails closed. Use an installed Chrome executable for local Chromium tests.

```powershell
pnpm typecheck
pnpm fix
pnpm check
pnpm depcruise
pnpm validate:data
pnpm check:hygiene
pnpm test
pnpm build
pnpm knip
pnpm depcruise:budget origin/main
pnpm check:bundle origin/main
pnpm check:production
$env:PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
pnpm test:smoke
pnpm exec playwright test 'survival.*\.smoke\.spec\.ts'
pnpm exec playwright test 'game.smoke.spec.ts' 'batch89-weather.smoke.spec.ts' --grep 'Survival'
pnpm test:smoke:mobile
$env:E2E_TARGET = 'stability'
pnpm exec playwright test 'runtime-recovery.smoke.spec.ts'
Remove-Item Env:E2E_TARGET
```

## Relevant source excerpts and minimal diff

```diff
+// @ts-check
-import { loadQuarryVeins } from "../game/textures/survivalRockArt.ts";
+import { loadQuarryVeins } from "../game/textures/survivalRockArt";
 ...
-const run = {};
+const run =
+  /** @type {import("./survivalRunContext").SurvivalRunContext} */ ({});
```

Each of the six entry functions accepts `SurvivalRunContext` through JSDoc. The declaration reuses existing factory return types and is the only new source file.

## Tests performed and results

- Source parity checked against all eight ZIP members with only the import suffix adaptation. All 22 existing file hashes match intake. The seven JS runtime syntax trees match `HEAD` after normalizing the import suffix. A read-only review probe also confirmed that a misspelled `run.defeated` raises TS2551.
- All eight ordered commands through `pnpm build` passed with native SWC. Biome checked 489 files without edits. Unit tests passed 402/402. The dependency graph has 517 modules, 1,872 dependencies and zero violations. The data gate checked 20 game tables, the Survival override and 21 auxiliary JSONs. Hygiene checked 453 files with 22 existing oversized files, zero escape hatches and 14 existing empty catches.
- Knip passed with one existing redundant-entry hint. Both ratchets passed against the local `origin/main` reference. Total gzip is 2,148,310 B and maximum JS is 315,223 B, with 42 B remaining in the total budget. Both production entries exist and test hooks are absent.
- Chrome's regular smoke suite passed 2/2, including the Task 7 bridge lifecycle case. The production Survival world creation, crash diagnostic snapshot and blizzard enemy telegraph tests passed 3/3. The mobile touch startup and 4× CPU smoke passed 1/1 for Adventure and Survival in the same case.
- All 33 dedicated Survival production smoke cases passed, including farming, crafting, night transitions, death and save recovery, provisions, and the four fishing cases. The combined runtime recovery test also passed 1/1, including Survival Canvas frame and audio suspension and resumption after synthetic page transition events.

## Still to verify

- Remote CI, a full production or visual suite, Firefox/WebKit, real devices and a manual full playthrough were outside this local verification. The mobile test used a simulated viewport with software rendering. The small gzip headroom still needs checking on the CI build with its own metadata.
- The type declaration does not establish initialization order. Verify those ownership assumptions before expanding the coverage. Logs and intake checksums are in `.cache/task9-merge/`. For the broader manual checklist see `docs/MVP_CHECKLIST.md`.

## 当前组合工作树的最终验证

关键改动：世界选择器仅在 `writeSave(true)` 成功后调用 `changeMode`。HeroPortrait 加载 `assets/portraits/${hero.id}.webp`，生成器使用无损 WebP。

完整顺序门禁和 Knip、相对 origin/main 的依赖与包体预算、生产双入口检查通过。单测 402/402，依赖 0 错误、0 警告，gzip 总计 1,899,515 B，最大 JS 315,223 B。Chrome 常规 2/2、移动端 1/1、生产专项 39/39（36 项 Survival 命名用例、2 项快捷栏、1 项头像）。专项复现：`pnpm exec playwright test "survival.*\.smoke\.spec\.ts" optimization-quickbar.smoke.spec.ts title-lossless-portraits.smoke.spec.ts`。日志在 `.cache/combined-survival-webp/`。真机和跨浏览器尚未验证。

---

## 本次合并的关键改动与验证

- `ecologyPlantSeeding.js` 在跨块时只回收满足 `isPristineWildPlant(plant) && far(...)` 的植物，删除固体植物前标记碰撞地图需要刷新。区块驻留发生变化时继续补种。
- `save.js` 在生产版读取原正式版世界目录和槽位。新版存档优先读取 `emberwood-survival-1:g5` 槽位。`saveCodec.js` 保留旧版时间和作物迁移。`survivalEntryModes.js` 把存档记录的地图代数传给生成器，经典无种子存档继续使用经典地形。
- `campCrafting.js` 同时保留遗址解锁配方和制作完成后的焦点规则。`farmCareAndFood.js` 纳入新食物，并保留吃完补给后切换到下一条的焦点规则。

**本地门禁**　类型检查、Biome（含 `pnpm fix`）、依赖和依赖预算、数据校验、源码卫生、Knip、生产构建、双入口和包体预算均通过。合并后的全量单测通过 437/437。首轮在浏览器并行运行时，既有流场耗时用例有一次超过阈值，之后单独运行全量套件通过。最终生产 gzip 总计 1,907,705 B，最大 JS 315,223 B。

**浏览器回归**　最终生产构建的 26 项 Chrome 测试全部通过，覆盖跨块种植、正式版存档、群系、风物调查、野炊、商队、耕作、添柴、键盘焦点、HUD 更新和存档失败时的世界切换。

**待验证**　真机触屏、Firefox/WebKit 和长途探索时的帧耗时。先前已经写丢的植物需要从未受影响的备份恢复。

---

## Four Omens 源码与验证结果

- 附件 69 项文件全部核对。66 项与附件字节一致，调整的是工作流、模组构建说明和 Content Patcher 清单。模组内新增 `.gitignore`，忽略 `bin`、`obj`、Python 缓存和发行 ZIP。
- `.github/workflows/four-omens.yml` 的 `defaults.run.working-directory` 为 `mods/four-omens`，制品路径使用仓库根目录相对路径。两份清单在 `FOUR_OMENS_UPDATE_REPOSITORY` 有值时才写入更新地址。
- `[CP] ChineseDivination/manifest.json` 将 `"MinimumApiVersion": "4.0.0"` 更新为 `"MinimumApiVersion": "4.4.0"`。`[C#] ChineseDivination/ChineseDivination.csproj` 针对 `net6.0`，使用 `Pathoschild.Stardew.ModBuildConfig` 4.4.0。

**模组验证**　20 份 JSON 与 59 条补丁通过校验，重生成的 13 张 PNG 与原素材像素一致。工作流 YAML、两份清单的 ZIP 路径和显式更新地址通过本地验证。Roslyn 使用 C# 10 解析 28 个源文件，独立检查通过 32 条占验、6 条共鸣和快照修订顺序。此检查只编译了可独立运行的模型与数据代码。

**Emberwood 验证**　`pnpm fix`、`pnpm typecheck`、`pnpm check`、`pnpm depcruise`、`pnpm validate:data`、`pnpm check:hygiene`、`pnpm test`、`pnpm build`、`pnpm check:production`、`pnpm knip` 通过。全量单测 437/437，依赖检查 526 个模块、1,908 条依赖，零违规。依赖检查和全量单测在普通 Windows 账户下通过，隔离账户无法加载 SWC 原生缓存。

**待验证**　NuGet 已还原成功。ModBuildConfig 找不到受支持的游戏安装，完整 DLL 编译与发行 ZIP 仍待验证。之后按模组构建说明验收单人建造、仪式、存档、双客户端同步和第三方内容包。GitHub Actions 和此次 Emberwood 浏览器交互尚未运行。

---

## Four Omens Node.js 24 迁移的改动与验证

- `.github/workflows/four-omens.yml` 的自动校验与手动构建使用 `actions/checkout@v5`、`actions/setup-python@v6`、`actions/upload-artifact@v6`。手动构建还使用 `actions/setup-dotnet@v5`。四个官方 Action 均声明 `runs.using: node24`。
- `mods/four-omens/BUILD_AND_TEST.md` 记录手动构建需要 Actions Runner 2.327.1 或更新版本。[GitHub 官方发布说明](https://github.com/actions/upload-artifact/releases/tag/v6.0.0)
- 本地 YAML 解析及两个作业的引用检查通过。模组校验通过 20 份 JSON 与 59 条 Content Patcher 补丁。基线的隔离副本通过 `typecheck`、`fix`、`check`、`depcruise`、`validate:data`、`check:hygiene`、`test`、`build` 与生产双入口检查，单测 437/437。`fix` 对源码的差异仅为行尾格式。
- 推送后检查远端自动校验与制品。手动 DLL 构建需在有游戏和 SMAPI 的自托管 runner 上验证。
