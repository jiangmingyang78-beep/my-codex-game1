import { bayTrail } from "../sim/backbay";
import { type Action, choosePlan, interact, step } from "../sim/commands";
import { advance } from "../sim/ecology";
import { startWithLegacy } from "../sim/legacy";
import { parseForestSave } from "../sim/save";
import {
  type Plan,
  type Point,
  type Trail,
  balance,
  freshForest,
  landmarks,
} from "../sim/state";
import { homeTrail, near, position, route, walkingRoute } from "../sim/terrain";

const saveKey = "emberwood:forest-edge:v1";
const noRoute =
  "No route reaches that tile. Try going around along the field path.";
const saved = "Progress saved on this device.";
const unavailable =
  "Local storage is unavailable. Progress is limited to this tab.";
const damaged =
  "The saved expedition could not be read. A fresh expedition is ready.";

function load() {
  let raw: string | null;
  try {
    raw = localStorage.getItem(saveKey);
  } catch {
    return { state: freshForest(), status: unavailable };
  }
  if (raw === null)
    return { state: freshForest(), status: "Progress saves automatically." };
  try {
    const state = parseForestSave(JSON.parse(raw));
    if (state) return { state, status: saved };
  } catch {
    return { state: freshForest(), status: damaged };
  }
  return { state: freshForest(), status: damaged };
}

export class ForestSession {
  private state;
  private status;
  private target: Point | null = null;
  private path: Point[] = [];
  private pathIndex = 0;
  private pendingPlan: Plan | null = null;
  private dirty = false;
  private listeners = new Set<() => void>();
  private snapshot;

  constructor() {
    const checkpoint = load();
    this.state = checkpoint.state;
    this.status = checkpoint.status;
    this.snapshot = this.makeSnapshot();
  }

  private makeSnapshot() {
    return {
      state: structuredClone(this.state),
      target: this.target,
      status: this.status,
    };
  }

  getSnapshot = () => this.snapshot;

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  private publish() {
    this.snapshot = this.makeSnapshot();
    for (const listener of this.listeners) listener();
  }

  flush = () => {
    const previous = this.status;
    this.writeSave();
    if (previous !== this.status) this.publish();
  };

  private writeSave() {
    if (!this.dirty) return;
    try {
      localStorage.setItem(saveKey, JSON.stringify(this.state));
      this.status = saved;
      this.dirty = false;
    } catch {
      this.status = unavailable;
    }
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

  private start(path: Point[] | null, plan: Plan | null = null) {
    this.stop();
    if (path === null) {
      this.state.last = noRoute;
      this.publish();
      return;
    }
    this.path = path;
    this.target = path.at(-1) ?? null;
    this.pendingPlan = plan;
    if (path.length === 0 && plan) {
      this.stop();
      this.finishPlan(plan);
    } else this.publish();
  }

  go(point: Point) {
    this.start(walkingRoute(this.state, point));
  }

  plan(plan: Plan) {
    if (this.state.water.chamber.visit) return;
    this.start(
      route(this.state, this.state.player, landmarks.board, false, true),
      plan,
    );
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
    if (manual) this.stop();
    const { x, y } = position(this.state);
    const delta = manual ?? { x: next.x - x, y: next.y - y };
    const result = step(this.state, delta);
    if (result !== "moved") {
      if (!manual && result === "blocked")
        this.state.last = "The route is blocked. Choose a new path.";
      this.stop();
      if (result === "retreated") this.commit(true);
      else this.publish();
      return;
    }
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
    advance(this.state, balance.nightTickMinutes);
    if (at !== position(this.state)) this.stop();
    this.commit();
  }

  inherit(kind: string, noteId: string) {
    const next = startWithLegacy(this.state, kind, noteId);
    if (!next) return false;
    try {
      localStorage.setItem(saveKey, JSON.stringify(next));
    } catch {
      this.status =
        "The inherited expedition could not be saved. Your current expedition is still open.";
      this.publish();
      return false;
    }
    this.stop();
    this.state = next;
    this.status = saved;
    this.dirty = false;
    this.publish();
    return true;
  }

  reset() {
    this.stop();
    this.state = freshForest();
    this.commit(true);
  }
}
