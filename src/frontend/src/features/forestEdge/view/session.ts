import {
  eastProjection,
  observeCanal,
  readFuture,
} from "@/adapters/futureAdapter";
import { liveWorld } from "@/adapters/liveWorld";
import { worldText } from "@/adapters/worldText";
import type { Command } from "@/timeline/types";
import { bayTrail } from "../sim/backbay";
import { type Action, choosePlan, interact, step } from "../sim/commands";
import { deerPath } from "../sim/deer";
import { advance } from "../sim/ecology";
import { startWithLegacy } from "../sim/legacy";
import { floodedShoalNotice } from "../sim/shoalGuide";
import {
  type ForestState,
  type Plan,
  type Point,
  type Trail,
  balance,
  freshForest,
  landmarks,
} from "../sim/state";
import { homeTrail, near, position, route, walkingRoute } from "../sim/terrain";
import { deerText } from "./deerText";
import { openForestCheckpoint, saveConflict, saved } from "./forestCheckpoint";
import { loggingRoute } from "./loggingArrival";
import { floodedCrossingNotice } from "./walkNotice";

const noRoute =
  "No route reaches that tile. Try going around along the field path.";

export class ForestSession {
  readonly east =
    liveWorld?.form.kind === "deer"
      ? eastProjection(liveWorld.journal, liveWorld.presentDay)
      : null;
  private observing = false;
  private recording = false;
  private running = false;
  private state;
  private status;
  private target: Point | null = null;
  private path: Point[] = [];
  private pathIndex = 0;
  private pendingPlan: Plan | null = null;
  private dirty = false;
  private saving?: Promise<boolean>;
  private listeners = new Set<() => void>();
  private snapshot;
  private readonly writeCheckpoint;

  constructor() {
    const world = liveWorld;
    const checkpoint = world?.raw
      ? {
          state: readFuture(world.raw),
          status: saved,
          write: (state: ForestState, commands?: Command[]) => {
            if (world.frozen) return saveConflict;
            const task = world.save(JSON.stringify(state), commands);
            if (commands) this.recording = true;
            this.saving = task;
            void task.then((ok) => {
              if (commands) this.recording = false;
              if (this.saving !== task) return;
              this.saving = undefined;
              this.status = ok ? saved : worldText.error;
              this.publish(this.snapshot.state);
            });
            return saved;
          },
        }
      : openForestCheckpoint();
    this.writeCheckpoint = checkpoint.write;
    this.state = checkpoint.state;
    this.status = checkpoint.status;
    this.snapshot = this.makeSnapshot();
  }

  private makeSnapshot(state = structuredClone(this.state)) {
    return {
      state,
      target: this.target,
      pendingPlan: this.pendingPlan,
      running: this.running,
      observing: this.observing,
      status: this.saving ? worldText.saving : this.status,
    };
  }

  getSnapshot = () => this.snapshot;

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  };

  private publish(detachedState?: ForestState) {
    this.snapshot = this.makeSnapshot(detachedState);
    for (const listener of this.listeners) listener();
  }

  flush = () => {
    if (liveWorld?.frozen) return;
    const previous = this.status;
    this.writeSave();
    if (this.saving || previous !== this.status)
      this.publish(this.snapshot.state);
  };

  private writeSave(commands?: Command[]) {
    if (!this.dirty && !commands) return;
    this.status = this.writeCheckpoint(this.state, commands);
    if (this.status === saved) this.dirty = false;
  }

  private commit(saveNow = false) {
    this.dirty = true;
    if (saveNow) this.writeSave();
    this.publish();
  }

  private stop() {
    this.path = [];
    this.pathIndex = 0;
    this.target = null;
    this.pendingPlan = null;
  }

  private start(
    path: Point[] | null,
    plan: Plan | null = null,
    notice?: string,
  ) {
    this.stop();
    if (path === null) {
      this.state.last = notice ?? noRoute;
      this.publish();
      return;
    }
    this.path = path;
    this.target = path.at(-1) ?? null;
    this.pendingPlan = plan;
    if (path.length === 0 && plan) {
      this.stop();
      this.finishPlan(plan);
    } else if (notice !== undefined && notice !== this.state.last) {
      this.state.last = notice;
      this.publish();
    } else {
      // Scheduling only changes the destination, not the live expedition.
      this.publish(this.snapshot.state);
    }
  }

  toggleRun() {
    this.running = !this.running;
    this.publish(this.snapshot.state);
  }

  observe() {
    // Walking with the trail overlay on must never record the canal.
    if (!liveWorld || this.recording) return;
    const commands = observeCanal(liveWorld.journal, this.state);
    this.observing = commands.length > 0 || !this.observing;
    if (commands.length) this.writeSave(commands);
    this.publish(this.snapshot.state);
  }

  rest() {
    if (!this.east) return;
    this.stop();
    const until = this.state.night ? balance.dayEnd : balance.dusk;
    advance(this.state, until - this.state.minute, true);
    this.commit(true);
  }

  go(point: Point) {
    if (this.east) {
      const path = deerPath(this.state, point);
      this.start(path, null, path ? undefined : deerText.blocked);
      return;
    }
    const notice = floodedShoalNotice(this.state, point);
    this.start(walkingRoute(this.state, point), null, notice);
  }

  plan(plan: Plan) {
    if (this.state.water.chamber.visit) return;
    this.start(loggingRoute(this.state), plan);
  }

  private finishPlan(plan: Plan) {
    if (choosePlan(this.state, plan)) this.commit(true);
    else {
      this.state.last = this.state.night
        ? "It is too dark to log. Return to the stump after dawn."
        : "This logging plan is already marked.";
      this.publish();
    }
  }

  returnHome(trail: Trail) {
    if (!near(this.state, landmarks.lookout)) return;
    const toLookout = route(this.state, this.state.player, landmarks.lookout);
    const home = homeTrail(this.state, trail);
    this.start(toLookout && home ? [...toLookout, ...home.slice(1)] : null);
  }

  returnFromBay(trail: "shortcut" | "detour") {
    this.start(bayTrail(this.state, trail));
  }

  walk(manual?: Point) {
    const next = this.path[this.pathIndex];
    if (!manual && !next) return;
    const hadTarget = this.target !== null;
    if (manual) this.stop();
    const { x, y } = position(this.state);
    const delta = manual ?? { x: next.x - x, y: next.y - y };
    const result = step(this.state, delta, !!this.east);
    if (result !== "moved") {
      if (result === "blocked") {
        const notice = manual
          ? floodedCrossingNotice(this.state, {
              x: x + delta.x,
              y: y + delta.y,
            })
          : "The route is blocked. Choose a new path.";
        if (manual && !hadTarget && (!notice || notice === this.state.last))
          return;
        if (notice) this.state.last = notice;
      }
      this.stop();
      if (result === "retreated") this.commit(true);
      else this.publish();
      return;
    }
    if (this.east && this.state.last === deerText.blocked) this.state.last = "";
    this.pathIndex++;
    if (this.pathIndex < this.path.length) {
      this.commit();
      return;
    }
    const plan = this.pendingPlan;
    this.stop();
    this.dirty = true;
    if (plan) this.finishPlan(plan);
    else this.publish();
  }

  act(action: Action) {
    if (!interact(this.state, action)) return;
    this.stop();
    this.commit(true);
  }

  tickNight() {
    if (!this.state.night) return;
    const at = position(this.state);
    advance(this.state, balance.nightTickMinutes, !!this.east);
    if (at !== position(this.state)) this.stop();
    this.commit();
  }

  private replaceExpedition(next: ForestState, saveFailure: string) {
    const result = this.writeCheckpoint(next);
    if (result !== saved) {
      this.status = result === saveConflict ? result : saveFailure;
      this.publish(this.snapshot.state);
      return false;
    }
    this.stop();
    this.state = next;
    this.status = saved;
    this.dirty = false;
    this.publish();
    return true;
  }

  inherit(kind: string, noteId: string) {
    const next = startWithLegacy(this.state, kind, noteId);
    return next
      ? this.replaceExpedition(
          next,
          "The inherited expedition could not be saved. Your current expedition is still open.",
        )
      : false;
  }

  reset() {
    this.replaceExpedition(
      freshForest(),
      "Could not save a new expedition. Your current expedition is still open.",
    );
  }
}
