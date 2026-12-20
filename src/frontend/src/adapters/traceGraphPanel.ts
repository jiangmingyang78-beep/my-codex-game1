import type { Journal } from "@/timeline/events";
import { traceGraph } from "@/timeline/projections/traceGraph";

function locale() {
  return document.documentElement.lang.startsWith("zh") ? "zh" : "en";
}

export function traceGraphTitle() {
  return { en: "Trace graph", zh: "痕迹图谱" }[locale()];
}

export function showTraceGraph(bar: HTMLElement, journal: Journal) {
  const language = locale();
  const panel = document.createElement("dialog");
  panel.setAttribute("aria-label", traceGraphTitle());
  panel.style.cssText = `
    --frost:oklch(82% .07 230); --edge:oklch(46% .06 245);
    background:oklch(21% .042 262);color:oklch(93% .02 85);
    border:2px solid var(--edge);padding:16px;width:min(360px,92vw);
    max-height:90dvh;overflow:auto;box-sizing:border-box;
    margin:auto 12px auto auto;font:14px/1.5 system-ui;text-align:left`;
  const heading = document.createElement("strong");
  heading.textContent = traceGraphTitle();
  const close = document.createElement("button");
  close.type = "button";
  close.textContent = { en: "Close", zh: "关闭" }[language];
  close.style.cssText =
    "float:right;color:var(--frost);background:none;border:0;font:inherit;cursor:pointer;padding:4px 8px";
  close.onclick = () => panel.close();
  panel.onclose = () => panel.remove();
  const list = document.createElement("div");
  list.style.cssText = "clear:both;padding-top:12px";
  const detail = document.createElement("p");
  detail.setAttribute("aria-live", "polite");
  detail.style.cssText = "margin:16px 0 0;min-height:4.5em";
  panel.append(close, heading, list, detail);
  const nodes = traceGraph(journal);
  const buttons = nodes.map((node, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.style.cssText = `
      display:flex;align-items:center;justify-content:space-between;gap:8px;
      width:100%;min-height:44px;padding:8px;background:oklch(16% .035 265);
      color:inherit;border:2px solid var(--edge);cursor:pointer;font:inherit`;
    const label = document.createElement("span");
    label.style.color = "var(--frost)";
    label.textContent = node.label[language];
    button.append(node.title[language], label);
    button.onclick = () => select(index);
    if (index) {
      const line = document.createElement("div");
      line.style.cssText =
        "margin-left:20px;border-left:2px solid var(--edge);height:12px";
      list.append(line);
    }
    list.append(button);
    return button;
  });
  function select(index: number) {
    for (const [i, button] of buttons.entries()) {
      button.setAttribute("aria-pressed", String(i === index));
      button.style.borderColor = i === index ? "var(--frost)" : "var(--edge)";
    }
    detail.textContent = nodes[index].notes
      .map((note) => note[language])
      .join(" ");
  }
  select(0);
  bar.append(panel);
  panel.showModal();
}
