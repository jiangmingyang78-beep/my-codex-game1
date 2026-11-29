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
  clearRun,
  createRun,
  getBrowserStorage,
  getSystems,
  isHeroUnlocked,
  loadMeta,
  loadRun,
  saveMeta,
  saveRun,
  step,
} from "@/core";
import { systemsForArena } from "@/core/systems";
import { consumeItem, craft as craftRecipe } from "@/systems";
import { chooseAdventureBoon } from "@/systems/combat/adventureBoonRewards";
import { contractArchive } from "@/systems/combat/difficultyContracts";
import {
  initEternalRun,
  stepEternalDirector,
} from "@/systems/eternal/eternalDirector";
import { buildEternalHud } from "@/systems/eternal/eternalHud";
import {
  type EternalRecord,
  recordEternalBest,
} from "@/systems/eternal/eternalMeta";
import { getEternalRuntime } from "@/systems/eternal/eternalRuntime";
import { createEternalSystems } from "@/systems/eternal/eternalWorld";
import { buildResultView } from "./resultView";
import { withRunSaveLock } from "./runSaveLock";

export type StartMode = "new" | "continue" | "eternal";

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
  readonly sys: Systems;
  readonly storage: StorageLike | null = getBrowserStorage();
  readonly state: RunState;
  readonly meta: MetaState;
  /** Eternal Mode is a single-run mode: it never reads or writes the adventure save. */
  readonly eternal: boolean;
  readonly resumedFromSave: boolean;
  /** One-time player notice for a corrupt save or unavailable storage. */
  readonly startNotice: string | null;
  private savedAt: number | null;
  enemiesDefeated: number;
  lastCause: string | null = null;
  eternalRecord: EternalRecord | null = null;

  constructor(
    mode: StartMode,
    heroId?: string,
    newRunSavedAt?: number | null,
    difficultyContractIds?: readonly string[],
  ) {
    this.eternal = mode === "eternal";
    const base = this.eternal ? createEternalSystems() : getSystems();
    const load =
      mode === "continue" || (!this.eternal && newRunSavedAt === undefined)
        ? loadRun(this.storage, base)
        : null;
    this.resumedFromSave = mode === "continue" && load?.snapshot != null;
    this.savedAt = load ? load.savedAt : (newRunSavedAt ?? null);
    this.meta = loadMeta(this.storage);
    const selected =
      heroId && isHeroUnlocked(this.meta, heroId) ? heroId : undefined;
    this.state = createRun(
      {
        systems: this.eternal ? base : undefined,
        heroId: selected,
        difficultyContractIds:
          mode === "new" ? difficultyContractIds : undefined,
      },
      mode === "continue" ? (load?.snapshot ?? undefined) : undefined,
    );
    this.enemiesDefeated = contractArchive(this.state)?.kills ?? 0;
    this.sys = systemsForArena(base, this.state.arenaSeed);
    if (this.eternal) initEternalRun(this.state, this.sys);
    this.startNotice = mode === "continue" ? (load?.notice ?? null) : null;
  }

  get playing(): boolean {
    return this.state.status === "playing";
  }

  hud(): HudModel {
    const hud = buildHudModel(this.state, this.sys);
    const eternal = this.eternal ? buildEternalHud(this.state, this.sys) : null;
    return eternal ? { ...hud, eternal } : hud;
  }

  /** Advances game time. Callers never invoke this while paused, hidden or in a panel. */
  advance(
    sec: number,
    input: StepRequest["input"],
    commands: StepRequest["commands"],
  ): SessionOutput {
    const events = step(this.state, { sec, input, commands }, this.sys);
    if (this.eternal) stepEternalDirector(this.state, this.sys, sec, events);
    if (
      import.meta.env.DEV &&
      (!Number.isFinite(this.state.hero.x) ||
        !Number.isFinite(this.state.hero.y))
    ) {
      throw new Error(
        `Invalid hero position: (${this.state.hero.x}, ${this.state.hero.y})`,
      );
    }
    return this.settle(events);
  }

  selectBoon(id: string): SessionOutput {
    return this.settle(chooseAdventureBoon(this.state, this.sys, id));
  }

  craft(recipeId: string): SessionOutput {
    return this.settle(craftRecipe(this.state, this.sys, recipeId).events);
  }

  consumeItem(itemId: string): SessionOutput {
    return this.settle(consumeItem(this.state, this.sys, itemId).events);
  }

  /** Uses this run's own latest successful write as the next save revision. */
  async save(): Promise<SaveResult> {
    if (this.eternal) return { ok: false, reason: "run_ended" };
    try {
      const result = await withRunSaveLock<SaveResult>(
        this.storage,
        (storage, committed) => {
          if (!this.playing) return { ok: false, reason: "run_ended" };
          return saveRun(
            storage,
            this.state,
            this.sys,
            this.savedAt,
            committed,
          );
        },
      );
      if (result.ok) this.savedAt = result.savedAt;
      return result;
    } catch {
      return { ok: false, reason: "storage_error" };
    }
  }

  private settle(events: GameEvent[]): SessionOutput {
    let wantSave = false;
    let silentSave = false;
    for (const e of events) {
      if (
        e.type === EVT.hit &&
        e.payload.kind === "hurt" &&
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
    let metaChanged = changed;
    if (ended && this.eternal) metaChanged = this.settleEternal() || changed;
    if (metaChanged) saveMeta(this.storage, this.meta);
    let autosaved: SessionOutput["autosaved"] = false;
    if (ended) {
      if (!this.eternal) {
        void withRunSaveLock(this.storage, (storage, committed) =>
          clearRun(storage, this.savedAt, committed)
            ? { ok: true, savedAt: null, clearedThrough: this.savedAt }
            : { ok: false },
        ).catch(() => {});
      }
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

  /** Records the Eternal result in the meta document (the only thing it ever persists). */
  private settleEternal(): boolean {
    const rt = getEternalRuntime(this.state);
    if (!rt) return false;
    const { record, changed } = recordEternalBest(
      this.meta,
      rt.combatElapsedSec,
      rt.kills,
    );
    this.eternalRecord = record;
    return changed;
  }

  result() {
    return buildResultView(this);
  }
}
