import { withSoundEffect } from "@/audio/audioRuntime";
import { playProceduralCue } from "@/audio/proceduralSounds";
import type { Journal } from "@/timeline/events";
import { traceSnapshot } from "@/timeline/projections/traceGraph";
import { traceArt } from "./traceArt";
import { type Fact, traceDetails } from "./traceDetails";
import { traceNetwork } from "./traceNetwork";

function locale() {
  return document.documentElement.lang.startsWith("zh") ? "zh" : "en";
}

export function traceGraphTitle() {
  return { en: "Trace graph", zh: "痕迹图谱" }[locale()];
}

let recordFeedback = true;

export function showTraceGraph(
  bar: HTMLElement,
  journal: Journal,
  canRepair = false,
) {
  const language = locale();
  const panel = document.createElement("dialog");
  panel.className = "trace-graph";
  panel.setAttribute("aria-labelledby", "trace-graph-title");
  const style = document.createElement("style");
  style.textContent = `
    dialog.trace-graph[open] {
      --frost:oklch(94% .025 230); --edge:oklch(50% .06 245);
      --coal:oklch(17% .035 265); --ember:oklch(83% .12 72);
      display:flex;flex-direction:column;box-sizing:border-box;
      color:oklch(94% .02 85);background:oklch(22% .04 260);
      border:2px solid var(--edge);padding:0;width:min(680px,94vw);
      max-height:94dvh;overflow:hidden;margin:auto;font:14px/1.45 system-ui;text-align:left
    }
    dialog.trace-graph::backdrop { background:rgb(6 10 22 / 75%) }
    .trace-graph header { display:flex;align-items:center;justify-content:space-between;
      padding:6px 16px;flex:none;margin:0;border-bottom:1px solid var(--edge);background:var(--coal) }
    .trace-graph h2,.trace-graph h3 {margin:0;font:600 17px/1.4 system-ui;color:var(--frost)}
    .trace-graph button {border-radius:0;background:var(--coal);border:1px solid var(--edge);min-height:44px;
      display:flex;align-items:center;justify-content:space-between;gap:8px;cursor:pointer;
      color:inherit;font:inherit;text-align:left;padding:6px 10px;transition:none}
    .trace-graph button:hover {background:oklch(23% .045 262)}
    .trace-graph button:focus-visible { outline:2px solid white;outline-offset:2px }
    .trace-graph .trace-body[hidden],.trace-graph .trace-network[hidden] {display:none}
    .trace-graph .trace-network {overflow:auto;min-height:0;padding:12px}
    .trace-graph .trace-columns,.trace-graph .trace-map {
      display:grid;grid-template-columns:repeat(3,minmax(0,1fr));text-align:center}
    .trace-graph .trace-columns {color:var(--frost);font-size:13px}
    .trace-graph .trace-columns strong {display:flex;align-items:center;justify-content:center;gap:10px;padding:4px}
    .trace-graph .trace-columns canvas {width:48px;height:32px}
    .trace-graph .trace-map {position:relative;grid-template-rows:repeat(3,80px)}
    .trace-graph .trace-map canvas {position:absolute;inset:0;width:100%;height:100%;max-height:none}
    .trace-graph [data-trace-id] {position:relative;flex-direction:column;justify-content:center;
      text-align:center;gap:1px;line-height:1.2;margin:8px 12px;padding:3px;overflow-wrap:anywhere;
      border:2px solid var(--frost);box-shadow:none}
    .trace-graph [data-trace-id][data-kind="unknown"] {border:2px dashed var(--edge)}
    .trace-graph [data-channel="dry"][data-status],
    .trace-graph [data-kind="reconstructed"],
    .trace-graph [data-channel="dry"] [data-trace-id="aq.obs.future_east_bank"][data-kind="recorded"] {border-color:oklch(76% .01 245)}
    .trace-graph [data-channel="wet"] [data-trace-id="aq.obs.future_east_bank"][data-kind="recorded"] {border-color:oklch(80% .09 165)}
    .trace-graph [data-trace-id][aria-pressed="true"] {box-shadow:inset 0 0 0 2px var(--ember);padding:3px}
    .trace-graph .trace-network output {display:block;position:sticky;bottom:0;z-index:1;padding:10px;background:var(--coal);min-height:42px}
    .trace-graph .trace-network p {font-size:12px}
    .trace-graph .trace-hints {display:flex;align-items:center;gap:10px;margin-top:6px}
    .trace-graph .trace-hints button {flex:none;color:var(--frost);padding:4px 8px}
    .trace-graph .trace-hints p {margin:0;font-size:13px}
    .trace-graph .trace-network {scroll-padding-bottom:76px}
    .trace-graph header h2 {margin-right:auto}
    .trace-graph header button+button {margin-left:6px}
    @media(max-width:460px) {
      .trace-graph .trace-network {padding:6px}
      .trace-graph .trace-map {grid-template-rows:repeat(3,98px)}
      .trace-graph .trace-columns strong {flex-direction:column;gap:2px}
      .trace-graph [data-trace-id] {font:12px/1.25 Arial,sans-serif;letter-spacing:-.25px;margin:7px 5px}
      .trace-graph button[data-trace-id] {padding:2px}
      .trace-graph header {padding:6px}
      .trace-graph header button {padding:4px;font-size:12px}
      .trace-graph header h2 {font-size:14px}
    }
    @media(prefers-reduced-motion:no-preference) {
      .trace-graph[data-motion] [data-kind="recorded"] small,
      .trace-graph[data-motion] [data-kind="recorded"] span {animation:trace-in .28s steps(4)}
    }
    .trace-graph .trace-body {display:grid;grid-template-columns:45% 1fr;align-items:start;gap:20px;
      padding:16px;min-height:0;overflow:auto;overscroll-behavior:contain}
    .trace-graph button[data-status] {border:2px solid var(--edge);padding:5px;width:100%;justify-content:start}
    .trace-graph button[data-status="undiscovered"] { border-style:dashed }
    .trace-graph button[data-status="rumor"] { border-color:var(--frost) }
    .trace-graph button[data-status="witnessed"][data-channel="wet"] { border-color:oklch(80% .09 165) }
    .trace-graph button[aria-pressed="true"] {background:oklch(22% .045 262);box-shadow:inset 4px 0 var(--ember);padding-left:10px}
    .trace-graph canvas {display:block;position:static;width:84px;height:56px;image-rendering:pixelated;pointer-events:none}
    .trace-graph small,.trace-graph [data-fact] span {display:block;color:var(--frost);font-size:12px}
    .trace-graph .trace-link {height:12px;width:20px;margin-left:46px;border-left:2px dashed var(--edge)}
    .trace-graph .trace-link:after {content:"";display:block;width:18px;height:6px;border-right:2px dashed var(--edge);border-top:2px dashed var(--edge);transform:translateY(5px)}
    .trace-graph .trace-details {min-width:0}
    .trace-graph .trace-heading {display:flex;align-items:center;justify-content:space-between;gap:4px}
    .trace-graph .trace-heading button {color:var(--frost);padding:4px 8px}
    @media(min-width:561px) and (max-height:420px) {
      .trace-graph .trace-body {padding:8px 14px}
      .trace-graph .trace-eras {position:sticky;top:0}
      .trace-graph canvas {width:66px;height:44px}
      .trace-graph [data-fact] {margin-top:3px}
      .trace-graph ul {margin:6px 0}
    }
    .trace-graph [data-fact] {width:100%;margin-top:6px}
    .trace-graph ul {margin:12px 0;padding:0;list-style:none}
    .trace-graph li+li {margin-top:6px}
    .trace-graph p {margin:8px 0 0;color:var(--frost)}
    .trace-graph p:empty {display:none}
    .trace-graph label {display:flex;align-items:center;min-height:44px;gap:6px;cursor:pointer;color:var(--frost);font-size:12px}
    .trace-graph input {width:16px;height:16px;accent-color:var(--frost)}
    @media(prefers-reduced-motion:no-preference) {
      .trace-graph[data-motion] [data-status="witnessed"] small {animation:trace-in .28s steps(4)}
      @keyframes trace-in {from {clip-path:inset(0 100% 0 0)} to {clip-path:inset(0)}}
    }
    @media(max-width:560px) {
      .trace-graph .trace-body {grid-template-columns:1fr;padding:12px;gap:12px}
      .trace-graph .trace-eras {display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}
      .trace-graph .trace-link {display:none}
      .trace-graph button[data-status] {flex-direction:column;text-align:center;font-size:12px;overflow-wrap:anywhere;padding:4px}
      .trace-graph canvas {width:60px;height:40px}
      .trace-graph small {font-size:12px}
    }`;
  const header = document.createElement("header");
  const heading = document.createElement("h2");
  heading.id = "trace-graph-title";
  heading.textContent = traceGraphTitle();
  const close = document.createElement("button");
  close.type = "button";
  close.textContent = { en: "Close", zh: "关闭" }[language];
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
  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.setAttribute("aria-expanded", "false");
  toggle.textContent = { en: "All 8 traces", zh: "全图 · 8 项" }[language];
  close.autofocus = true;
  header.append(heading, toggle, close);
  const content = document.createElement("div");
  content.className = "trace-body";
  const list = document.createElement("div");
  list.className = "trace-eras";
  const snapshot = traceSnapshot(journal, canRepair);
  const details = traceDetails(snapshot, language);
  const motion = document.createElement("label");
  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  checkbox.checked = recordFeedback;
  panel.toggleAttribute("data-motion", recordFeedback);
  checkbox.onchange = () => {
    recordFeedback = checkbox.checked;
    panel.toggleAttribute("data-motion", recordFeedback);
  };
  motion.append(
    checkbox,
    { en: "Record sound and animation", zh: "记录音效与动效" }[language],
  );
  // Only explicit activation of an existing record gets a brush stroke.
  // Focus, hints, view changes and reconstructed clues do not create entries.
  panel.addEventListener("keydown", (event) => {
    if (event.repeat && event.key === "Enter") event.preventDefault();
  });
  panel.addEventListener("click", (event) => {
    if (!recordFeedback || !(event.target instanceof Element)) return;
    const record = event.target.closest('button[data-kind="recorded"]');
    if (!record) return;
    withSoundEffect((context, output) => {
      playProceduralCue(context, output, "inkBrush", { gain: 0.55 });
    });
  });
  details.container.append(motion);
  content.append(list, details.container);
  panel.append(style, header, content);
  let network: ReturnType<typeof traceNetwork> | undefined;
  toggle.onclick = () => {
    if (!network) {
      network = traceNetwork(snapshot, details, language, select);
      network.area.id = "trace-network";
      panel.append(network.area);
      toggle.setAttribute("aria-controls", network.area.id);
    }
    const open = !content.hidden;
    content.hidden = open;
    network.area.hidden = !open;
    if (open) {
      network.area.append(motion);
      network.show();
    } else {
      details.container.append(motion);
      details.moveHints();
    }
    toggle.setAttribute("aria-expanded", String(open));
    toggle.textContent = (
      open
        ? { en: "By era", zh: "按时代" }
        : { en: "All 8 traces", zh: "全图 · 8 项" }
    )[language];
  };
  const buttons = snapshot.nodes.map((node, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.status = node.status;
    if (node.id === "bank")
      button.dataset.channel = snapshot.facts.visit.channel ?? "unknown";
    const text = document.createElement("span");
    const label = document.createElement("small");
    label.textContent = node.label[language];
    text.append(node.title[language], label);
    button.append(traceArt(node.id), text);
    button.onclick = () => select(index);
    button.onkeydown = (event) => {
      const step = (
        { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 } as Record<
          string,
          number
        >
      )[event.key];
      if (!step) return;
      event.preventDefault();
      const next = (index + step + buttons.length) % buttons.length;
      buttons[next].focus();
      select(next);
    };
    if (index) {
      const line = document.createElement("div");
      line.setAttribute("aria-hidden", "true");
      line.className = "trace-link";
      list.append(line);
    }
    list.append(button);
    return button;
  });
  function select(index: number, fact?: Fact) {
    for (const [i, button] of buttons.entries()) {
      button.setAttribute("aria-pressed", String(i === index));
    }
    details.select(index, fact);
    content.scrollTop = 0;
  }
  select(0);
  bar.append(panel);
  panel.showModal();
}
