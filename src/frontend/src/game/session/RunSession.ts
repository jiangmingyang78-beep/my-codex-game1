import {
  type Command,
  EVT,
  type GameEvent,
  type MetaState,
  type RunState,
  type SaveResult,
  type StepRequest,
  type StorageLike,
  type Systems,
  applyRunEventsToMeta,
  createRun,
  getBrowserStorage,
  isHeroUnlocked,
  loadMeta,
  saveMeta,
} from "@/core";
import { clampStep } from "@/core/clock";
import { ReplayRunner } from "@/core/replayRunner";
import { prepareRunPopulation } from "@/core/run";
import { Simulation } from "@/core/simulation";
import { systemsForArena } from "@/core/systems";
import { contractArchive } from "@/systems/combat/difficultyContracts";
import { releasePopulation } from "@/systems/combat/spawnPopulation";
import { buildEternalHud } from "@/systems/eternal/eternalHud";
import type { EternalRecord } from "@/systems/eternal/eternalWorld";
import { devFrame } from "../runtime/frameDelta";
import { buildResultView } from "./resultView";
import {
  type IRunModeAdapter,
  type StartMode,
  createRunModeAdapter,
} from "./runModeAdapter";

export type { StartMode } from "./runModeAdapter";

/** What a rule call produced, for the scene to present (toasts, sounds, particles). */
export interface SessionOutput {
  events: GameEvent[];
  /** Camp-note ids unlocked by these events. */
  unlockedNotes: string[];
  unlockedHeroes: string[];
  unlockedCrossMode: string[];
  /** Result of an event-triggered autosave, excluding silent saves. */
  autosaved: Promise<SaveResult> | false;
}

const AUTOSAVE_EVENTS = new Set<string>([
  EVT.dusk,
  EVT.dawn,
  EVT.regionEntered,
  EVT.craftDone,
  EVT.campUpgraded,
  EVT.gateOpened,
  EVT.campLit,
  EVT.sealCollected,
]);

/** Owns one run: the core RunState, persistence, meta notes and run statistics. */
export class RunSession {
  readonly storage: StorageLike | null = getBrowserStorage();
  readonly meta: MetaState;
  /** Eternal Mode is a single-run mode: it never reads or writes the adventure save. */
  readonly eternal: boolean;
  readonly resumedFromSave: boolean;
  /** One-time player notice for a corrupt save or unavailable storage. */
  readonly startNotice: string | null;
  private readonly adapter: IRunModeAdapter;
  private readonly simulation: Simulation;
  readonly tape?: ReplayRunner;
  enemiesDefeated: number;
  lastCause: string | null = null;
  eternalRecord: EternalRecord | null = null;
  #eternalRecordUnsaved = false;

  constructor(
    mode: StartMode,
    heroId?: string,
    newRunSavedAt?: number | null,
    difficultyContractIds?: readonly string[],
  ) {
    this.adapter = createRunModeAdapter(mode);
    this.eternal = this.adapter.isEternal;
    const start = this.adapter.prepare(
      this.storage,
      newRunSavedAt,
      difficultyContractIds,
    );
    this.resumedFromSave = start.snapshot != null;
    this.startNotice = start.notice ?? null;
    this.meta = loadMeta(this.storage);
    const selected =
      heroId && isHeroUnlocked(this.meta, heroId) ? heroId : undefined;
    const state =
      start.snapshot ?? createRun({ ...start.config, heroId: selected });
    this.enemiesDefeated = contractArchive(state)?.kills ?? 0;
    const systems = systemsForArena(start.base, state.arenaSeed);
    if (start.snapshot) prepareRunPopulation(state, systems);
    this.adapter.initialize?.(state, systems);
    this.simulation = new Simulation(state, systems, this.adapter.afterStep);
    if (import.meta.env.DEV)
      this.tape = ReplayRunner.record(
        this.simulation,
        300,
        this.resumedFromSave,
      );
  }

  get state(): Readonly<RunState> {
    return this.simulation.state.view;
  }

  get sys(): Readonly<Systems> {
    return this.simulation.state.systems;
  }

  setPaused(paused: boolean): void {
    this.simulation.clock.setPaused(paused);
    if (paused) this.simulation.clearInput();
  }

  release(): void {
    releasePopulation(this.state);
  }

  get playing(): boolean {
    return this.state.status === "playing";
  }

  eternalHud() {
    return buildEternalHud(this.state, this.sys);
  }

  /** Advances game time. Callers never invoke this while paused, hidden or in a panel. */
  advance(
    sec: number,
    input: StepRequest["input"],
    commands: StepRequest["commands"],
    spawnView?: Systems["spawnView"],
  ): SessionOutput {
    this.simulation.state.systems.spawnView = spawnView;
    if (import.meta.env.DEV && devFrame.stepping) {
      this.simulation.queueInput(input ?? {}, commands);
      this.simulation.stepTicks(1);
    } else {
      this.simulation.advanceFrame(
        clampStep(sec, this.sys.data.balance),
        input,
        commands,
      );
    }
    if (
      import.meta.env.DEV &&
      (!Number.isFinite(this.state.hero.x) ||
        !Number.isFinite(this.state.hero.y))
    ) {
      throw new Error(
        `Invalid hero position: (${this.state.hero.x}, ${this.state.hero.y})`,
      );
    }
    return this.settle(this.simulation.state.drainEvents());
  }

  selectBoon(id: string) {
    return this.panel({ type: "boon", id });
  }

  craft(id: string, batch = false) {
    return this.panel({ type: batch ? "craftBatch" : "craft", id });
  }

  consumeItem(id: string) {
    return this.panel({ type: "use", id });
  }

  markRecipeRead(id: string) {
    return this.simulation.applyPanel({ type: "read", id }).ok;
  }

  loadout(command: Command) {
    return this.simulation.applyPanel(command);
  }

  debugCommand(cmd: Command) {
    const { ok } = this.simulation.applyPanel(cmd);
    return { ok, events: this.simulation.state.drainEvents() };
  }

  private panel(cmd: Command) {
    this.simulation.applyPanel(cmd);
    return this.settle(this.simulation.state.drainEvents());
  }

  /** Uses this run's own latest successful write as the next save revision. */
  async save(): Promise<SaveResult> {
    return (
      this.adapter.save?.(this.storage, this.state, this.sys) ?? {
        ok: false,
        reason: "run_ended",
      }
    );
  }

  private settle(events: GameEvent[]): SessionOutput {
    let wantSave = false;
    let silentSave = false;
    for (const e of events) {
      if (
        ((e.type === EVT.hit && e.payload.kind === "hurt") ||
          (e.type === EVT.itemUsed && this.state.hero.hp === 0)) &&
        e.payload.hp === 0 &&
        typeof e.payload.cause === "string"
      ) {
        this.lastCause = e.payload.cause;
      } else if (e.type === EVT.enemyDefeated) {
        this.enemiesDefeated++;
      } else if (AUTOSAVE_EVENTS.has(e.type)) {
        wantSave = true;
      } else if (e.type === EVT.saveDue) {
        silentSave = true;
      }
    }
    const { unlockedNotes, unlockedHeroes, unlockedCrossMode, changed } =
      applyRunEventsToMeta(this.meta, this.state, events, true);
    const ended = events.some((e) => e.type === EVT.runEnded);
    const result = ended
      ? this.adapter.recordResult?.(this.meta, this.state)
      : undefined;
    if (result) this.eternalRecord = result.record;
    if (changed || result?.changed)
      if (!saveMeta(this.storage, this.meta) && result?.changed)
        this.#eternalRecordUnsaved = true;
    let autosaved: SessionOutput["autosaved"] = false;
    if (ended) {
      this.adapter.clearSave?.(this.storage);
    } else if (wantSave || silentSave || changed) {
      const save = this.save();
      if (wantSave) autosaved = save;
    }
    return {
      events,
      unlockedNotes,
      unlockedHeroes,
      unlockedCrossMode,
      autosaved,
    };
  }

  result() {
    const view = buildResultView(this);
    if (this.#eternalRecordUnsaved)
      view.epilogue = "New record not saved. Check browser storage.";
    return view;
  }
}
