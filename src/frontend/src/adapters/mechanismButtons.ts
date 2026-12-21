import { createWorldContent } from "@/core/features/flags";
import { wickItem } from "@/timeline/anchorHistory";
import type { createCampActions } from "./campActions";
import { type Choice, campChoice, opportunities } from "./campMechanisms";
import { campText } from "./campText";
import type { LiveWorld } from "./liveWorld";
import { token } from "./storage/lock";
import type { Manifest } from "./storage/manifest";
import { listen } from "./woodBell";

function text(en: string, zh: string) {
  return document.documentElement.lang.startsWith("zh") ? zh : en;
}
export function wickLabel(id: string) {
  return id === wickItem ? text("Ember wick", "余烬灯芯") : "";
}
export function socketLabel(current: Manifest, name: (id?: string) => string) {
  const { slots, capacity } = current.relics;
  const held = Object.values(slots).map((item) => name(item.itemId));
  return `${campText.slot} ${held.length}/${capacity} · ${held.join(" · ") || campText.empty}`;
}

export function mechanismButtons(
  live: LiveWorld,
  camp: ReturnType<typeof createCampActions>,
  targets: HTMLElement,
  action: (
    bar: HTMLElement,
    label: string,
    run: () => void,
  ) => HTMLButtonElement,
  feedback: HTMLElement,
  refresh: () => void,
) {
  if (!live.current) return;
  const { route, started, receipt, confirmed } = opportunities(live.current);
  async function choose(choice: Choice) {
    if (!live.current) return;
    const job = campChoice(
      live.current,
      live.worldId,
      live.presentDay,
      choice,
      token(),
    );
    if (!job) {
      feedback.textContent = text(
        "Check again next camp day.",
        "下一个营地日再查看。",
      );
      return;
    }
    const site = choice === "route" || choice === "finish" ? "canal" : "dais";
    const result = await camp.publish(site, job.command, job.cost);
    if (result !== site) feedback.textContent = campText[result];
    else {
      feedback.textContent =
        choice === "finish" ? campText.canal : text("Recorded.", "已记录。");
      refresh();
    }
  }
  if (!live.current.events.some((e) => e.kind === "past.knowledge_discovered"))
    return;
  if (
    !live.current.events.some(
      (e) => e.kind === "present.landmark_built_or_repaired",
    )
  ) {
    if (started)
      action(
        targets,
        text("Finish channel · next day", "次日完工 · 水渠"),
        () => void choose("finish"),
      );
    else if (route)
      action(
        targets,
        text("Old channel · 1 wood · +1 day", "顺古道 · 木材 1 · 多 1 天"),
        () => void choose("route"),
      );
  }
  if (receipt && !confirmed)
    action(
      targets,
      text("Confirm beacon wick", "确认灯芯回响"),
      () => void choose("confirm"),
    );
  const preview = document.createElement("div");
  const bell = action(
    targets,
    text("Wood bell · Root ring", "听木铃 · 护根石圈"),
    () => {
      if (preview.isConnected) {
        preview.remove();
        bell.setAttribute("aria-expanded", "false");
        return;
      }
      const sites = listen(
        createWorldContent(live)(live.journal),
        live.journal,
        live.presentDay,
        live.current?.shards.forest ? live.readForest?.() : undefined,
      );
      if (!sites) return;
      preview.replaceChildren();
      const rings = document.createElementNS(
        "http://www.w3.org/2000/svg",
        "svg",
      );
      rings.setAttribute("width", "42");
      rings.setAttribute("viewBox", "0 0 42 42");
      rings.setAttribute("aria-hidden", "true");
      for (const [index, color] of [
        "#96cced",
        "#e9ae78",
        "#94cbb8",
      ].entries()) {
        const ring = document.createElementNS(rings.namespaceURI, "circle");
        ring.setAttribute("cx", "21");
        ring.setAttribute("cy", "21");
        ring.setAttribute("r", String(6 + index * 6));
        ring.setAttribute("stroke", color);
        ring.setAttribute("fill", "none");
        rings.append(ring);
      }
      preview.append(
        rings,
        text("Replant once today · herd paths", "今日补种一处 · 鹿群路径"),
      );
      for (const site of sites) {
        const label =
          site.zone === "valley"
            ? text("Valley", "谷地")
            : text("Ridge", "山脊");
        const path = site.open
          ? text("east gap", "东侧林隙")
          : text("west meadow", "西侧草地");
        const row = document.createElement("div");
        const trace = document.createElementNS(
          "http://www.w3.org/2000/svg",
          "svg",
        );
        trace.setAttribute("viewBox", "0 0 38 24");
        trace.setAttribute("width", "76");
        trace.setAttribute("aria-hidden", "true");
        const line = document.createElementNS(trace.namespaceURI, "polyline");
        line.setAttribute(
          "points",
          site.path.map((p) => `${p.x},${p.y}`).join(" "),
        );
        line.setAttribute("stroke", "#a1caca");
        line.setAttribute("fill", "none");
        trace.append(line);
        row.append(trace);
        action(row, `${label} · ${path}`, () => void choose(site.zone));
        preview.append(row);
      }
      targets.append(preview);
      bell.setAttribute("aria-expanded", "true");
    },
  );
  bell.setAttribute("aria-expanded", "false");
}
