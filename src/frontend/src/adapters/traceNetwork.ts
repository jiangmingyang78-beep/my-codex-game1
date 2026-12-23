import bank from "@/data/traceGraph/bank.json";
import camp from "@/data/traceGraph/camp.json";
import cellar from "@/data/traceGraph/cellar.json";
import type { traceSnapshot } from "@/timeline/projections/traceGraph";
import { traceArt } from "./traceArt";
import { type Fact, type traceDetails, traceRules } from "./traceDetails";

type Point = { x: number; y: number };
type Tile = Point & { button: HTMLButtonElement; fact: Fact };

// Connect through the gutter between adjacent era columns. Dashes group
// related records without arrows or a claim that the player saw the effect.
function connector(ctx: CanvasRenderingContext2D, from: Point, to: Point) {
  const x = 50 + 100 * from.x;
  const y = 40 + 80 * from.y;
  const endX = 50 + 100 * to.x;
  const endY = 40 + 80 * to.y;
  const bend = (x + endX) / 2;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(bend, y);
  ctx.lineTo(bend, endY);
  ctx.lineTo(endX, endY);
  ctx.stroke();
}

export function traceNetwork(
  snapshot: ReturnType<typeof traceSnapshot>,
  details: ReturnType<typeof traceDetails>,
  lang: "en" | "zh",
  onSelect: (index: number, fact: Fact) => void,
) {
  const t = (en: string, zh: string) => (lang === "zh" ? zh : en);
  const area = document.createElement("section");
  area.className = "trace-network";
  const heads = document.createElement("div");
  heads.className = "trace-columns";
  const grid = document.createElement("div");
  grid.className = "trace-map";
  const canvas = document.createElement("canvas");
  canvas.width = 300;
  canvas.height = 240;
  canvas.setAttribute("aria-hidden", "true");
  grid.append(canvas);
  const info = document.createElement("output");
  info.setAttribute("aria-live", "polite");
  const caption = document.createElement("p");
  caption.textContent = t(
    "Dashed lines group related notes. Deer tracks are separate.",
    "虚线连接相关笔记。鹿迹单独记录。",
  );
  const hints = document.createElement("div");
  hints.className = "trace-hints";
  area.append(heads, grid, info, hints, caption);
  const eras = [t("Past", "过去"), t("Present", "现在"), t("Future", "未来")];
  const rows = { ...cellar.mapRows, ...camp.mapRows, ...bank.mapRows };
  const rules = traceRules();
  const tiles: Tile[] = [];
  const f = snapshot.facts;
  area.dataset.channel = f.visit.channel ?? "unknown";
  function select(tile: Tile) {
    for (const item of tiles)
      item.button.setAttribute("aria-pressed", String(item === tile));
    info.textContent = details.describe(tile.fact);
    if (!details.isActive(tile.fact)) onSelect(tile.x, tile.fact);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, 300, 240);
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 3]);
    // Visual links group notes. Only show the repair link for a later
    // flowing observation, never for an earlier or dry visit.
    for (const target of tiles) {
      const { fact } = target;
      const rule = rules[fact.id];
      if (!("from" in rule)) continue;
      if (
        fact === f.visit &&
        !(
          f.visit.channel === "wet" &&
          f.visit.status === "recorded" &&
          f.repair.status === "recorded" &&
          f.repair.evidenceSeq < f.visit.evidenceSeq
        )
      )
        continue;
      const source = tiles.find((item) => item.fact.id === rule.from);
      if (!source) throw new Error("Missing trace source");
      ctx.strokeStyle =
        tile === source || tile === target ? "#f3c27b" : "#84a7c2";
      connector(ctx, source, target);
    }
  }
  for (const [x, group] of details.groups.entries()) {
    const heading = document.createElement("strong");
    heading.append(traceArt(snapshot.nodes[x].id), eras[x]);
    heads.append(heading);
    for (const [fact, en, zh] of group) {
      const y = rows[fact.id];
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.traceId = fact.id;
      button.style.gridArea = `${y + 1} / ${x + 1}`;
      const state = document.createElement("small");
      state.textContent = details.statusOf(fact);
      button.append(t(en, zh), state);
      button.setAttribute(
        "aria-label",
        [eras[x], t(en, zh), state.textContent].join(" · "),
      );
      button.dataset.kind =
        fact.kind === "actionable"
          ? fact.available
            ? "available"
            : "unknown"
          : fact.status;
      const tile = { button, x, y, fact };
      tiles.push(tile);
      button.onclick = () => select(tile);
      button.onkeydown = (event) => {
        const dx =
          Number(event.key === "ArrowRight") -
          Number(event.key === "ArrowLeft");
        const dy =
          Number(event.key === "ArrowDown") - Number(event.key === "ArrowUp");
        if (!dx && !dy) return;
        event.preventDefault();
        const next = tiles.find((pos) => pos.x === x + dx && pos.y === y + dy);
        if (next) {
          next.button.focus();
          select(next);
        }
      };
    }
  }
  tiles.sort((a, b) => a.y - b.y || a.x - b.x);
  grid.append(...tiles.map((i) => i.button));
  function show() {
    const active = tiles.find((tile) => tile.fact === details.current());
    if (!active) throw new Error("Missing trace selection");
    select(active);
    details.moveHints(hints);
    active.button.scrollIntoView({ block: "nearest" });
  }
  return { area, show };
}
