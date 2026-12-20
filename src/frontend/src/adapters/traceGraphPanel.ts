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
  panel.className = "trace-graph";
  panel.setAttribute("aria-labelledby", "trace-graph-title");
  const style = document.createElement("style");
  style.textContent = `
    dialog.trace-graph[open] { display:flex;flex-direction:column }
    dialog.trace-graph::backdrop { background:rgb(6 10 22 / 65%) }
    .trace-graph button[data-status] { background:oklch(16% .035 265);border:2px solid var(--edge) }
    .trace-graph button:focus-visible { outline:2px solid currentColor;outline-offset:2px }
    .trace-graph button[data-status="undiscovered"] { border-style:dashed }
    .trace-graph button[data-status="rumor"] { border-color:oklch(64% .065 238) }
    .trace-graph button[data-status="witnessed"] { border-color:var(--frost) }
    .trace-graph button[aria-pressed="true"] { background:oklch(30% .045 262) }
  `;
  panel.style.cssText = `
    --frost:oklch(82% .07 230); --edge:oklch(46% .06 245);
    background:oklch(21% .042 262);color:oklch(93% .02 85);
    border:2px solid var(--edge);padding:0;width:min(360px,92vw);
    max-height:90dvh;overflow:hidden;box-sizing:border-box;
    margin:auto 12px auto auto;font:14px/1.5 system-ui;text-align:left`;
  const header = document.createElement("header");
  header.style.cssText =
    "display:flex;align-items:center;justify-content:space-between;flex:none;margin:0;padding:8px 16px;border-bottom:1px solid var(--edge)";
  const heading = document.createElement("h2");
  heading.id = "trace-graph-title";
  heading.style.cssText = "margin:0;font:600 16px/1.5 system-ui";
  heading.textContent = traceGraphTitle();
  const close = document.createElement("button");
  close.type = "button";
  close.textContent = { en: "Close", zh: "关闭" }[language];
  close.style.cssText =
    "min-height:40px;color:var(--frost);background:none;border:0;font:inherit;cursor:pointer;padding:4px 8px";
  close.onclick = () => panel.close();
  panel.onclose = () => panel.remove();
  panel.onclick = (event) => {
    if (event.target !== panel) return;
    const { left, right, top, bottom } = panel.getBoundingClientRect();
    if (
      event.clientX < left ||
      event.clientX >= right ||
      event.clientY < top ||
      event.clientY >= bottom
    )
      panel.close();
  };
  header.append(heading, close);
  const content = document.createElement("div");
  content.style.cssText =
    "overflow:auto;overscroll-behavior:contain;min-height:0;padding:16px";
  const list = document.createElement("div");
  const detail = document.createElement("ul");
  detail.setAttribute("aria-live", "polite");
  detail.style.cssText = "margin:16px 0 0;padding-left:20px;list-style:disc";
  content.append(list, detail);
  panel.append(style, header, content);
  const nodes = traceGraph(journal);
  const buttons = nodes.map((node, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.status = node.status;
    button.style.cssText = `
      display:flex;align-items:center;justify-content:space-between;gap:8px;
      width:100%;min-height:44px;padding:8px;
      color:inherit;cursor:pointer;font:inherit`;
    const label = document.createElement("span");
    label.style.color = "var(--frost)";
    label.textContent = node.label[language];
    button.append(node.title[language], label);
    button.onclick = () => select(index);
    if (index) {
      const line = document.createElement("div");
      const linked =
        node.status === "witnessed" && nodes[index - 1].status === "witnessed";
      line.style.cssText = `margin-left:20px;border-left:2px ${linked ? "solid" : "dashed"} var(--edge);height:12px`;
      list.append(line);
    }
    list.append(button);
    return button;
  });
  function select(index: number) {
    for (const [i, button] of buttons.entries()) {
      button.setAttribute("aria-pressed", String(i === index));
    }
    detail.replaceChildren(
      ...nodes[index].notes.map((note) => {
        const item = document.createElement("li");
        item.textContent = note[language];
        return item;
      }),
    );
  }
  select(0);
  bar.append(panel);
  panel.showModal();
}
