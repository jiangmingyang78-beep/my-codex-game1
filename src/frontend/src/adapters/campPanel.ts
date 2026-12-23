import { graph, mechWeapon } from "@/core/features/flags";
import { wickItem } from "@/timeline/anchorHistory";
import type { Form } from "@/timeline/types";
import { campActions, campProgress, campReceipt } from "./campActions";
import { campText as c } from "./campText";
import type { Travel } from "./campTravel";
import { liveWorld } from "./liveWorld";
import type { Manifest } from "./storage/manifest";
import { showTraceGraph, traceGraphTitle } from "./traceGraphPanel";
import { worldText as t } from "./worldText";

function tokenName(id?: string) {
  if (!id) return c.empty;
  if (id === wickItem) return c.wick;
  if (id === "sluice_fragment") return c.fragment;
  if (id === "river_glass") return c.glass;
  return id;
}
function showCard(bar: HTMLElement, current: Manifest) {
  const summary = campReceipt(current);
  if (!summary) return;
  const card = document.createElement("details");
  card.dataset.receipt = summary.txId;
  card.style.cssText =
    "position:absolute;bottom:100%;left:0;max-width:100%;background:#102027f5;padding:8px 12px;border-left:3px solid #81c7bf;line-height:1.45";
  const heading = document.createElement("summary");
  heading.style.cursor = "pointer";
  heading.textContent = `${c.report} · ${summary.from === "past" ? t.past : t.future}`;
  card.append(heading);
  const token = summary.relic;
  const change =
    token?.action.kind === "transform"
      ? `${c.fragment} → ${tokenName(token.itemId)}`
      : token
        ? tokenName(token.itemId)
        : c.none;
  for (const [label, value] of [
    [c.knowledge, summary.knowledge ? c.plans : c.none],
    [
      c.echo,
      summary.echo
        ? c.damaged
        : summary.observation
          ? summary.restored
            ? c.flowing
            : c.dry
          : c.none,
    ],
    [c.change, change],
  ]) {
    const row = document.createElement("div");
    row.textContent = `${label} · ${value}`;
    card.append(row);
  }
  card.open = true;
  bar.append(card);
}

type Hero = Extract<Form, { era: "past" }>["heroId"];
type Button = (
  bar: HTMLElement,
  text: string,
  click: () => void,
) => HTMLButtonElement;
export function campPanel(
  bar: HTMLElement,
  heroes: { id: Hero; name: string }[],
  travel: Travel,
  action: Button,
) {
  const world = liveWorld;
  const camp = campActions;
  if (!world?.current || !camp) throw new Error("Missing camp binding");
  document.querySelector("main > header")?.after(bar);
  bar.style.width = "max-content";
  bar.style.maxWidth = "min(100%, 760px)";
  bar.style.boxSizing = "border-box";
  bar.style.borderTop = "2px solid #9f8761";
  const title = document.createElement("strong");
  title.title = c.sockets;
  title.textContent = c.title;
  const slot = document.createElement("span");
  const { slots, capacity } = world.current.relics;
  const held = Object.values(slots).map((item) => tokenName(item.itemId));
  slot.textContent = `${c.slot} ${held.length}/${capacity} · ${held.join(" · ") || c.empty}`;
  slot.style.color = "#9fdbd3";
  const feedback = document.createElement("output");
  feedback.style.color = "#ffdf98";
  const targets = document.createElement("div");
  targets.style.cssText =
    "display:flex;gap:6px;flex-wrap:wrap;justify-content:center;align-items:center";
  bar.append(title, slot, targets, feedback);
  showCard(bar, world.current);
  if (graph)
    action(bar, traceGraphTitle(), () =>
      showTraceGraph(bar, world.journal, camp.canRepairCanal()),
    );

  function refresh() {
    if (!world?.current || !camp) return;
    const progress = campProgress(world.current);
    targets.replaceChildren();
    async function build(project: "dais" | "canal") {
      if (!camp) return;
      const result = await camp.repair(project);
      feedback.textContent = c[result];
      if (result === project) refresh();
    }
    if (!progress.dais) {
      action(targets, c.repair, () => void build("dais"));
      return;
    }
    const select = document.createElement("select");
    select.setAttribute("aria-label", t.choose);
    select.style.cssText =
      "background:#20313a;color:inherit;font:inherit;padding:6px";
    for (const hero of heroes) select.add(new Option(hero.name, hero.id));
    targets.append(select);
    const depart: Travel = (target, destination) => {
      if (camp?.ready("dais")) travel(target, destination);
      else feedback.textContent = c.approach;
    };
    const hero = () =>
      ({
        era: "past",
        kind: "hero",
        heroId: heroes[select.selectedIndex].id,
      }) as const;
    action(targets, t.past, () => depart(hero())).disabled = !heroes.length;
    action(targets, t.brook, () => depart(hero(), "frozen_brook")).disabled =
      !heroes.length;
    action(targets, t.future, () => depart({ era: "future", kind: "deer" }));
    if (progress.plans) {
      action(targets, c.readPlans, () => {
        feedback.textContent = c.fieldNotes;
      });
    }
    if (progress.canal) targets.append(c.flowing);
    else {
      const started = world.current.events.some(
        (e) => e.kind === "present.route_started",
      );
      if (!started || !mechWeapon || !world.mechanisms)
        action(
          targets,
          started ? c.finish : c.works,
          () => void build("canal"),
        );
    }
    if (mechWeapon)
      world.mechanisms?.mechanismButtons(
        world,
        camp,
        targets,
        action,
        feedback,
        refresh,
      );
  }
  refresh();
}
