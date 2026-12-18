const en = {
  guide: "Old cellar · Ancient canal blueprint",
  inspect: "Take ancient canal blueprint",
  held: "Blueprint collected · Winter release marks · Return to camp",
  recorded: "Old cellar · Blueprint collected",
  saved: "The gate is welded shut. A newer channel leads to the mill.",
  saving: "Recording the blueprint…",
};
const zh: typeof en = {
  guide: "旧地窖 · 古代水渠图纸",
  inspect: "拾取古代水渠图纸",
  held: "已拾取图纸 · 图上刻痕标着冬季放水时节 · 返回营地",
  recorded: "旧地窖 · 已拾取图纸",
  saved: "闸门被焊死了。一条较新的渠沟通向磨坊。",
  saving: "正在记录图纸…",
};
export const pastText = globalThis.document?.documentElement.lang.startsWith(
  "zh",
)
  ? zh
  : en;
