import {
  type Command,
  EVT,
  type GameEvent,
  type RunState,
  type SaveResult,
  type StepRequest,
  type StorageLike,
  type Systems,
  createRun,
  getBrowserStorage,
  isHeroUnlocked,
} from "@/core";
import { clampStep } from "@/core/clock";
import { collectMetaRunUpdate } from "@/core/metaRunProgress";
import type { MetaLock } from "@/core/metaStorage";
import { ReplayRunner } from "@/core/replayRunner";
import { prepareRunPopulation } from "@/core/run";
import { Simulation } from "@/core/simulation";
import { systemsForArena } from "@/core/systems";
import { contractArchive } from "@/systems/combat/difficultyContracts";
import { releasePopulation } from "@/systems/combat/spawnPopulation";
import { buildEternalHud } from "@/systems/eternal/eternalHud";
import { devFrame } from "../runtime/frameDelta";
import { buildResultView } from "./resultView";
import { RunMetaSession, browserMetaLock } from "./runMetaSession";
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
  metaSaved?: Promise<boolean>;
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
  private readonly device: RunMetaSession;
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
  private cleared = false;

  constructor(
    mode: StartMode,
    heroId?: string,
    newRunSavedAt?: number | null,
    difficultyContractIds?: readonly string[],
    metaLock: MetaLock | undefined = browserMetaLock(),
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
    this.device = new RunMetaSession(this.storage, metaLock);
    const selected =
      heroId && isHeroUnlocked(this.meta, heroId) ? heroId : undefined;
    const state =
      start.snapshot ?? createRun({ ...start.config, heroId: selected });
    this.enemiesDefeated = contractArchive(state)?.kills ?? 0;
    const systems = systemsForArena(start.base, state.arenaSeed);
    if (start.snapshot) prepareRunPopulation(state, systems);
    this.adapter.initialize?.(state, systems);
    this.simulation = new Simulation(state, systems, this.adapter.afterStep);
    this.device.resume(state);
    if (import.meta.env.DEV)
      this.tape = ReplayRunner.record(
        this.simulation,
        300,
        this.resumedFromSave,
      );
  }

  get meta() {
    return this.device.meta;
  }

  get eternalRecord() {
    return this.device.record;
  }

  get metaUnsaved() {
    return this.device.unsaved;
  }

  async retryMeta() {
    const stored = await this.device.flush();
    if (stored && !this.playing) this.clearSave();
    return stored;
  }

  waitForMeta() {
    return this.device.result;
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

  private clearSave() {
    if (this.cleared) return;
    this.cleared = true;
    this.adapter.clearSave?.(this.storage);
  }

  /** Uses this run's own latest successful write as the next save revision. */
  async save(): Promise<SaveResult> {
    const device = this.retryMeta();
    if (!this.playing) await device;
    const result = await (this.adapter.save?.(
      this.storage,
      this.state,
      this.sys,
    ) ?? ({ ok: false, reason: "run_ended" } as const));
    return result.ok && !(await device)
      ? { ok: false, reason: "storage_error" }
      : result;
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
    const update = collectMetaRunUpdate(this.state, events);
    const ended = update?.bonus !== undefined;
    const score = ended ? this.adapter.resultScore?.(this.state) : undefined;
    const effects = update ? this.device.submit(update, score) : undefined;
    const unlockedNotes = effects?.unlockedNotes ?? [];
    const unlockedHeroes = effects?.unlockedHeroes ?? [];
    const unlockedCrossMode = effects?.unlockedCrossMode ?? [];
    const metaSaved = update ? this.device.result : undefined;
    let autosaved: SessionOutput["autosaved"] = false;
    if (ended) {
      void metaSaved?.then((ok) => {
        if (ok) this.clearSave();
      });
    } else if (wantSave || silentSave || effects?.changed) {
      const save = this.save();
      if (wantSave) autosaved = save;
    }
    return {
      events,
      unlockedNotes,
      unlockedHeroes,
      unlockedCrossMode,
      autosaved,
      metaSaved,
    };
  }

  result() {
    const view = buildResultView(this);
    if (this.device.recordUnsaved)
      view.epilogue = "New record not saved. Check browser storage.";
    else if (!this.eternal && this.device.unsaved)
      view.epilogue = "Device progress not saved. Check browser storage.";
    return view;
  }
}
