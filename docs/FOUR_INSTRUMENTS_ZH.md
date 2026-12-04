# 《余烬林》生存玩法 · 四象古仪与山湖断碑

## 开始游戏

打开网页版首页，选择 **Survival**。推荐首次使用种子 **52**。原游戏采用英文界面，本说明保留按钮原名。生存模式的最小格为 16 像素。用 WASD 或方向键移动，点顶栏 **Field book** 或按 **O** 打开手册。手册打开时游戏暂停。**Return to field** 或 Esc 回到现场，**J** 在脚下采样。触屏使用原有移动控件和手册按钮。

若拿到的是网页版 ZIP，将它解压，在含有 `index.html` 的目录运行 `python -m http.server 8000`，访问 `http://localhost:8000/`。以后用同一浏览器、地址和端口继续，当地世界保存在这个站点的 localStorage 中。原游戏的 **Survival worlds → Export World / Import World** 可用于转移存档。

## 第一趟出营

1. 在营火旁找一块空地。种子 52 可从出生处向右走到营火东面。打开 **Field book → Dragon Seismoscope**，用 **Show compass** 查看选址，再回到地图。三格方框表示检视范围，小方框标有效地块，交叉线标遮挡。选定后在脚下 **Build here**，一级需 2 木、1 石。得位可增强效果，普通空地也能进行首次调查。
2. 在仪器两格内点 **Read field clue**。观察铜珠方位，回到地图，按 **J** 留下首个测点。随后换两个相隔至少两格的位置。先沿指向前进，再横向试一次，比较 distant、faint、strong、underfoot。未激活的古仪仍可用于基础实地调查。
3. 留意外围的两处碎碑。站在候选碑旁点 **Examine seam**。错误的石缝会给出反馈，真正的碑下可取出 **Copper dragon head**。在同一处点 **Rub slab** 获取八方刻度拓片。断碑的位置取决于种子，首次生成时优先挑选从营地可步行抵达的、有岩石的湖岸；缺少湖岸时选岩台或开阔地。
4. 回到营火四格内的空地，点 **Exhibit at camp** 可先陈列铜龙首。备齐 2 石、1 煤后点 **Cast pan**，再点 **Exhibit at camp** 修复并摆放八龙听地盘。靠近后点 **Inspect exhibit** 查看记录。回营重新读仪器可调查下一处碑，每完成一处拓印，成品外圈再亮一个龙首。

## 四种仪器各怎样用

| 手册名称 | 现场判断 | 得位条件 | 占验作用 |
| --- | --- | --- | --- |
| Dragon Seismoscope · 地动仪 | 根据铜珠和多点震感比较方位及强弱 | 三格内有岩壁、矿石或悬崖 | 采矿作业速度，地脉吉日在当前遗址可取一份松石 |
| Bronze Wind Crow · 相风铜乌 | 按铜乌和布条方向移动，在两个不同位置读风 | 三格内无高树挡风 | 行走速度，活动时可看当前天气及次日灾候预报 |
| Shadow Gnomon · 圭表 | 看影尖与刻线，在早光、中天或晚光的对应时段取证 | 朝北天空方向没有树或高建筑遮挡 | 作物生长，天象吉日可对一块已播种田地补水并推进生长 |
| Armillary Ring · 浑天仪 | 夜间数星环的点，在候选处对比倒影，用 **Align** 对准再验证 | 三格内有水面 | 饱食消耗；与地脉同吉可获得星河引脉的现场提示 |

每天用世界种子、日期和维度确定占辞。普通日两象活动。气候年内第 3、6、9、11 天，以及暴风雪出现当日为四象同现。当前气候年为 11 日。投入第二种仪器的独立采样证据可缩短对同一处断碑的调查。

## 起卦与积累

| 等级 | 升至该级 | 基础倍率 | 冷却与次数 | 每次祭品及饱食 |
| --- | --- | --- | --- | --- |
| 一 | 2 木、1 石 | 1.0 | 三日一次 | 1 石、3 饱食 |
| 二 | 4 木、3 石 | 1.5 | 每日一次 | 1 麦、4 饱食 |
| 三 | 6 木、5 石、2 煤 | 2.2 | 每日两次 | 1 煤、5 饱食 |

在仪器旁 **Upgrade** 原地升级。二级细分八方并给出五格距离区间，三级可辨遗址地貌并开启罕见占辞。得位给该象倍率加 0.10。三级叩问潜藏象需双倍材料，可在 `omenRules.json` 中关闭。**Fire offering** 追加煤，**Grove offering** 追加种子。匹配火或水木标签的候选占辞相对权重为 2.5，吉凶均可出现。

**Accept warning** 锁定今天尚未重问的活跃凶兆并得 1 定力。积满 3 点后，在可用的活跃仪器上 **Seek good fortune**，免祭品及饱食，但占用一次使用机会。**Observation book** 显示已见占辞、亲历次数及上次地点和日期。每发现五条，重问少耗一点饱食，最低一点；集齐同一象的八条，占验倍率永久增加 0.15。

六组共鸣分别影响采矿（天地交泰）、饱食消耗（风火相煽）、河岸和倒影线索（星河引脉）、行走（阴霾蔽星）、生长（四灵拱瑞）和一次性营地补给（否极泰来）。同日重问只替换当前效果。松石、农田推进、补给和观测记录各有自己的结算记录。

## 燥风、营地委托与物候册

- **燥风**。每个气候年的第一天，外围遗址出现摆动的芦苇，可用 **Read wind** 判断方向。第二天在真碑旁 **Shelter herb bed** 可得两份干药草，或者到另一处风口 **Collect wind seeds** 可得四粒种子。同一轮只选一条。第三天沿条纹标出的浅滩或碎石走到尽头，点 **Read wind / examine shelf** 收取两石一煤。路线关闭时，仍在上面的角色可先退回岸边。
- **共同观测**。在营火旁的委托板三格内点 **Consult angler / record float** 接单。夜间到本作冰钓孔按原有操作下竿，观察等待中的浮标或咬钩，再点同一按钮留下实测。次日也可以回板交单得一份小麦。再次接单时，垂钓者会回忆此前记录的有效地点、时刻及鱼讯。
- **四季物候**。本作的四个阶段依次是温和季、深冬、暑季、风暴季。温和季找日间岸芽和树边花粉，深冬找夜间冰镜与早晚长影，暑季找日间热岩与空地正午热浪，风暴季找日间岸边漂苇和早晚云隙。到现场点 **Verify seasonal sign**。每种现象每年记一次；以后年度可追加，手册并列显示日期、地点、天气、时刻及取证方式。

## 构建、回归与合并

源码 ZIP 中 `Emberwood/` 为完整游戏，根目录提供针对所交付原始工作树的补丁。可直接使用源码目录，也可在原工作树根目录执行 `git apply --check /path/to/Emberwood-four-instruments.patch`，成功后执行 `git apply` 加同一补丁路径。上传基线的 SHA-256 为 `bcf1c2bb77d3c23d7e49d317118c21b8f9f36430bcfdc241aca619510b7bea26`。

开发环境使用仓库声明的 Node 版本及 pnpm 10.26.1。进入工程根目录执行：

```sh
pnpm install --frozen-lockfile
pnpm typecheck
pnpm check
pnpm depcruise
pnpm validate:data
pnpm check:hygiene
pnpm test
pnpm test:simulation
pnpm build
pnpm check:production
pnpm check:bundle
pnpm exec playwright install chromium
pnpm exec playwright test omen- survival-frontier survival-keyboard-feedback adventure-journal
```

运行开发版使用 `pnpm --dir src/frontend dev`。生产构建输出到 `src/frontend/dist/`。专项规则测试入口为 `node tests/run-unit-tests.mjs tests/omenSurvey.test.js tests/omenExpedition.test.js`。

调试时打开 `/survival.html?omenDebug=1`。在开发者控制台调用 `window.emberwoodSurvey.snapshot()` 可读取当前世界的独立快照，含古仪、坐标、采样、事件、奖励和年份记录；`walkable(x,y)` 可核对调查路线。正常游戏界面按玩家调查进度显示线索。

## 来源与许可

| 资料 | 在《余烬林》中的用法 |
| --- | --- |
| [Minecraft · Trail ruins](https://www.minecraft.net/en-us/article/trail-ruins) | 从露出地面的残碑开始，在现场核对迹象后发掘 |
| [TerraFirmaCraft 作者勘探指南](https://terrafirmacraft.github.io/Field-Guide/18/en_us/mechanics/prospecting.html) · [源码](https://github.com/TerraFirmaCraft/TerraFirmaCraft) | 用多个位置的信号强弱判断矿体方位；在本作为铜珠与三点测震 |
| [Stardew Valley Wiki · Island Field Office](https://stardewvalleywiki.com/Island_Field_Office) | 将来自不同调查和工艺的部件组装为陈列品，并用新发现改变外观 |
| [Don't Starve Together · Antlion](https://dontstarve.wiki.gg/wiki/Ant_lion) | 借鉴季节危险和事先应对的关系，设计预兆、准备、结果三个可恢复阶段 |
| [Pathoschild · Data Layers 作者说明](https://github.com/Pathoschild/StardewMods/blob/develop/DataLayers/docs/README.md) | 用格线把影响范围画回地图，另用方框和交叉标记区分有效与遮挡 |

占辞沿用用户提供的 FourOmens 2.1 数据中全部 32 个 ID、吉凶、等级、标签、古籍短引及出处链接。英文名称和现场指引按本作重写。古籍链接随记录保存在 `src/frontend/src/data/omenReadings.json`；点仪器上的 **Read the source text** 可核对原典。以上游戏及开源项目仅用于研究机制。新增像素图形由本作 Canvas 现场绘制。工程沿用根目录 MIT 许可及原项目资源署名，原始授权文本见 `LICENSE`。

## 验收记录

- 以 Node 24.22.3、仓库指定的 pnpm 10.26.1 在全新目录安装锁定依赖，构建两个生产入口。仓库的类型检查、Biome、模块依赖、数据校验、代码卫生、生产入口和包体预算检查均通过。
- 503 项仓库及扩展单元测试、8 项模拟通过。专项覆盖四种独立取证方式、真假碑、冷却、定力、一次性收益、六种共鸣、两种燥风准备、八条物候跨年记录和冰钓委托回忆。用五组真实种子核对遗址在区块淘汰、重新载入后的稳定性。
- 祭品概率实验对 700 个种子分别进行普通、火系及水木系地脉重问。三组分别抽到 510、604、442 次含采矿标签的占辞，吉兆分别为 358、286、362 次。多标签占辞可同时受多个偏向影响。
- Chromium 实际启动生产版。首条远征通过键盘步行、三次现场采样、验碑、拓印和回营陈列完成；刷新后再次检视成功。燥风专项通过校准存档时钟进入第二、第三天，执行收种、通路结算和重载防重领。旧档用例涵盖缺少古仪字段和已发布第三代世界。
- 四仪轮廓在真实 Canvas 上按铜色和青色像素核对。并排陈列的截图来自专用存档样本，位于源码包 `docs/art/four-instruments-camp.png`。普通玩家仍从一级建造。年度回访和所有稀有占辞组合主要由规则测试覆盖；触屏真机、各浏览器长期性能和每种占辞的人工平衡体验尚待实机验证。
- 生存世界和奖励属于本机单人存档。本次验收使用单客户端；工程没有同一生存世界的多人会话。

本次定向生产浏览器回归 **15/15** 通过，其中 4 项覆盖新增内容，11 项覆盖冒险手册、旧世界、流式地形、起始物资和键盘操作。仓库原有开发冒烟另有 **2/2** 通过。Knip 死代码检查通过。原始快照首次基线运行中，已有流场耗时用例一次测得 1.068 毫秒并越过门限；交付版本完整单测复跑通过，未调整该门限。
