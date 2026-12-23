import type { SurvivalRunContext } from "@/survival/survivalRunContext";
import type { Command } from "@/timeline/types";
import type { LiveWorld } from "./liveWorld";
import type { Manifest } from "./storage/manifest";

type Project = "dais" | "canal";
const costs = { dais: { wood: 1 }, canal: { wood: 1, stone: 1 } };
const ids = { dais: "camp:dais", canal: "east:canal" };
export const cells = {
  dais: { x: 5, y: 14 },
  canal: { x: 9, y: 16 },
};

type Camp = Pick<
  SurvivalRunContext,
  "canReachCell" | "phase" | "stockCanPay" | "stockPay" | "serializeSave"
>;
type Session = Pick<
  LiveWorld,
  "current" | "worldId" | "save" | "frozen" | "presentDay" | "fail"
>;
export function campProgress(current: Pick<Manifest, "events">) {
  const { events } = current;
  return {
    dais: events.some((e) => e.kind === "present.dais_repaired"),
    canal: events.some(
      (e) =>
        e.kind === "present.landmark_built_or_repaired" &&
        e.landmark === "canal",
    ),
    plans: events.some(
      (e) =>
        e.kind === "past.knowledge_discovered" && e.knowledgeId === "sluice",
    ),
  };
}

export function createCampActions(run: Camp, live: Session) {
  let busy = false;
  function ready(project: Project) {
    return (
      !busy &&
      !live.frozen &&
      run.phase === "play" &&
      run.canReachCell(cells[project])
    );
  }
  function repairCost(
    project: Project,
  ): Record<string, number> | "approach" | "done" | "missingPlan" | "waiting" {
    if (!live.current || !ready(project)) return "approach";
    const progress = campProgress(live.current);
    if (progress[project]) return "done";
    if (project === "canal" && !progress.plans) return "missingPlan";
    const work =
      project === "canal" &&
      live.current.events.find((e) => e.kind === "present.route_started");
    if (work && live.presentDay <= work.presentDay) return "waiting";
    return work ? {} : costs[project];
  }
  function canRepairCanal() {
    const cost = repairCost("canal");
    return typeof cost !== "string" && run.stockCanPay(cost);
  }
  async function repair(project: Project) {
    const cost = repairCost(project);
    if (typeof cost === "string") return cost;
    const base = {
      commandId: ids[project],
      worldId: live.worldId,
      zone: "valley" as const,
      presentDay: live.presentDay,
    };
    const command: Command =
      project === "dais"
        ? { ...base, kind: "present.dais_repaired" }
        : {
            ...base,
            kind: "present.landmark_built_or_repaired",
            landmark: "canal",
            visualEcho: { canal: "restored" },
          };
    return publish(project, command, cost);
  }
  async function publish(
    project: Project,
    command: Command,
    cost: Record<string, number>,
  ) {
    if (!ready(project)) return "approach" as const;
    if (!run.stockCanPay(cost)) return "shortfall" as const;
    busy = true;
    let committed = false;
    let paid = false;
    try {
      run.stockPay(cost);
      paid = true;
      committed = await live.save(run.serializeSave(), [command]);
      return committed ? project : ("failed" as const);
    } catch (error) {
      live.fail(error);
      return "failed" as const;
    } finally {
      if (paid && !committed)
        run.stockPay(
          Object.fromEntries(Object.entries(cost).map(([key, n]) => [key, -n])),
        );
      busy = false;
    }
  }
  function fell(x: number, y: number) {
    if (live.frozen || !live.current) return;
    try {
      const presentDay = live.presentDay;
      const command: Command = {
        worldId: live.worldId,
        commandId: `fell:${x}:${y}:${live.current.cursor}`,
        zone: "valley",
        kind: "present.fell",
        presentDay,
        amount: 1,
      };
      void live.save(run.serializeSave(), [command]).catch(live.fail);
    } catch (error) {
      live.fail(error);
    }
  }
  return { ready, repair, canRepairCanal, fell, publish };
}

export let campActions: ReturnType<typeof createCampActions> | undefined;
export function bindCamp(run: Camp, live: Session) {
  campActions = createCampActions(run, live);
}

// Scope each card to a single, published excursion. Later repairs cannot rewrite it.
export function campReceipt(current: Pick<Manifest, "events" | "receipts">) {
  const receipt = current.receipts.at(-1);
  if (!receipt || receipt.request.route.targetForm.era !== "present") return;
  const { txId, route } = receipt.request;
  const end = current.events.findIndex(
    (e) => "request" in e && e.request.txId === txId,
  );
  const start = current.events
    .slice(0, end)
    .findLastIndex((e) => e.kind === "present.descent");
  if (end < 0 || start < 0) return;
  const trip = current.events.slice(start + 1, end);
  const discovered = trip.find((e) => e.kind === "past.knowledge_discovered");
  return {
    txId,
    from: route.activeForm.era,
    observation: trip.some(
      (e) => e.kind === "future.observe" && e.landmark === "canal",
    ),
    restored: current.events
      .slice(0, end)
      .some((e) => e.kind === "present.landmark_built_or_repaired"),
    knowledge: discovered?.knowledgeId,
    echo: discovered?.visualEcho.canal,
    relic: receipt.relic,
  };
}
