const en = {
  worlds: "Worlds",
  newWorld: "New world",
  continue: "Continue world",
  recover: "Recover saves",
  failed:
    "This world could not be opened. Keep a copy of its data or choose another world.",
  empty: "No confirmed world yet.",
  back: "Main menu",
  download: "Download recovery data",
  past: "Past",
  future: "Future · Deer",
  present: "Return to present",
  choose: "Choose a hero",
  retry: "Return to last checkpoint",
  saving: "Saving world…",
  saved: "World saved.",
  error: "World save failed. Reload the last checkpoint.",
};
const zh: typeof en = {
  worlds: "世界",
  newWorld: "新建世界",
  continue: "继续世界",
  recover: "恢复存档",
  failed: "无法打开这个世界。请保留数据副本或选择其他世界。",
  empty: "尚无已确认的世界。",
  back: "主菜单",
  download: "下载恢复数据",
  past: "过去",
  future: "未来 · 鹿",
  present: "回到现在",
  choose: "选择英雄",
  retry: "返回上一个检查点",
  saving: "正在保存世界…",
  saved: "世界已保存。",
  error: "保存失败，请重新载入上一个检查点。",
};
export const worldText = globalThis.document?.documentElement.lang.startsWith(
  "zh",
)
  ? zh
  : en;
