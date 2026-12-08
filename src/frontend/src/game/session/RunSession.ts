import {
  EVT,
  type GameEvent,
  type HudModel,
  type MetaState,
  type RunState,
  type SaveResult,
  type StepRequest,
  type StorageLike,
  type Systems,
  applyRunEventsToMeta,
  buildHudModel,
  createRun,
  getBrowserStorage,
  isHeroUnlocked,
  loadMeta,
  saveMeta,
} from "@/core";
import { clampStep } from "@/core/clock";
import { prepareRunPopulation } from "@/core/run";
import { Simulation } from "@/core/simulation";
import { systemsForArena } from "@/core/systems";
import { consumeItem, craft as craftRecipe } from "@/systems";
import { chooseAdventureBoon } from "@/systems/combat/adventureBoonRewards";
import { contractArchive } from "@/systems/combat/difficultyContracts";
import { releasePopulation } from "@/systems/combat/spawnPopulation";
import type { EternalRecord } from "@/systems/eternal/eternalWorld";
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
  enemiesDefeated: number;
  lastCause: string | null = null;
  eternalRecord: EternalRecord | null = null;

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

  hud(): HudModel {
    const hud = buildHudModel(this.state, this.sys);
    return this.adapter.patchHud?.(hud, this.state, this.sys) ?? hud;
  }

  /** Advances game time. Callers never invoke this while paused, hidden or in a panel. */
  advance(
    sec: number,
    input: StepRequest["input"],
    commands: StepRequest["commands"],
    spawnView?: Systems["spawnView"],
  ): SessionOutput {
    this.simulation.state.systems.spawnView = spawnView;
    this.simulation.advanceFrame(
      clampStep(sec, this.sys.data.balance),
      input,
      commands,
    );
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

  selectBoon(id: string): SessionOutput {
    return this.apply((state, sys) => chooseAdventureBoon(state, sys, id));
  }

  craft(recipeId: string, batch = false): SessionOutput {
    return this.apply(
      (state, sys) => craftRecipe(state, sys, recipeId, batch).events,
    );
  }

  consumeItem(itemId: string): SessionOutput {
    return this.apply((state, sys) => consumeItem(state, sys, itemId).events);
  }

  markRecipeRead(id: string): boolean {
    return this.state.unreadRecipeIds.delete(id);
  }

  private apply(
    update: (state: RunState, sys: Systems) => GameEvent[],
  ): SessionOutput {
    this.simulation.state.apply(update);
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
      applyRunEventsToMeta(this.meta, this.state, events);
    const ended = events.some((e) => e.type === EVT.runEnded);
    const result = ended
      ? this.adapter.recordResult?.(this.meta, this.state)
      : undefined;
    if (result) this.eternalRecord = result.record;
    if (changed || result?.changed) saveMeta(this.storage, this.meta);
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
    return buildResultView(this);
  }
}
