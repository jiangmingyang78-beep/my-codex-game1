const en = {
  guide: "Old cellar · Ancient canal blueprint",
  inspect: "Take ancient canal blueprint",
  held: "Blueprint collected · Return to camp",
  recorded: "Old cellar · Blueprint collected",
  saved: "You traced the broken sluice. Repair the canal on the east bank.",
  saving: "Recording the blueprint…",
};
const zh: typeof en = {
  guide: "旧地窖 · 古代水渠图纸",
  inspect: "拾取古代水渠图纸",
  held: "已拾取图纸 · 返回营地",
  recorded: "旧地窖 · 已拾取图纸",
  saved: "你拓下了破损水闸的图样。回营地后可修复东岸水渠。",
  saving: "正在记录图纸…",
};
export const pastText = globalThis.document?.documentElement.lang.startsWith(
  "zh",
)
  ? zh
  : en;
